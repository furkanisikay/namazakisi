/**
 * `SeriSekmesi` için veri hook'u — ADAPTÖR + orkestrasyon.
 *
 * `localTarihAraligindakiNamazlariGetir` `ApiYanit<GunlukNamazlar[]>` döner;
 * `GunlukNamazlar.namazlar` `NAMAZ_ISIMLERI` sırasındadır ve bu sıra ışın
 * sırasıyla birebir aynıdır. Bu hook onu saf çekirdeğin beklediği
 * `Record<tarih, boolean[5]>`'e çevirir — adaptör SUNUMDA yaşar, core'da değil
 * (core `ApiYanit`/`GunlukNamazlar` tiplerini tanımaz).
 *
 * `bugun` TAKVİM GÜNÜ DEĞİLDİR: `namazGunuHesapla(new Date(), ...)` ile
 * üretilir — seri günü ERTESİ İMSAK'ta biter (imsak kaynağı yoksa 05:00
 * fallback'i). Yoksa gece 02:00'de açan kullanıcıya bugünü "gelecek"
 * gösteririz.
 *
 * GÜN SINIRI HİDRASYONU (Faz 5a): imsak kaynağı (`NamazVaktiHesaplayiciServisi`)
 * açılış zincirinde GEÇ dolar. `bugun` render'da doğrudan hesaplansaydı, alakasız
 * bir re-render'da değer sessizce zıplayabilirdi (AnaSayfa snap-back tuzağının
 * ikizi). Bu yüzden değer STATE'te tutulur: ilk render deterministik biçimde
 * 05:00 fallback'ini gösterir, kaynak hazır olduğunda tek bir kontrollü
 * güncelleme yapılır. Kaynak hiç gelmezse fallback'te SABİT kalır (aynı değer
 * yeniden yazılmaz → ekstra render yok).
 *
 * HATA YOLU ZORUNLU: `basarili:false` geldiğinde `hata` doldurulur, ekran
 * sonsuz spinner'da KALMAZ (AGENTS.md'nin yaşanmış "sessiz sonsuz spinner"
 * dersi — `LocalKazaServisi` ikizi). `hata` DAİMA sabit, kibar bir metindir
 * — `LocalNamazServisi`'nin ham `error.message`'ı (teknik, kullanıcıya
 * anlamsız) doğrudan UI'a sızdırılmaz; ham mesaj yalnız `Logger`'a gider
 * (inceleme bulgusu — ilk sürüm ham mesajı UI'da gösteriyordu).
 *
 * HİDRASYON NÖBETÇİSİ: `seri` slice'ını yalnız `AnaSayfa` yükler
 * (`AnaSayfa.tsx:299`). Soğuk açılışta (doğrudan İstatistikler -> Seri
 * sekmesine girilirse) hidrasyon garanti değildir; hidrate edilmemiş
 * state'te `tamGunEsigi` varsayılana düşer ve harita yanlış eşikle çizilir.
 * Bu yüzden mount'ta `seriVerileriniYukle` dispatch edilir (idempotent —
 * yalnız local okuma, izin istemez).
 */
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useAppDispatch, useAppSelector } from '../store/hooks';
import { useHesapSurumu } from './useHesapSurumu';
import { seriOzetiSelector, seriVerileriniYukle } from '../store/seriSlice';
import { localTarihAraligindakiNamazlariGetir } from '../../data/local/LocalNamazServisi';
import { Logger } from '../../core/utils/Logger';
import { bicim, metin } from '../../core/dil/aktifDil';
import { ISOTarihiDateNesnesiNeCevir, ayAdiniAl } from '../../core/utils/TarihYardimcisi';
import { namazGunuHesapla } from '../../domain/services/SeriHesaplayiciServisi';
import { aylikIzgaraOlustur, izgaraAraligi, IzgaraGunu, gunDurumu } from '../../core/seri/aylikIzgara';
import { zincirBaglari, zincirUclari, ZincirBagi } from '../../core/seri/zincir';
import { gunEkle } from '../../core/utils/TarihYardimcisi';
import { ozelGunKumesi } from '../../core/seri/ozelGunKumesi';
import { ayAnahtari, anahtardanAy } from '../../core/seri/ayGezinmesi';

export interface SeriAyiSonucu {
  /** İlk yükleme sürüyor mu (henüz ne veri ne hata var). */
  yukleniyor: boolean;
  /** Namaz kayıtları okunamadıysa kibar hata metni; başarılıysa `null`. */
  hata: string | null;
  /** `aylikIzgaraOlustur` çıktısı — görüntülenen ay için (bugünü içeren ay). */
  izgara: IzgaraGunu[];
  /** `zincirBaglari` çıktısı. */
  zincirler: ZincirBagi[];
  /** Zincir ızgaranın ilk gününden önceki güne / son gününden sonraki güne uzanıyor mu. */
  oncesiBagli: boolean;
  sonrasiBagli: boolean;
  /** "Temmuz 2026" biçiminde görüntülenen ay adı. */
  ayAdi: string;
  /** Çizilen ayın anahtarı (`yil * 12 + ay`). */
  ayAnahtari: number;
  /** `namazGunuHesapla`'dan gelen ISO tarih — takvim günü DEĞİLDİR. */
  bugun: string;
  /** `seriSlice.ayarlar.tamGunEsigi`. */
  tamGunEsigi: number;
  /** `seriOzetiSelector.mevcutSeri` (kırık seride 0). */
  mevcutSeri: number;
  /** Hata durumunda kullanıcının "Yeniden deneyin" ile tetikleyeceği fonksiyon. */
  yenidenDene: () => void;
}

interface OkumaDurumu {
  yukleniyor: boolean;
  hata: string | null;
  kayitlar: Record<string, boolean[]>;
  /** `kayitlar`'ın ait olduğu ay anahtarı; ilk okuma bitmeden `null`. */
  ay: number | null;
}

const BASLANGIC_OKUMA_DURUMU: OkumaDurumu = {
  yukleniyor: true,
  hata: null,
  kayitlar: {},
  ay: null,
};

// UI'a giden TEK ve DAİMA SABİT hata metni — LocalNamazServisi'nin ham
// error.message'ı (teknik, kullanıcıya anlamsız) burada asla kullanılmaz;
// ham içerik yalnız Logger.error'a gider (bkz. dosya başı JSDoc'u). Testte de
// tüketilebilsin diye export edilir (iki yerde aynı sabit metin tekrar
// yazılmasın). Etkin dilde, hata anında çözülür; `SeriSekmesi` metni çizim anında
// sözlükten yeniden okur (dil sonradan değişirse bayat kalmaz).
export const kibarHataMetni = (): string => metin().seri.sekme.hataOkunamadi;

// Son okunan ayların kayıtları (oturum boyu, bellekte). Ay gezintisinde ya da yeniden
// mount'ta önbellekteki ay ANINDA çizilir, okuma arkada tazeler. Disk her seferinde yine
// okunur (bayat kalmaz); içerik aynıysa durum değişmez (`kayitlarAyni`).
const ONBELLEK_AZAMI_AY = 6;
const ayOnbellegi = new Map<number, Record<string, boolean[]>>();
const onbellegeYaz = (ay: number, kayitlar: Record<string, boolean[]>) => {
  ayOnbellegi.delete(ay);
  ayOnbellegi.set(ay, kayitlar);
  if (ayOnbellegi.size > ONBELLEK_AZAMI_AY) ayOnbellegi.delete(ayOnbellegi.keys().next().value!);
};
function kayitlarAyni(a: Record<string, boolean[]>, b: Record<string, boolean[]>): boolean {
  const anahtarlar = Object.keys(a);
  if (anahtarlar.length !== Object.keys(b).length) return false;
  return anahtarlar.every((k) => {
    const x = a[k];
    const y = b[k];
    return !!y && x.length === y.length && x.every((v, i) => v === y[i]);
  });
}

/** Yalnız testler için: modül önbelleğini boşaltır. */
export const seriAyiOnbelleginiTemizle = (): void => ayOnbellegi.clear();

/**
 * `gorunenAy` (ay anahtarı, `core/seri/ayGezinmesi`) verilirse o ay çizilir; yoksa bugünü
 * içeren ay. Ay değişince eski ay, yenisi okunana kadar ekranda KALIR (yükleniyor kapısı
 * yalnız ilk okumada): gezinmede panel spinner'a dönüp sayfa boyu zıplamaz.
 */
export function useSeriAyi(gorunenAy?: number, tazeleme = 0): SeriAyiSonucu {
  const dispatch = useAppDispatch();
  const ayarlar = useAppSelector((s) => s.seri.ayarlar);
  const ozelGunAyarlari = useAppSelector((s) => s.seri.ozelGunAyarlari);
  const mevcutSeri = useAppSelector((s) => seriOzetiSelector(s).mevcutSeri);
  // Gün sınırı imsağa bağlıdır; imsak kaynağı da konumdan yapılandırılır →
  // koordinat, sınırın yeniden çözülmesi için TEK reaktif tetikleyicidir
  // (bkz. dosya başı "GÜN SINIRI HİDRASYONU").
  const konumKoordinatlari = useAppSelector((s) => s.konum.koordinatlar);
  // Seri slice'ı henüz hidrate edilmediyse (`seriVerileriniYukle` daha
  // tamamlanmadı — bkz. yukarıdaki nöbetçi) `sonYukleme` `null` kalır.
  // İnceleme bulgusu: `yukleniyor` önceden yalnız namaz okumasını temsil
  // ediyordu; seri slice'ı geç hidrat olursa panel bir-iki kare
  // `tamGunEsigi` varsayılanıyla (yanlış eşik) çizilip düzeliyordu.
  //
  // KRITIK (ikinci inceleme turu bulgusu — AGENTS.md'nin kaza-defteri dersi):
  // `seriVerileriniYukle` REDDEDİLEBİLİR (`seriSlice.ts` rejected'ta `hata`
  // dolar ama `sonYukleme` HİÇ yazılmaz). Yalnız `sonYukleme !== null` ile
  // beklemek, ret durumunda `yukleniyor`'u SONSUZA DEK true, `hata`'yı null
  // bırakırdı — hatasız sonsuz spinner (tam da o dersin tarif ettiği tuzak).
  // `hata !== null` de bekleme kapısını kapatır: panel bu durumda
  // `ayarlar`/`seriDurumu` için initialState VARSAYILANLARIYLA (VARSAYILAN_SERI_AYARLARI,
  // mevcutSeri 0) çizilir — düzeltme ÖNCESİ davranışla aynı (spinner'da
  // asılı kalmak yerine "varsayılan eşikle çiz").
  const seriHidrateEdildi = useAppSelector((s) => s.seri.sonYukleme !== null || s.seri.hata !== null);

  // Hidrasyon nöbetçisi — bkz. dosya başı JSDoc'u. İdempotent (yalnız local okuma).
  useEffect(() => {
    dispatch(seriVerileriniYukle());
  }, [dispatch]);

  // Gün sınırı state'te tutulur (bkz. dosya başı "GÜN SINIRI HİDRASYONU").
  // Başlangıç değeri imsak kaynağına HİÇ bakmaz (`() => null` sağlayıcı) — böylece
  // ilk render her koşulda deterministiktir.
  const hesapSurumu = useHesapSurumu();
  const [bugun, setBugun] = useState(() =>
    namazGunuHesapla(new Date(), ayarlar.gunBitisSaati, () => null)
  );

  // TETİKLEYİCİ = KOORDİNAT. İmsak kaynağı (`NamazVaktiHesaplayiciServisi`)
  // tam da bu koordinattan yapılandırılır (`App.tsx` açılış zinciri, `AnaSayfa`,
  // `KonumDegisikligiServisi`) — yani koordinatın değiştiği an, kaynağın
  // yeniden yapılandırıldığı andır. `setBugun` yalnız değer GERÇEKTEN
  // değiştiğinde yazılır → en fazla bir ek render, döngü yok.
  // `tazeleme` de tetikler: sekme mount kaldığı için gece bırakılıp ertesi gün dönülen
  // ekranda "bugün" bayat kalmasın.
  useEffect(() => {
    // `{lat:0,lng:0}` bu projede "konum henüz yok" nöbetçisidir: imsak
    // hesaplanamaz, yedek saatle çözülür (ilk değerle aynı, zıplama yok).
    const konumYok = konumKoordinatlari.lat === 0 && konumKoordinatlari.lng === 0;
    const cozulmus = konumYok
      ? namazGunuHesapla(new Date(), ayarlar.gunBitisSaati, () => null)
      : namazGunuHesapla(new Date(), ayarlar.gunBitisSaati);
    setBugun((onceki) => (onceki === cozulmus ? onceki : cozulmus));
  }, [ayarlar.gunBitisSaati, konumKoordinatlari, hesapSurumu, tazeleme]);

  const bugunTarihi = ISOTarihiDateNesnesiNeCevir(bugun);
  const hedefAy = gorunenAy ?? ayAnahtari(bugunTarihi.getFullYear(), bugunTarihi.getMonth());

  const [okuma, setOkuma] = useState<OkumaDurumu>(() => {
    const onbellek = ayOnbellegi.get(hedefAy);
    return onbellek ? { yukleniyor: true, hata: null, kayitlar: onbellek, ay: hedefAy } : BASLANGIC_OKUMA_DURUMU;
  });
  const [yenidenDeneSayaci, setYenidenDeneSayaci] = useState(0);

  useEffect(() => {
    let iptal = false;
    const onbellek = ayOnbellegi.get(hedefAy);
    // Aynı ay zaten çiziliyorsa (tazeleme) durum DEĞİŞMEZ: geri dönüşte panel yeniden çizilmesin.
    setOkuma((onceki) => {
      if (onceki.ay === hedefAy && !onceki.hata) return onceki;
      return onbellek ? { yukleniyor: true, hata: null, kayitlar: onbellek, ay: hedefAy } : { ...onceki, yukleniyor: true, hata: null };
    });

    (async () => {
      // TEK KAYNAK: `aylikIzgaraOlustur`'un çizdiği aralıkla BİREBİR aynı
      // fonksiyon (`izgaraAraligi`, `core/seri/aylikIzgara.ts`) — önceden bu
      // 5 satır burada AYRICA hesaplanıyordu (ikiz kod, inceleme bulgusu).
      const hedef = anahtardanAy(hedefAy);
      const { baslangic: izgaraBaslangici, bitis: izgaraBitisi } = izgaraAraligi(hedef.yil, hedef.ay);

      // Bir gün önce ve sonrası da okunur: zincirin ay sınırını aşıp aşmadığı (kuyruk) için.
      const yanit = await localTarihAraligindakiNamazlariGetir(gunEkle(izgaraBaslangici, -1), gunEkle(izgaraBitisi, 1));
      if (iptal) {
        return;
      }

      if (!yanit.basarili || !yanit.veri) {
        // Teknik ayrıntı (ham error.message) yalnız log'a gider — kullanıcı
        // daima aynı kibar, sabit metni görür (bkz. kibarHataMetni JSDoc'u).
        Logger.error('useSeriAyi', 'Namaz kayıtları okunamadı (aralık okuma)', {
          hata: yanit.hata,
          izgaraBaslangici,
          izgaraBitisi,
        });
        setOkuma({ yukleniyor: false, hata: kibarHataMetni(), kayitlar: {}, ay: null });
        return;
      }

      const kayitlar: Record<string, boolean[]> = {};
      for (const gun of yanit.veri) {
        kayitlar[gun.tarih] = gun.namazlar.map((n) => n.tamamlandi);
      }
      setOkuma((onceki) => {
        // İçerik aynıysa eski nesne korunur: ızgara, zincir ve gök paneli yeniden hesaplanmaz.
        const ayni = onceki.ay === hedefAy && !onceki.hata && kayitlarAyni(onceki.kayitlar, kayitlar);
        const sonKayitlar = ayni ? onceki.kayitlar : kayitlar;
        onbellegeYaz(hedefAy, sonKayitlar);
        return ayni && !onceki.yukleniyor ? onceki : { yukleniyor: false, hata: null, kayitlar: sonKayitlar, ay: hedefAy };
      });
    })();

    return () => {
      iptal = true;
    };
  }, [hedefAy, yenidenDeneSayaci, tazeleme]);

  // Çizilen ay = verisi okunmuş ay (yeni ay okunurken eskisi kalır).
  const { yil, ay } = anahtardanAy(okuma.ay ?? hedefAy);

  const dondurulmusTarihler = useMemo(() => ozelGunKumesi(ozelGunAyarlari), [ozelGunAyarlari]);

  const izgara = useMemo(
    () =>
      aylikIzgaraOlustur({
        yil,
        ay,
        kayitlar: okuma.kayitlar,
        dondurulmusTarihler,
        bugun,
      }),
    [yil, ay, okuma.kayitlar, dondurulmusTarihler, bugun]
  );

  const zincirler = useMemo(() => zincirBaglari(izgara, ayarlar.tamGunEsigi), [izgara, ayarlar.tamGunEsigi]);

  const { oncesiBagli, sonrasiBagli } = useMemo(() => {
    if (izgara.length === 0) return { oncesiBagli: false, sonrasiBagli: false };
    const g = { kayitlar: okuma.kayitlar, dondurulmusTarihler, bugun };
    return zincirUclari(
      izgara,
      gunDurumu(gunEkle(izgara[0].tarih, -1), g),
      gunDurumu(gunEkle(izgara[izgara.length - 1].tarih, 1), g),
      ayarlar.tamGunEsigi
    );
  }, [izgara, okuma.kayitlar, dondurulmusTarihler, bugun, ayarlar.tamGunEsigi]);

  // Ay–yıl sırası dile aittir (Korece "2026년 10월", Çince "2026年10月").
  const ayAdi = bicim(metin().ilerleme.kilma.ayYil, { ay: ayAdiniAl(ay), yil });

  const yenidenDene = useCallback(() => setYenidenDeneSayaci((n) => n + 1), []);

  return {
    // Namaz okuması bitse bile seri slice'ı henüz hidrate değilse `yukleniyor`
    // true kalır (yukarıdaki `seriHidrateEdildi` yorumu).
    yukleniyor: (okuma.yukleniyor && okuma.ay === null) || !seriHidrateEdildi,
    hata: okuma.hata,
    izgara,
    zincirler,
    oncesiBagli,
    sonrasiBagli,
    ayAdi,
    ayAnahtari: ayAnahtari(yil, ay),
    bugun,
    tamGunEsigi: ayarlar.tamGunEsigi,
    mevcutSeri,
    yenidenDene,
  };
}
