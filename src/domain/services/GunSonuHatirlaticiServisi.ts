/**
 * Gun sonu seri hatirlatmasi — TARIHLI tetiklerle planlama (issue #272 devami).
 *
 * Eskiden `seriSlice.seriAyarlariniGuncelle` tek bir gunluk tekrarli (DAILY)
 * bildirim kuruyordu; DAILY tetik tarih tasimadigi icin ozel gun kapisina
 * baglanamiyordu. Artik onumuzdeki birkac seri gunu icin AYRI tetikler kurulur
 * (`core/seri/gunSonuPlani`), ozel gun gunleri atlanir.
 *
 * Pencere sonlu oldugu icin TAZELENMEK ZORUNDA — cagiranlar:
 *   - `seriSlice.seriAyarlariniGuncelle` (ayar degisti)
 *   - `App.tsx` acilis zinciri
 *   - `KonumDegisikligiServisi.konumDegistiUygula` (imsak sehirle kayar; ozel gun
 *     degisikligi de `OzelGunDegisikligiServisi` uzerinden buradan gecer)
 *   - `ArkaplanGorevServisi` 15 dk gorevi (muhafiz erken donuslerinden ONCE)
 *   - yedekten geri yukleme (`yedeklemeSlice`)
 *   - KILINMISLIK degisince (`gunSonuDinleyicisiniBaslat` → `LocalNamazServisi`
 *     adli yuva `gunSonu`; App.tsx + index.ts headless): gun TAMAMLANINCA o
 *     gunun tetigi kalkar, geri alininca yeniden kurulur.
 *
 * TAM GUNE HATIRLATMA YOK (persona calismasi 2026-10-19): govde "isaretleyin"
 * der; gun zaten tamsa (kilinan >= `tamGunEsigi`) anlamsizdir ve gece imsaktan
 * once ses cikarip kullaniciyi uyandiriyordu. Kilinmislik = YALNIZ namaz kaydi
 * (seri motoruyla ayni kaynak; bkz. `gunSonuKilinanlariOku`); defter (#298) AYNI okuyucuyu kullanir.
 *
 * GECE SORUSU (`core/seri/geceSorusuPlani`) ayni turda, ayni onekle kurulur: yatsi isaretsizse
 * son hatirlatmadan sonra bir kez sessizce sorulur. Muhafiz ayari degisince de tazelenir.
 *
 * STORE'A BAGLI DEGILDIR: ayar verilmezse ham depolamadan okunur (arka planda
 * Redux yoktur). Imsak kaynagi koordinat (arka plan/headless) ya da hazir bir
 * saglayici (uygulama icinde hidrate edilmis hesaplayici) olabilir.
 */
import { hatirlatmaKurulabilirMi } from '../../data/local/LocalCihazRoluServisi';
import * as Notifications from 'expo-notifications';
import { hatirlatmaPlanKapisi } from './hatirlatmaPlanKapisi';
import type { TeslimSonucu } from './MuhafizTeslimcisi';
import { bildirimleriTopluIptalEt, tazePlanliBildirimOkuyucu, type PlanliBildirimOkuyucu } from './planliBildirimOkuyucu';
import { Platform } from 'react-native';
import { geceSorusuKarti, gunSonuKarti } from '../../core/bildirim/bildirimKarti';
import { iosGorunusu } from './iosBildirimGorunusu';
import { Logger } from '../../core/utils/Logger';
import { BILDIRIM_SABITLERI, NamazAdi } from '../../core/constants/UygulamaSabitleri';
import { gunEkle, ISOTarihiDateNesnesiNeCevir, tarihiISOFormatinaCevir } from '../../core/utils/TarihYardimcisi';
import type { VakitAdi } from '../../core/types';
import {
  GECE_SORUSU_ID_ONEKI,
  GUN_SONU_ESKI_ID,
  gunSonuIcerigi,
  GUN_SONU_PLAN_GUN_SAYISI,
  gunSonuKimligindenGun,
  gunTamYuklemi,
  gunSonuPlaniOlustur,
  type GunSonuPlanAyarlari,
  type GunSonuTetigi,
} from '../../core/seri/gunSonuPlani';
import { geceSessizligiSusturuyorMu } from '../../core/muhafiz/geceSessizligi';
import { geceSorusuPlaniOlustur, type GeceSorusu } from '../../core/seri/geceSorusuPlani';
import { metin } from '../../core/dil/aktifDil';
import type { ImsakSaglayici } from '../../core/seri/seriGunSonu';
import { localSeriAyarlariniGetir, localSeriDurumunuGetir } from '../../data/local/LocalSeriServisi';
import {
  kayitDegistiDinleyicisiEkle,
  localTarihAraligindakiNamazlariGetir,
} from '../../data/local/LocalNamazServisi';
import { hamKoordinatOku } from '../../data/local/LocalKoordinatOkuyucu';
import { geceSessizliginiOku } from '../../data/local/LocalGeceSessizligiOkuyucu';
import { muhafizDurumunuOku } from '../../data/local/LocalMuhafizOkuyucu';
import { ozelGunSuzgeciniOku } from '../../data/local/LocalOzelGunOkuyucu';
import { bildirimKategorileriniGarantile } from './bildirimKategorileri';
import { sessizKanaliKur } from './sessizKanal';
import { muhafizPlaniDinleyicisiniAyarla } from './muhafizPlaniGozlemcisi';
import { koordinattanImsakSaglayici } from './SeriSayacHazirlayici';

/** Planin okudugu ayarlar (`SeriAyarlari` ile yapisal uyumlu). */
export interface GunSonuAyarlari extends GunSonuPlanAyarlari {
  gunSonuBildirimAktif: boolean;
  /** Gece yatsı sorusu (`core/seri/geceSorusuPlani`); gün sonundan bağımsız açılır. */
  geceSorusuAktif?: boolean;
}

/**
 * Imsak kaynagi: koordinat ya da hazir saglayici. `null` / `{0,0}` = konum yok.
 */
export type GunSonuImsakKaynagi = { lat: number; lng: number } | ImsakSaglayici | null;

/** Kaynagi saglayiciya cevirir; konum yoksa `null`. */
function saglayiciyaCevir(kaynak: GunSonuImsakKaynagi): ImsakSaglayici | null {
  if (!kaynak) return null;
  if (typeof kaynak === 'function') return kaynak;
  if (!Number.isFinite(kaynak.lat) || !Number.isFinite(kaynak.lng)) return null;
  if (kaynak.lat === 0 && kaynak.lng === 0) return null;
  return koordinattanImsakSaglayici(kaynak);
}

const NAMAZDAN_VAKTE: Partial<Record<string, VakitAdi>> = {
  [NamazAdi.Sabah]: 'imsak',
  [NamazAdi.Ogle]: 'ogle',
  [NamazAdi.Ikindi]: 'ikindi',
  [NamazAdi.Aksam]: 'aksam',
  [NamazAdi.Yatsi]: 'yatsi',
};

/**
 * Seri gunu → kilinmis vakitler, YALNIZ namaz kaydindan (`namaz_gun_*`).
 * Pencere: dun (gece yarisi sonrasi) .. son plan gunu; "bugun" enjekte `simdi`den.
 *
 * MUHAFIZ KILINMISLIGI KATILMAZ (bilincli): (1) seri motoru tam gunu kayittan
 * turetir — hatirlatma "isaretlerseniz seriniz surer" der, muhafiz diskinde olup
 * kayitta olmayan vakit seriyi KURTARMAZ; (2) geri almada kayit once yazilir ve
 * dinleyici hemen kosar, muhafiz diski ise ARDINDAN temizlenir → birlesim bayat
 * "kilindi"yi okuyup geri alinan gunun tetigini kurmazdi (yaris). Her "Kildim"
 * yolu (ana ekran, bildirim, saat, widget) zaten kaydi yazar.
 * Okuma hatasi BOS sayilir: tam gun yanlislikla "eksik" gorunur ve hatirlatma
 * kurulur — sessizce dusurmekten iyidir. Defter (#298) AYNI okuyucuyu kullanir.
 */
export const gunSonuKilinanlariOku = (gunSayisi: number, simdi: Date = new Date()): Promise<Record<string, VakitAdi[]>> => {
  const bugun = tarihiISOFormatinaCevir(simdi);
  return araligiOku(gunEkle(bugun, -1), gunEkle(bugun, gunSayisi + 1));
};

/** `sonGun` dahil geriye doğru `gunSayisi` günün kılınan vakitleri (koç). */
export const kilinanVakitleriOku = (sonGun: string, gunSayisi: number): Promise<Record<string, VakitAdi[]>> =>
  araligiOku(gunEkle(sonGun, 1 - gunSayisi), sonGun);

async function araligiOku(ilk: string, son: string): Promise<Record<string, VakitAdi[]>> {
  const sonuc: Record<string, VakitAdi[]> = {};
  try {
    const yanit = await localTarihAraligindakiNamazlariGetir(ilk, son);
    for (const gun of yanit.veri ?? []) {
      sonuc[gun.tarih] = gun.namazlar
        .filter((n) => n.tamamlandi)
        .map((n) => NAMAZDAN_VAKTE[n.namazAdi])
        .filter((v): v is VakitAdi => !!v);
    }
  } catch (error) {
    Logger.warn('GunSonuHatirlatici', 'Namaz kayitlari okunamadi', error);
  }
  return sonuc;
}

/** Bu servise ait bekleyen bildirim mi? (eski DAILY + tarihli tetikler) */
const bizimMi = (kimlik: string): boolean => kimlik.startsWith(GUN_SONU_ESKI_ID);

/** Platforma gore plan ufku (bkz. `GUN_SONU_PLAN_GUN_SAYISI`). */
export function gunSonuPlanGunSayisi(): number {
  return Platform.OS === 'ios' ? GUN_SONU_PLAN_GUN_SAYISI.ios : GUN_SONU_PLAN_GUN_SAYISI.android;
}

/**
 * Suren planlama. Bes cagiran ayni anda tetikleyebilir ve islem "temizle →
 * N planla" seklinde cok adimlidir; ic ice girerse eski ayarla planlayan tur
 * sonuncu olabilir (cuma servisiyle ayni gerekce). Turlar SIRAYA dizilir.
 */
let surenPlanlama: Promise<void> | null = null;

/**
 * Gun sonu hatirlatmalarini yeniden planlar. ASLA firlatmaz.
 *
 * @param imsakKaynagi Koordinat ya da saglayici (otomatik mod icin).
 * @param ayarlar Verilmezse diskten okunur (arka plan yolu).
 */
export async function gunSonuHatirlatmalariniGuncelle(
  imsakKaynagi: GunSonuImsakKaynagi,
  ayarlar?: GunSonuAyarlari,
  simdi: Date = new Date(),
  /** 15 dk turu TUR İÇİ paylaşılan okuyucuyu geçer (denetim D-15); verilmezse taze okunur. */
  okuyucu: PlanliBildirimOkuyucu = tazePlanliBildirimOkuyucu
): Promise<void> {
  const onceki = surenPlanlama ?? Promise.resolve();
  const bu = onceki
    .catch(() => { /* onceki turun hatasi bu turu dusurmez */ })
    .then(() => planlamayiCalistir(imsakKaynagi, ayarlar, simdi, okuyucu));

  surenPlanlama = bu;
  try {
    await bu;
  } catch (error) {
    Logger.error('GunSonuHatirlatici', 'Planlama basarisiz', error);
  } finally {
    if (surenPlanlama === bu) surenPlanlama = null;
  }
}

async function ayarlariOku(): Promise<GunSonuAyarlari | null> {
  const yanit = await localSeriAyarlariniGetir();
  return yanit.basarili && yanit.veri ? yanit.veri : null;
}

/** Yalnız kartın süsü: okunamazsa sayı yazılmaz, plan yine kurulur. */
async function seriDurumunuOku() {
  try {
    return (await localSeriDurumunuGetir()).veri ?? null;
  } catch {
    return null;
  }
}

async function bekleyenKimlikleriOku(okuyucu: PlanliBildirimOkuyucu): Promise<string[] | null> {
  try {
    const tumu = await okuyucu.oku();
    return tumu.map((b) => b.identifier).filter(bizimMi);
  } catch (error) {
    Logger.warn('GunSonuHatirlatici', 'Bekleyen bildirimler okunamadi', error);
    return null;
  }
}

async function iptalEt(kimlikler: string[]): Promise<void> {
  // Eski DAILY kimligi her turda KOSULSUZ iptal edilir (gocun kendisi budur):
  // bekleyenler okunamasa bile bir daha gelmesin. Var olmayan kimligi iptal
  // etmek zararsizdir.
  await bildirimleriTopluIptalEt([...new Set([GUN_SONU_ESKI_ID, ...kimlikler])], 'GunSonuHatirlatici');
}

async function tetikPlanla(
  tetik: GunSonuTetigi,
  { baslik, govde, vakit }: ReturnType<typeof gunSonuIcerigi>,
  seriSayisi: number,
  sessiz: boolean
): Promise<TeslimSonucu> {
  try {
    await Notifications.scheduleNotificationAsync({
      identifier: tetik.kimlik,
      content: {
        ...(Platform.OS === 'ios' ? iosGorunusu(baslik, govde, () => gunSonuKarti(baslik, seriSayisi)) : { title: baslik, body: govde }),
        sound: !sessiz,
        ...(sessiz && { interruptionLevel: 'passive' as const }),
        // Tek vakit eksikse "Kildim" dugmesi: isaret `tarih`e yazilir, imsaktan sonra basilsa da.
        ...(vakit && { categoryIdentifier: BILDIRIM_SABITLERI.KATEGORI.MUHAFIZ }),
        data: {
          ...(vakit && { tip: 'gunSonu', vakit, tarih: tetik.seriGunu }),
          ...(Platform.OS === 'android' && { kart: gunSonuKarti(baslik, seriSayisi) }),
        },
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date: tetik.an,
        ...(sessiz && { channelId: BILDIRIM_SABITLERI.KANALLAR.SESSIZ_SORU }),
      },
    });
    return { bildirim: true };
  } catch (error) {
    // Tek bir gunun planlamasi patlarsa KALANLAR yine kurulmali.
    Logger.error('GunSonuHatirlatici', 'Bildirim planlanamadi', error);
    return { hata: true };
  }
}

async function geceSorusunuPlanla(soru: GeceSorusu): Promise<TeslimSonucu> {
  try {
    const m = metin().bildirim;
    await Notifications.scheduleNotificationAsync({
      identifier: soru.kimlik,
      content: {
        ...(Platform.OS === 'ios'
          ? iosGorunusu(m.geceSorusu.baslik, m.yatis.tekSuruyor, geceSorusuKarti)
          : { title: m.geceSorusu.baslik, body: m.yatis.tekSuruyor }),
        sound: false,
        interruptionLevel: 'passive',
        categoryIdentifier: BILDIRIM_SABITLERI.KATEGORI.MUHAFIZ,
        data: {
          tip: 'gunSonu',
          vakit: 'yatsi',
          tarih: soru.gun,
          ...(Platform.OS === 'android' && { kart: geceSorusuKarti() }),
        },
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date: soru.an,
        channelId: BILDIRIM_SABITLERI.KANALLAR.SESSIZ_SORU,
      },
    });
    return { bildirim: true };
  } catch (error) {
    Logger.error('GunSonuHatirlatici', 'Gece sorusu planlanamadi', error);
    return { hata: true };
  }
}

/** İmsak girince panelde kalan gece sorusu kalkar: "Vakit hâlâ sürüyor" artık doğru değildir. */
async function gecenSorulariKaldir(imsakSaglayici: ImsakSaglayici, simdi: Date): Promise<void> {
  try {
    for (const { request } of await Notifications.getPresentedNotificationsAsync()) {
      if (!request.identifier.startsWith(GECE_SORUSU_ID_ONEKI)) continue;
      const gun = request.identifier.slice(GECE_SORUSU_ID_ONEKI.length);
      const imsak = imsakSaglayici(ISOTarihiDateNesnesiNeCevir(gunEkle(gun, 1)));
      if (imsak && imsak <= simdi) await Notifications.dismissNotificationAsync(request.identifier);
    }
  } catch (error) {
    Logger.warn('GunSonuHatirlatici', 'Eski gece sorusu kaldirilamadi', error);
  }
}

async function planlamayiCalistir(
  imsakKaynagi: GunSonuImsakKaynagi,
  verilenAyarlar: GunSonuAyarlari | undefined,
  simdi: Date,
  okuyucu: PlanliBildirimOkuyucu
): Promise<void> {
  const ayarlar = verilenAyarlar ?? (await ayarlariOku());
  if (!ayarlar) {
    // Ayar okunamadi: kurulu plani korumak, silip hicbir sey koymamaktan iyidir.
    Logger.warn('GunSonuHatirlatici', 'Seri ayarlari okunamadi, mevcut plan korunuyor');
    return;
  }

  const bekleyenler = await bekleyenKimlikleriOku(okuyucu);

  const { gunSonuBildirimAktif: gunSonuAcik, geceSorusuAktif: geceAcik } = ayarlar;
  if ((!gunSonuAcik && !geceAcik) || !(await hatirlatmaKurulabilirMi())) {
    // Kapalıyken plan boştur: bir kez temizlenir, sonraki 15 dk turları atlar.
    const kapi = await hatirlatmaPlanKapisi({ yuzey: 'gunSonu', plan: [], kimlikBizimMi: bizimMi, okuyucu });
    if (!kapi) return;
    await iptalEt(bekleyenler ?? []);
    await kapi.yaz();
    return;
  }

  const saglayici = saglayiciyaCevir(imsakKaynagi);
  if (saglayici) await gecenSorulariKaldir(saglayici, simdi);
  const gunSayisi = gunSonuPlanGunSayisi();
  const kilinanlar = await gunSonuKilinanlariOku(gunSayisi, simdi);
  const tamMi = gunTamYuklemi(kilinanlar, ayarlar.tamGunEsigi);

  // Otomatik modda konum yoksa ve zaten TARIHLI bir plan kuruluysa onu koru:
  // gecici bir koordinat okuma hatasi (headless yol) imsak-temelli dogru plani
  // 04:00 fallback'iyle EZMEMELI. Plan yoksa (ilk kurulum / eski DAILY) fallback'le kur.
  if (
    gunSonuAcik &&
    !saglayici &&
    ayarlar.gunSonuBildirimModu !== 'sabit' &&
    (bekleyenler ?? []).some((k) => gunSonuKimligindenGun(k) !== null)
  ) {
    Logger.info('GunSonuHatirlatici', 'Konum yok, mevcut plan korunuyor');
    // Plan korunur ama gunu TAMAMLANMIS tetik kalmamali (konum yokken de).
    const tamamlananlar = (bekleyenler ?? []).filter((k) => {
      const gun = gunSonuKimligindenGun(k);
      return gun !== null && tamMi(gun);
    });
    for (const kimlik of tamamlananlar) {
      try {
        await Notifications.cancelScheduledNotificationAsync(kimlik);
      } catch (error) {
        Logger.warn('GunSonuHatirlatici', `Iptal edilemedi: ${kimlik}`, error);
      }
    }
    return;
  }

  const ozelGundeMi = await ozelGunSuzgeciniOku();
  const plan = gunSonuAcik
    ? gunSonuPlaniOlustur({
        simdi,
        ayarlar,
        imsakSaglayici: saglayici ?? (() => null),
        gunSayisi,
        gunAtlanirMi: ozelGundeMi,
        gunTamMi: tamMi,
      })
    : [];
  const geceSessizligi = await geceSessizliginiOku();
  const koordinat = geceAcik ? await hamKoordinatOku() : null;
  const sorular = koordinat
    ? geceSorusuPlaniOlustur({
        koordinat,
        simdi,
        muhafiz: await muhafizDurumunuOku(),
        geceSessizligi,
        yatsiKilindiMi: (gun) => !!kilinanlar[gun]?.includes('yatsi'),
        gunAtlanirMi: ozelGundeMi,
      })
    : [];

  const seri = plan.length > 0 ? await seriDurumunuOku() : null;
  const tetikler = plan.map((tetik) => ({
    tetik,
    icerik: gunSonuIcerigi(tetik.seriGunu, kilinanlar[tetik.seriGunu]),
    // Sabit saati kişi seçti; yalnız imsaktan geri sayılan saat gece sessizliğine uyar.
    sessiz: ayarlar.gunSonuBildirimModu !== 'sabit' && geceSessizligiSusturuyorMu(geceSessizligi, tetik.seriGunu, tetik.an.getTime()),
    // Sayı yalnız seri bir önceki günde duruyorsa söylenir: kırılmış ya da ileri güne ait seri yazılmaz.
    seriSayisi: seri?.sonTamGun === gunEkle(tetik.seriGunu, -1) ? seri.mevcutSeri : 0,
  }));
  const m = metin().bildirim;
  const kapi = await hatirlatmaPlanKapisi({
    yuzey: 'gunSonu',
    plan: [tetikler, sorular, m.geceSorusu.baslik, m.yatis.tekSuruyor],
    kimlikBizimMi: bizimMi,
    okuyucu,
  });
  if (!kapi) return;

  await iptalEt(bekleyenler ?? []);
  if (plan.length + sorular.length > 0) await bildirimKategorileriniGarantile();
  if (sorular.length > 0 || tetikler.some((t) => t.sessiz)) await sessizKanaliKur();
  for (const { tetik, icerik, seriSayisi, sessiz } of tetikler) {
    kapi.ekle(tetik.kimlik, tetik.an, await tetikPlanla(tetik, icerik, seriSayisi, sessiz));
  }
  for (const soru of sorular) {
    kapi.ekle(soru.kimlik, soru.an, await geceSorusunuPlanla(soru));
  }
  await kapi.yaz();
}

/** `LocalNamazServisi` adli yuva — ayni adla yeniden kayit COGALTMAZ (idempotent). */
const DINLEYICI_ADI = 'gunSonu';

/**
 * Kilinmislik degisince gun sonu planini tazeler. HER JS baglaminda (headless
 * dahil) cagrilmali: bildirimden "Kildim" uygulama kapaliyken islenince o gunun
 * tetigi de kalkmali. Koordinat HAM depodan okunur (headless'ta hesaplayici bostur).
 */
export function gunSonuDinleyicisiniBaslat(): void {
  const tazele = () => {
    void hamKoordinatOku()
      .then((koordinat) => gunSonuHatirlatmalariniGuncelle(koordinat))
      .catch(() => undefined);
  };
  kayitDegistiDinleyicisiEkle(DINLEYICI_ADI, tazele);
  // Gece sorusu yatsi hatirlatmasina baglidir. Muhafiz her turda haber verir; yalniz yatsi satiri
  // ya da gece sessizligi degistiyse yeniden planlanir (ilk haber acilis planina aittir).
  let sonMuhafiz: string | null = null;
  muhafizPlaniDinleyicisiniAyarla(({ aktif, matris }) => {
    void geceSessizliginiOku().then((gece) => {
      const yeni = JSON.stringify([aktif, matris?.yatsi, gece]);
      const degisti = sonMuhafiz !== null && sonMuhafiz !== yeni;
      sonMuhafiz = yeni;
      if (degisti) tazele();
    });
  }, DINLEYICI_ADI);
}
