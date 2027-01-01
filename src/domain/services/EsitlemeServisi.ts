/**
 * Cihazlar arası eşitleme (issue #288) — motor + kurulum.
 *
 * SUNUCUSUZ ve İSTEĞE BAĞLI (varsayılan kapalı). Veri kullanıcının KENDİ bulut
 * alanında (Drive `appDataFolder` / iCloud) tek bir uçtan uca şifreli zarf olarak
 * durur; anahtar kullanıcı parolasından türetilir, geliştirici içeriği göremez.
 *
 * MOTOR (bir tur): uzak meta → (değiştiyse) indir → çöz → yerel ile AKILLI birleştir
 * (mevcut içe aktarma yolu: `birlestirmePlaniOlustur` + `planiDiskeYaz`; ön planda
 * `iceAktarmayiUygula` thunk'ı) → birleşmiş yerel uzaktakinden farklıysa yeniden
 * şifrele → yükle. Son yazan kazanmaz: iki cihaz aynı anda yüklese bile kaybeden
 * cihaz verisini yerelde tutar ve bir sonraki turda union ile geri yükler.
 *
 * "Yalnız değiştiyse yükle": karar `icerikOzeti` ile verilir (birleştirmenin
 * yakınsadığı görünüm; bkz. `core/esitleme/esitlemeIcerigi.ts`). Uzak etiket son
 * eşitlemedekiyle aynıysa içerik hiç İNDİRİLMEZ.
 *
 * HİÇBİR ŞEY FIRLATMAZ: sonuç nesnesi döner. Ağ yoksa `agYok` — arka planda sessiz.
 * Uzaktaki kayıt bozuksa ya da daha yeni bir uygulama sürümündense ÜZERİNE YAZILMAZ.
 */

import { DEPOLAMA_ANAHTARLARI } from '../../core/constants/UygulamaSabitleri';
import { Depolama } from '../../data/local/Depolama';
import { YedekPayload } from '../../core/types';
import {
  EsitlemeDurumu,
  EsitlemeHataKodu,
  EsitlemeSaglayicisi,
  SaglayiciKimligi,
  esitlemeDurumunuNormalizeEt,
  hataKodunaCevir,
} from '../../core/esitleme/esitlemeTipleri';
import { ESITLEME_ZARF_SURUMU, zarfiAc, zarfiAyristir, zarfOlustur } from '../../core/esitleme/esitlemeZarfi';
import {
  esitlemeIcerigineIndir,
  eskiSurumeYuklemeGerekliMi,
  eskiSurumYukuMu,
  icerikNormalizeEt,
  icerikOzeti,
} from '../../core/esitleme/esitlemeIcerigi';
import { yedekPayloadDogrula } from '../../core/yedek/yedekPayloadDogrula';
import {
  KdfParametreleri,
  anahtarTuret,
  yeniKdfParametreleri,
} from '../../core/esitleme/anahtarTuretme';
import {
  BeklemeNedeni,
  EsitlemeTercihleri,
  EsitlemeTetigi,
  esitlemeKarari,
  esitlemeTercihleriniNormalizeEt,
  gorunurBeklemeMi,
} from '../../core/esitleme/esitlemePolitikasi';
import { rastgeleBaytlar } from '../../core/utils/yedekSifreleme';
import { Logger } from '../../core/utils/Logger';
import { AnahtarSonucu, EsitlemeAnahtarDeposu } from './EsitlemeAnahtarDeposu';
import { saglayiciAl } from './esitlemeSaglayicilari';

/** Bir eşitleme turunun sonucu. */
export type EsitlemeSonucu =
  | { tur: 'guncel' }
  | { tur: 'indirildi' }
  | { tur: 'yuklendi' }
  | { tur: 'indirildiVeYuklendi' }
  /** Arka planda anahtar türetmesi gerekti; uygulama açılınca yapılır. */
  | { tur: 'ertelendi' }
  /** Otomatik tur koşmadı: tercih ya da sistem koşulu (Wi-Fi, şarj, güç tasarrufu…) bekleniyor. */
  | { tur: 'bekliyor'; neden: BeklemeNedeni }
  | { tur: 'kapali' }
  | { tur: 'hata'; kod: EsitlemeHataKodu };

/** Motorun dış bağımlılıkları (test ve ön/arka plan ayrımı için enjekte edilir). */
export interface EsitlemeOrtami {
  saglayici: EsitlemeSaglayicisi;
  /** Yerel verinin anlık görüntüsü (`YedeklemeServisi.mevcutVeriyiTopla`). */
  yerelTopla: () => Promise<YedekPayload>;
  /** Gelen veriyi AKILLI birleştirip uygular (ön plan: içe aktarma thunk'ı). */
  uygula: (gelen: YedekPayload) => Promise<void>;
  anahtarAl: (kdf: KdfParametreleri | null) => Promise<AnahtarSonucu>;
  simdi: () => Date;
}

/** Turun durum güncellemesi (başarılı turda). */
export interface TurSonucu {
  sonuc: EsitlemeSonucu;
  etiket?: string;
  ozet?: string;
}

const hata = (kod: EsitlemeHataKodu): TurSonucu => ({ sonuc: { tur: 'hata', kod } });

/**
 * Eşitlemenin gördüğü içerik: yerel yedekle AYNI daraltıcıdan geçer (ayarlar buluta
 * gitmez → beyaz liste boş). İKİ TARAFA da uygulanır: yalnız gelen daraltılsaydı, bir
 * cihazın diskinde kalmış ve karşı tarafın attığı bir kayıt iki özeti hiç buluşturmaz,
 * cihazlar her turda birbirinin üzerine yüklerdi.
 */
const esitlemeGorunumu = (icerik: YedekPayload): YedekPayload => yedekPayloadDogrula(icerik, []) ?? icerik;

const yukle = async (
  o: EsitlemeOrtami,
  yerel: YedekPayload,
  anahtar: Uint8Array,
  kdf: KdfParametreleri
): Promise<string> => {
  const duzMetin = JSON.stringify(esitlemeIcerigineIndir(yerel));
  const meta = await o.saglayici.yaz(await zarfOlustur(duzMetin, anahtar, kdf, o.simdi()));
  return meta.etiket;
};

/**
 * Tek eşitleme turu (saf orkestrasyon; durum diske YAZILMAZ — çağıran yazar).
 * `durum` son başarılı turun etiket/özetini taşır.
 */
export async function esitlemeTuru(
  o: EsitlemeOrtami,
  durum: Pick<EsitlemeDurumu, 'sonEtiket' | 'sonOzet' | 'sonZarfSurumu'>
): Promise<TurSonucu> {
  try {
    const meta = await o.saglayici.meta();
    let yerel = esitlemeGorunumu(await o.yerelTopla());
    let yerelOzet = icerikOzeti(yerel);

    // Uzakta kayıt yok (ilk cihaz ya da silinmiş): önbellekteki anahtarla yükle.
    if (!meta) {
      const a = await o.anahtarAl(null);
      if (a.tur !== 'hazir') return a.tur === 'ertelendi' ? { sonuc: { tur: 'ertelendi' } } : hata('parolaGerekli');
      const etiket = await yukle(o, yerel, a.anahtar, a.kdf);
      return { sonuc: { tur: 'yuklendi' }, etiket, ozet: yerelOzet };
    }

    // Uzak, son eşitlemeden beri DEĞİŞMEDİ: indirmeye gerek yok.
    if (durum.sonEtiket !== null && meta.etiket === durum.sonEtiket && durum.sonOzet) {
      // Zarf biçimi yenilendiyse (iPhone) aynı içerik de yeniden yazılır: uzaktaki kayıt bu
      // cihazda zaten birleşmiştir, eskisini açmak gerekmez.
      if (yerelOzet === durum.sonOzet && durum.sonZarfSurumu === ESITLEME_ZARF_SURUMU) return { sonuc: { tur: 'guncel' } };
      const a = await o.anahtarAl(null);
      if (a.tur !== 'hazir') return a.tur === 'ertelendi' ? { sonuc: { tur: 'ertelendi' } } : hata('parolaGerekli');
      const etiket = await yukle(o, yerel, a.anahtar, a.kdf);
      return { sonuc: { tur: 'yuklendi' }, etiket, ozet: yerelOzet };
    }

    const kayit = await o.saglayici.oku();
    if (!kayit) {
      // meta ile oku arasında silindi: uzak yok gibi davran.
      const a = await o.anahtarAl(null);
      if (a.tur !== 'hazir') return a.tur === 'ertelendi' ? { sonuc: { tur: 'ertelendi' } } : hata('parolaGerekli');
      const etiket = await yukle(o, yerel, a.anahtar, a.kdf);
      return { sonuc: { tur: 'yuklendi' }, etiket, ozet: yerelOzet };
    }

    const ayr = zarfiAyristir(kayit.icerik);
    if (ayr.tur === 'bozuk') return hata('bozukVeri');
    if (ayr.tur !== 'gecerli') return hata(ayr.tur);

    const a = await o.anahtarAl(ayr.zarf.kdf);
    if (a.tur === 'ertelendi') return { sonuc: { tur: 'ertelendi' } };
    if (a.tur !== 'hazir') return hata('parolaGerekli');

    const duzMetin = await zarfiAc(ayr.zarf, a.anahtar);
    if (duzMetin === null) return hata('parolaYanlis');
    let ham: unknown;
    try {
      ham = JSON.parse(duzMetin);
    } catch {
      return hata('bozukVeri');
    }
    const normalize = icerikNormalizeEt(ham);
    if (!normalize) return hata('bozukVeri');
    // Parolayı bilen ama eski/bozuk sürüm çalıştıran cihazın yükü de diske daraltılmış gider.
    const gelen = esitlemeGorunumu(normalize);
    const gelenOzet = icerikOzeti(gelen);

    let indirildi = false;
    if (gelenOzet !== yerelOzet) {
      await o.uygula(gelen);
      indirildi = true;
      yerel = esitlemeGorunumu(await o.yerelTopla());
      yerelOzet = icerikOzeti(yerel);
    }

    if (yerelOzet === gelenOzet) {
      return { sonuc: { tur: indirildi ? 'indirildi' : 'guncel' }, etiket: kayit.etiket, ozet: gelenOzet };
    }
    // ESKİ SÜRÜMLÜ cihazın yükü: hareket kimlikleri hiç buluşmaz. Eski cihaz
    // yerelden alabileceği hiçbir şey yoksa YÜKLENMEZ; uzak etiket + YEREL özet
    // saklanır → sonraki tur "değişmedi" kapısından geçer (ping-pong yok).
    if (eskiSurumYukuMu(gelen) && !eskiSurumeYuklemeGerekliMi(yerel, gelen)) {
      return { sonuc: { tur: indirildi ? 'indirildi' : 'guncel' }, etiket: kayit.etiket, ozet: yerelOzet };
    }
    // Yerelde uzakta olmayan veri var: birleşmiş hâli yükle (aynı tuz/parametre).
    const etiket = await yukle(o, yerel, a.anahtar, ayr.zarf.kdf);
    return {
      sonuc: { tur: indirildi ? 'indirildiVeYuklendi' : 'yuklendi' },
      etiket,
      ozet: yerelOzet,
    };
  } catch (e) {
    return hata(hataKodunaCevir(e));
  }
}

// ---------------------------------------------------------------------------
// Servis: durum kalıcılığı, kilit, kurulum, arka plan
// ---------------------------------------------------------------------------

/** Arka plan turunun üst süresi (15 dk görevinin ~30 sn'lik bütçesi paylaşılır). */
export const ARKA_PLAN_ZAMAN_ASIMI_MS = 20_000;

let devamEden: Promise<EsitlemeSonucu> | null = null;

const durumuOku = async (): Promise<EsitlemeDurumu> =>
  esitlemeDurumunuNormalizeEt(await Depolama.oku<unknown>(DEPOLAMA_ANAHTARLARI.ESITLEME_DURUMU));

const durumuYaz = (durum: EsitlemeDurumu): Promise<void> =>
  Depolama.yaz(DEPOLAMA_ANAHTARLARI.ESITLEME_DURUMU, durum);

/** Yerel anlık görüntü (tembel: YedeklemeServisi paylaşım/dosya köprülerini çeker). */
const yerelTopla = async (): Promise<YedekPayload> => {
  const { mevcutVeriyiTopla } = require('./YedeklemeServisi') as typeof import('./YedeklemeServisi');
  return mevcutVeriyiTopla();
};

let diskYazildiDinleyicisi: (() => Promise<void>) | null = null;

/**
 * Arka plan turu diske yazınca haber verilir: aynı JS süreci (ve açık ekranın store'u)
 * yaşıyor olabilir; bayat store sonraki işaretlemede yeni kaydı ezerdi. Headless'ta kayıt yoktur.
 */
export const diskYazildiDinleyicisiKur = (dinleyici: (() => Promise<void>) | null): void => {
  diskYazildiDinleyicisi = dinleyici;
};

/**
 * Store'suz uygulama (arka plan): içe aktarmanın DİSK adımının aynısı. Store açılışta
 * diskten yüklenir; seviye/istatistik reconcile ile türetilir.
 */
export const diskeUygula = async (gelen: YedekPayload): Promise<void> => {
  const { mevcutVeriyiTopla, planiDiskeYaz } = require('./YedeklemeServisi') as typeof import('./YedeklemeServisi');
  const { birlestirmePlaniOlustur, AKILLI_SECIMLER } = require('./YedekBirlestirmeServisi') as typeof import('./YedekBirlestirmeServisi');
  const mevcut = await mevcutVeriyiTopla();
  await planiDiskeYaz(birlestirmePlaniOlustur(mevcut, gelen, AKILLI_SECIMLER), { gelen, secimler: AKILLI_SECIMLER });
  await diskYazildiDinleyicisi?.();
};

export interface EsitleSecenekleri {
  /** Gelen veriyi uygulama yolu (ön plan: `iceAktarmayiUygula`; arka plan: `diskeUygula`). */
  uygula: (gelen: YedekPayload) => Promise<void>;
  /** Anahtar türetmeye (scrypt, saniyeler) izin var mı? Arka planda `false`. */
  turetebilir: boolean;
}

const turuKos = async (secenek: EsitleSecenekleri): Promise<EsitlemeSonucu> => {
  const durum = await durumuOku();
  if (!durum.aktif) return { tur: 'kapali' };
  const saglayici = saglayiciAl(durum.saglayici);
  let sonuc: TurSonucu;
  if (!saglayici || !saglayici.yapilandirildiMi()) {
    sonuc = hata('yapilandirilmamis');
  } else if (!(await saglayici.oturumVarMi())) {
    sonuc = hata('yetkiYok');
  } else {
    sonuc = await esitlemeTuru(
      {
        saglayici,
        yerelTopla,
        uygula: secenek.uygula,
        anahtarAl: (kdf) => EsitlemeAnahtarDeposu.anahtarAl(kdf, secenek.turetebilir),
        simdi: () => new Date(),
      },
      durum
    );
  }

  // Kurulum/kapatma tur sürerken değişmiş olabilir → güncel durumun üstüne yaz.
  const guncel = await durumuOku();
  if (!guncel.aktif || guncel.saglayici !== durum.saglayici) return sonuc.sonuc;
  const sonDeneme = new Date().toISOString();
  if (sonuc.sonuc.tur === 'hata') {
    await durumuYaz({ ...guncel, sonHata: sonuc.sonuc.kod, sonDeneme, sonBekleme: null });
    if (sonuc.sonuc.kod !== 'agYok') {
      Logger.warn('EsitlemeServisi', `Eşitleme başarısız: ${sonuc.sonuc.kod}`);
    }
  } else if (sonuc.sonuc.tur !== 'ertelendi') {
    await durumuYaz({
      ...guncel,
      sonEtiket: sonuc.etiket ?? guncel.sonEtiket,
      sonOzet: sonuc.ozet ?? guncel.sonOzet,
      sonZarfSurumu: ESITLEME_ZARF_SURUMU,
      sonEsitleme: sonDeneme,
      sonDeneme,
      sonHata: null,
      sonBekleme: null,
    });
  }
  return sonuc.sonuc;
};

const tercihleriOku = async (): Promise<EsitlemeTercihleri> =>
  esitlemeTercihleriniNormalizeEt(await Depolama.oku<unknown>(DEPOLAMA_ANAHTARLARI.ESITLEME_TERCIHLERI));

/** Sistem koşulları (tembel: köprü yalnız gerektiğinde yüklenir). */
const sistemOku = async () => {
  const { sistemKosullariniOku } = require('./SistemKosullariServisi') as typeof import('./SistemKosullariServisi');
  return sistemKosullariniOku();
};

/**
 * Otomatik tur kapısı: tercih + sistem koşulları. Koşmayacaksa görünür nedeni
 * durumun `sonBekleme`'sine yazar (değişmediyse yazmaz) ve `bekliyor` döner.
 */
const otomatikKapi = async (
  tetik: EsitlemeTetigi
): Promise<{ kos: true } | { kos: false; sonuc: EsitlemeSonucu }> => {
  const durum = await durumuOku();
  if (!durum.aktif) return { kos: false, sonuc: { tur: 'kapali' } };
  const [tercih, sistem] = await Promise.all([tercihleriOku(), sistemOku()]);
  const sonDenemeMs = durum.sonDeneme ? Date.parse(durum.sonDeneme) : NaN;
  const karar = esitlemeKarari({
    tetik,
    tercih,
    sistem,
    sonDenemeMs: Number.isFinite(sonDenemeMs) ? sonDenemeMs : null,
    bekliyordu: gorunurBeklemeMi(durum.sonBekleme),
    simdiMs: Date.now(),
  });
  if (karar.kos) return { kos: true };
  if (gorunurBeklemeMi(karar.neden) && durum.sonBekleme !== karar.neden) {
    await durumuYaz({ ...durum, sonBekleme: karar.neden });
  }
  return { kos: false, sonuc: { tur: 'bekliyor', neden: karar.neden } };
};

/** Kurulum modu: `sifirla` uzaktaki kaydı silip yeni parolayla baştan kurar. */
export type KurulumModu = 'baslat' | 'sifirla';

export const EsitlemeServisi = {
  durumuOku,
  tercihleriOku,

  /** Tercihleri yazar (normalize ederek) ve yazılanı döndürür. */
  async tercihleriYaz(yeni: Partial<EsitlemeTercihleri>): Promise<EsitlemeTercihleri> {
    const birlesik = esitlemeTercihleriniNormalizeEt({ ...(await tercihleriOku()), ...yeni });
    await Depolama.yaz(DEPOLAMA_ANAHTARLARI.ESITLEME_TERCIHLERI, birlesik);
    // Tercih değişince eski bekleme nedeni bayatlar (ör. "Yalnız Wi-Fi" kapatıldı).
    const durum = await durumuOku();
    if (durum.aktif && durum.sonBekleme !== null) await durumuYaz({ ...durum, sonBekleme: null });
    return birlesik;
  },

  /**
   * Otomatik tur (açılış, öne geliş, yerel değişiklik, koşul değişimi): önce kapıdan
   * geçer (`esitlemeKarari`). Elle "Şimdi eşitleyin" bu yolu DEĞİL `esitle`'yi kullanır.
   */
  async otomatikEsitle(tetik: EsitlemeTetigi, secenek: EsitleSecenekleri): Promise<EsitlemeSonucu> {
    try {
      const kapi = await otomatikKapi(tetik);
      if (!kapi.kos) return kapi.sonuc;
      return await EsitlemeServisi.esitle(secenek);
    } catch (e) {
      return { tur: 'hata', kod: hataKodunaCevir(e) };
    }
  },

  /**
   * Bir eşitleme turu. Eşzamanlı çağrılar AYNI turu paylaşır (açılış + ekran düğmesi
   * + arka plan görevi çakışırsa iki yükleme olmaz).
   */
  esitle(secenek: EsitleSecenekleri): Promise<EsitlemeSonucu> {
    if (!devamEden) {
      devamEden = turuKos(secenek)
        .catch((e): EsitlemeSonucu => ({ tur: 'hata', kod: hataKodunaCevir(e) }))
        .finally(() => {
          devamEden = null;
        });
    }
    return devamEden;
  },

  /**
   * 15 dk'lık arka plan görevi: store'suz, türetmesiz, zaman aşımlı. ASLA fırlatmaz;
   * ağ yoksa sessizce geçer.
   */
  async arkaplandaEsitle(): Promise<EsitlemeSonucu> {
    try {
      // Arka planda Veri Tasarrufu, güç tasarrufu, Wi-Fi/şarj tercihi ve sıklık kapısı.
      const kapi = await otomatikKapi('arkaPlan');
      if (!kapi.kos) return kapi.sonuc;
      let zamanlayici: ReturnType<typeof setTimeout> | undefined;
      const asim = new Promise<EsitlemeSonucu>((coz) => {
        zamanlayici = setTimeout(() => coz({ tur: 'hata', kod: 'agYok' }), ARKA_PLAN_ZAMAN_ASIMI_MS);
      });
      try {
        return await Promise.race([
          EsitlemeServisi.esitle({ uygula: diskeUygula, turetebilir: false }),
          asim,
        ]);
      } finally {
        if (zamanlayici) clearTimeout(zamanlayici);
      }
    } catch (e) {
      return { tur: 'hata', kod: hataKodunaCevir(e) };
    }
  },

  /**
   * Sağlayıcıya etkileşimli bağlanır (Google girişi; iCloud'da hesabın açık olduğunu
   * doğrular). İptal → `iptal`; oturum zaten varsa yeniden sormaz.
   */
  async baglan(
    kimlik: SaglayiciKimligi,
    zorla = false
  ): Promise<{ tur: 'tamam' } | { tur: 'iptal' } | { tur: 'hata'; kod: EsitlemeHataKodu }> {
    const saglayici = saglayiciAl(kimlik);
    if (!saglayici || !saglayici.yapilandirildiMi()) return { tur: 'hata', kod: 'yapilandirilmamis' };
    try {
      if (!zorla && (await saglayici.oturumVarMi())) return { tur: 'tamam' };
      return (await saglayici.baglan()) ? { tur: 'tamam' } : { tur: 'iptal' };
    } catch (e) {
      return { tur: 'hata', kod: hataKodunaCevir(e) };
    }
  },

  /** Seçilen sağlayıcıda eşitleme verisi var mı? (Kurulum ekranı parolayı bir mi iki kez mi soracağını buna göre seçer.) */
  async uzakDurumu(
    kimlik: SaglayiciKimligi
  ): Promise<{ tur: 'var' } | { tur: 'yok' } | { tur: 'hata'; kod: EsitlemeHataKodu }> {
    const saglayici = saglayiciAl(kimlik);
    if (!saglayici || !saglayici.yapilandirildiMi()) return { tur: 'hata', kod: 'yapilandirilmamis' };
    try {
      return (await saglayici.meta()) ? { tur: 'var' } : { tur: 'yok' };
    } catch (e) {
      return { tur: 'hata', kod: hataKodunaCevir(e) };
    }
  },

  /**
   * Eşitlemeyi açar (ya da parolayı yeniler). Uzakta kayıt varsa parola ONUNLA
   * doğrulanır (yanlışsa hiçbir şey kaydedilmez); yoksa yeni tuz üretilir. Ardından
   * ilk tur koşar. `sifirla`: uzaktaki kayıt silinir (parola unutulduysa tek yol).
   */
  async kur(arg: {
    kimlik: SaglayiciKimligi;
    parola: string;
    mod: KurulumModu;
    uygula: (gelen: YedekPayload) => Promise<void>;
  }): Promise<EsitlemeSonucu> {
    if (devamEden) await devamEden.catch(() => undefined);
    const saglayici = saglayiciAl(arg.kimlik);
    if (!saglayici || !saglayici.yapilandirildiMi()) return { tur: 'hata', kod: 'yapilandirilmamis' };
    try {
      if (arg.mod === 'sifirla') await saglayici.sil();
      const onceki = await durumuOku();
      const kayit = await saglayici.oku();
      let kdf: KdfParametreleri;
      let anahtar: Uint8Array;
      const ayr = kayit ? zarfiAyristir(kayit.icerik) : null;
      // iPhone, telefon yedeğinden kurulunca parola gelmez ama son tur bilgisi gelir: eski
      // biçimli kaydı en son bu cihaz bıraktıysa içeriği yereldedir, tur yeniden yazar.
      const birlesmisEski =
        ayr?.tur === 'surumEski' &&
        onceki.saglayici === arg.kimlik &&
        onceki.sonOzet !== null &&
        onceki.sonEtiket === kayit?.etiket;
      if (ayr && !birlesmisEski) {
        if (ayr.tur === 'bozuk') return { tur: 'hata', kod: 'bozukVeri' };
        if (ayr.tur !== 'gecerli') return { tur: 'hata', kod: ayr.tur };
        kdf = ayr.zarf.kdf;
        anahtar = await anahtarTuret(arg.parola, kdf);
        if ((await zarfiAc(ayr.zarf, anahtar)) === null) return { tur: 'hata', kod: 'parolaYanlis' };
      } else {
        kdf = yeniKdfParametreleri(rastgeleBaytlar);
        anahtar = await anahtarTuret(arg.parola, kdf);
      }
      await EsitlemeAnahtarDeposu.kaydet(arg.parola, kdf, anahtar);
      await durumuYaz({
        ...onceki,
        aktif: true,
        saglayici: arg.kimlik,
        // Yeni kurulum ya da yeni parola: önceki tur bilgisi geçersiz.
        sonEtiket: birlesmisEski ? onceki.sonEtiket : null,
        sonOzet: birlesmisEski ? onceki.sonOzet : null,
        sonHata: null,
      });
    } catch (e) {
      return { tur: 'hata', kod: hataKodunaCevir(e) };
    }
    return EsitlemeServisi.esitle({ uygula: arg.uygula, turetebilir: true });
  },

  /**
   * Eşitlemeyi kapatır: cihazdaki parola/anahtar ve hesap bağlantısı silinir.
   * `uzaktakiniSil` ise önce buluttaki kayıt silinir; silinemezse HİÇBİR ŞEY
   * değişmez (kullanıcı tekrar deneyebilsin). Yerel veriye dokunulmaz.
   */
  async kapat(arg: { uzaktakiniSil: boolean }): Promise<{ basarili: true } | { basarili: false; kod: EsitlemeHataKodu }> {
    if (devamEden) await devamEden.catch(() => undefined);
    const durum = await durumuOku();
    const saglayici = saglayiciAl(durum.saglayici);
    if (arg.uzaktakiniSil && saglayici) {
      try {
        await saglayici.sil();
      } catch (e) {
        return { basarili: false, kod: hataKodunaCevir(e) };
      }
    }
    if (saglayici) {
      try {
        await saglayici.baglantiyiKes();
      } catch {
        // Yerel kapatma yine yapılır.
      }
    }
    await EsitlemeAnahtarDeposu.temizle();
    await Depolama.sil(DEPOLAMA_ANAHTARLARI.ESITLEME_DURUMU);
    return { basarili: true };
  },
};
