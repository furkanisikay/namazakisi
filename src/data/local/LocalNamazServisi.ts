/**
 * Gun-bazli local namaz verisi servisi (Faz 1).
 *
 * Veriler artik tek buyuk JSON blob'unda (NAMAZ_VERILERI) DEGIL, her gun icin ayri anahtarda
 * tutulur: `namaz_gun_<tarih>` -> { [namazAdi]: boolean }. Bu sayede tek namaz isaretlemek
 * tum gecmisi degil yalniz o gunu okur/yazar (O(n) -> O(1)).
 *
 * GUVENLI GOC: eski tek-blob, ilk erisimde gun-anahtarlarina TASINIR ama SILINMEZ (veri-kaybi
 * riski yok; bayatlar, yok sayilir). Goc idempotenttir (atomik skip-if-exists) ve bir kez calisir.
 *
 * Esyamanlilik: tum yazimlar Depolama'nin anahtar-bazli atomik kuyrugundan gecer (lost-update yok).
 */

import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  Namaz,
  GunlukNamazlar,
  LocalNamazVerileri,
  ApiYanit,
  VakitAdi,
} from '../../core/types';
import {
  NAMAZ_ISIMLERI,
  NamazAdi,
  DEPOLAMA_ANAHTARLARI,
  cemaatAnahtari,
  gecAnahtari,
} from '../../core/constants/UygulamaSabitleri';
import { gunEkle, tarihiISOFormatinaCevir } from '../../core/utils/TarihYardimcisi';
import { gunKapanisAni } from '../../core/seri/gunKapanisi';
import { Logger } from '../../core/utils/Logger';
import { Depolama } from './Depolama';
import { hamKoordinatOku } from './LocalKoordinatOkuyucu';

/** Tek bir gunun verisi: namazAdi -> kilindi mi. */
type GunVerisi = Record<string, boolean>;

/**
 * KILINMIŞLIK DEĞİŞTİ GÖZLEMCİSİ (Wear OS #269, widget/hızlı ayarlar #275/#276).
 *
 * Kılınmışlık ÜÇ yazıcıdan geçer (`localNamazDurumunuGuncelle`,
 * `localTumNamazlariGuncelle`, `localVerileriTemizle`); saatin/widget'ın bayat ✓
 * göstermemesi için üçü de başarılı yolda haber verir. Data katmanı domain
 * import EDEMEZ → dinleyiciler dışarıdan kaydedilir (`WearSenkronServisi.baslat`,
 * `WidgetServisi.baslat`). İçe aktarma `Depolama.yaz` ile doğrudan yazar; o yol
 * tazelemeyi kendisi yapar.
 *
 * ÇOKLU DİNLEYİCİ: her dinleyici ADLI bir yuvadadır; aynı adla yeniden kayıt
 * öncekinin YERİNE geçer (açılış zinciri `baslat`'ı birden çok kez çağırabilir,
 * dinleyici çoğalmamalı). Her dinleyici kendi try/catch'inde çalışır: biri
 * patlarsa diğerleri yine haber alır, yazım ASLA düşmez.
 */
const kayitDegistiDinleyicileri = new Map<string, () => void>();

/** Adlı yuvaya dinleyici kaydeder (`null` yuvayı boşaltır). */
export const kayitDegistiDinleyicisiEkle = (ad: string, fn: (() => void) | null): void => {
  if (fn) kayitDegistiDinleyicileri.set(ad, fn);
  else kayitDegistiDinleyicileri.delete(ad);
};

/**
 * Geriye uyumlu tek-dinleyici arayüzü (Wear senkronu). `wear` yuvasına yazar;
 * diğer dinleyicileri (widget) ETKİLEMEZ.
 */
export const kayitDegistiDinleyicisiniAyarla = (fn: (() => void) | null): void => {
  kayitDegistiDinleyicisiEkle('wear', fn);
};

const kayitDegistiBildir = (): void => {
  kayitDegistiDinleyicileri.forEach((fn, ad) => {
    try {
      fn();
    } catch (e) {
      Logger.warn('LocalNamazServisi', `Kayit degisti dinleyicisi hata verdi: ${ad}`, e);
    }
  });
};

const gunAnahtari = (tarih: string): string =>
  `${DEPOLAMA_ANAHTARLARI.NAMAZ_GUN_ONEK}${tarih}`;

const anahtardanTarih = (anahtar: string): string =>
  anahtar.slice(DEPOLAMA_ANAHTARLARI.NAMAZ_GUN_ONEK.length);

/**
 * Eski tek-blob verisini gun-anahtarlarina tasir (bir kez). Idempotent ve veri-kaybi-korumali:
 * - Gun-anahtari zaten varsa EZMEZ (skip-if-exists, atomik) -> goc-sonrasi yeni veriyi bozmaz.
 * - Eski blob SILINMEZ (guvenlik).
 * - Bayrak ile bir kez calisir; bayrak yoksa (kismi cokme dahil) tekrar guvenle calisabilir.
 */
const migrasyonuYurut = async (): Promise<void> => {
  const tamam = await Depolama.ham(DEPOLAMA_ANAHTARLARI.NAMAZ_GUN_MIGRASYON);
  if (tamam === '1') return;

  const eski = await Depolama.oku<LocalNamazVerileri>(
    DEPOLAMA_ANAHTARLARI.NAMAZ_VERILERI
  );
  if (eski) {
    for (const [tarih, gun] of Object.entries(eski)) {
      // Atomik skip-if-exists: mevcut gun verisi varsa KORU (yeni isaretleri ezme).
      await Depolama.guncelle<GunVerisi>(gunAnahtari(tarih), (mevcut) =>
        mevcut ?? (gun as GunVerisi)
      );
    }
  }
  await Depolama.hamYaz(DEPOLAMA_ANAHTARLARI.NAMAZ_GUN_MIGRASYON, '1');
};

// Bellek-ici IN-FLIGHT kilidi: eszamanli cagrilar tek gocu paylasir (her cagri blob okuyup
// donguyu tekrar kosmasin -> gecmisi cok kullanicida perf darbogazini onler). finally'de
// temizlenir => KALICI onbellek YOK: goc bitince sonraki cagri bayragi diskten yeniden okur
// (clear sonrasi testler/uygulama tekrar goc edebilir). Capraz-kontaminasyon olmaz.
let migrasyonKilidi: Promise<void> | null = null;

const migrasyonyiGarantile = async (): Promise<void> => {
  if (migrasyonKilidi) return migrasyonKilidi;
  migrasyonKilidi = migrasyonuYurut();
  try {
    await migrasyonKilidi;
  } finally {
    migrasyonKilidi = null;
  }
};

/** Bir gunun verisini getirir (yoksa bos). */
const gunVerisiniAl = async (tarih: string): Promise<GunVerisi> => {
  const veri = await Depolama.oku<GunVerisi>(gunAnahtari(tarih));
  return veri ?? {};
};

const gunlukNamazlariOlustur = (tarih: string, gun: GunVerisi): GunlukNamazlar => ({
  tarih,
  namazlar: NAMAZ_ISIMLERI.map((namazAdi) => ({
    namazAdi,
    tamamlandi: gun[namazAdi] || false,
    // Alan yalnız cemaatliyken eklenir: tek başına kayıt eskisiyle birebir aynı nesnedir.
    ...(gun[namazAdi] === true && gun[cemaatAnahtari(namazAdi)] === true ? { cemaatle: true } : {}),
    ...(gun[namazAdi] === true && gun[gecAnahtari(namazAdi)] === true ? { gec: true } : {}),
    tarih,
  })) as Namaz[],
});

/**
 * cogunuOku'dan gelen HAM gun-anahtari degerini guvenli sekilde GunVerisi'ne cozer.
 * JSON.parse("null") -> null, JSON.parse("42") -> sayi gibi nesne-disi/null sonuclar
 * downstream'de (gun[namazAdi] / Object.entries(gun)) cokmeye yol acardi; bunlari {} yapar.
 * (Depolama.oku zaten guvenli; bu yalniz multiGet'in ham-string yolu icindir.)
 */
const hamGunVerisiniCoz = (ham: string | null | undefined): GunVerisi => {
  if (!ham) return {};
  try {
    const cozulen: unknown = JSON.parse(ham);
    return cozulen !== null && typeof cozulen === 'object'
      ? (cozulen as GunVerisi)
      : {};
  } catch {
    return {};
  }
};

/**
 * Belirli bir tarihe ait namazlari getirir
 */
export const localNamazlariGetir = async (
  tarih: string
): Promise<ApiYanit<GunlukNamazlar>> => {
  try {
    await migrasyonyiGarantile();
    const gun = await gunVerisiniAl(tarih);
    return { basarili: true, veri: gunlukNamazlariOlustur(tarih, gun) };
  } catch (error) {
    return {
      basarili: false,
      hata: error instanceof Error ? error.message : 'Bilinmeyen hata',
    };
  }
};

/** Gun, isaretlenme aninda kapanmis mi (`gunKapanisAni`)? Konum yalniz kapanis gunu okunur. */
const gunKapandiMi = async (tarih: string, an: Date): Promise<boolean> => {
  const kapanisGunu = gunEkle(tarih, 1);
  const bugun = tarihiISOFormatinaCevir(an);
  if (kapanisGunu !== bugun) return kapanisGunu < bugun;
  return an >= gunKapanisAni(tarih, await hamKoordinatOku());
};

/**
 * Vaktin yeni degerini ve GEC isaretini yazar (`gecAnahtari`). Kapanmis gunde yeni isaret gectir;
 * zamaninda konmus isaret geri alinip yeniden konunca gec olmaz (yanlis dokunus seriyi bozmasin).
 */
const vaktiYaz = (gun: GunVerisi, namazAdi: string, tamamlandi: boolean, kapandi: boolean): void => {
  const ek = gecAnahtari(namazAdi);
  if (gun[namazAdi] === true) {
    if (kapandi && gun[ek] === undefined) gun[ek] = false;
  } else if (tamamlandi) {
    if (kapandi) gun[ek] = gun[ek] !== false;
    else if (gun[ek]) gun[ek] = false;
  }
  gun[namazAdi] = tamamlandi;
};

/**
 * Namaz durumunu gunceller (yalniz o gunun anahtarini, atomik).
 * `cemaatle` verilmezse cemaat isareti korunur; kilinmadi yazilinca her zaman duser
 * (silinmez, `false` yazilir: esitleme birligi geri almayi da tasisin diye namazla ayni).
 * `an`: isaretin kondugu an. Donen `veri.gec`: isaret kondu ama gun kapanmisti, seriye sayilmaz.
 */
export const localNamazDurumunuGuncelle = async (
  tarih: string,
  namazAdi: NamazAdi,
  tamamlandi: boolean,
  cemaatle?: boolean,
  an: Date = new Date()
): Promise<ApiYanit<{ gec: boolean }>> => {
  try {
    await migrasyonyiGarantile();
    const kapandi = await gunKapandiMi(tarih, an);
    let gec = false;
    await Depolama.guncelle<GunVerisi>(gunAnahtari(tarih), (mevcut) => {
      const yeni: GunVerisi = { ...(mevcut ?? {}) };
      vaktiYaz(yeni, namazAdi, tamamlandi, kapandi);
      gec = tamamlandi && yeni[gecAnahtari(namazAdi)] === true;
      const ek = cemaatAnahtari(namazAdi);
      if (!tamamlandi) {
        if (yeni[ek]) yeni[ek] = false;
      } else if (cemaatle !== undefined) {
        yeni[ek] = cemaatle;
      }
      return yeni;
    });
    kayitDegistiBildir();
    return { basarili: true, veri: { gec } };
  } catch (error) {
    return {
      basarili: false,
      hata: error instanceof Error ? error.message : 'Bilinmeyen hata',
    };
  }
};

/**
 * Tum namazlari toplu olarak gunceller (gunu tamamen yeniden yazar)
 */
export const localTumNamazlariGuncelle = async (
  tarih: string,
  tamamlandi: boolean
): Promise<ApiYanit<void>> => {
  try {
    await migrasyonyiGarantile();
    const kapandi = await gunKapandiMi(tarih, new Date());
    await Depolama.guncelle<GunVerisi>(gunAnahtari(tarih), (mevcut) => {
      const gun: GunVerisi = {};
      NAMAZ_ISIMLERI.forEach((namazAdi) => {
        const ek = gecAnahtari(namazAdi);
        if (mevcut?.[namazAdi] !== undefined) gun[namazAdi] = mevcut[namazAdi];
        if (mevcut?.[ek] !== undefined) gun[ek] = mevcut[ek];
        vaktiYaz(gun, namazAdi, tamamlandi, kapandi);
      });
      return gun;
    });
    kayitDegistiBildir();
    return { basarili: true };
  } catch (error) {
    return {
      basarili: false,
      hata: error instanceof Error ? error.message : 'Bilinmeyen hata',
    };
  }
};

/**
 * Tarih araligindaki namazlari getirir
 */
export const localTarihAraligindakiNamazlariGetir = async (
  baslangicTarihi: string,
  bitisTarihi: string
): Promise<ApiYanit<GunlukNamazlar[]>> => {
  const tarihler: string[] = [];
  try {
    let mevcutTarih = baslangicTarihi;
    while (mevcutTarih <= bitisTarihi) {
      tarihler.push(mevcutTarih);
      mevcutTarih = gunEkle(mevcutTarih, 1);
    }
  } catch (error) {
    return { basarili: false, hata: error instanceof Error ? error.message : 'Bilinmeyen hata' };
  }
  return localGunlerinNamazlariniGetir(tarihler);
};

/**
 * YALNIZ verilen günlerin kayıtlarını TEK batch (multiGet) ile okur — seyrek
 * gün kümesinde (ör. kaza defterinin ayrık otomatik aralıkları) aradaki boşluk
 * günleri okunmaz. Sonuç verilen sırayı izler.
 */
export const localGunlerinNamazlariniGetir = async (
  tarihler: readonly string[]
): Promise<ApiYanit<GunlukNamazlar[]>> => {
  try {
    await migrasyonyiGarantile();
    const ciftler = await Depolama.cogunuOku(tarihler.map(gunAnahtari));
    const hamHarita = new Map(ciftler);
    const sonuc: GunlukNamazlar[] = tarihler.map((tarih) => {
      const gun = hamGunVerisiniCoz(hamHarita.get(gunAnahtari(tarih)));
      return gunlukNamazlariOlustur(tarih, gun);
    });
    return { basarili: true, veri: sonuc };
  } catch (error) {
    return {
      basarili: false,
      hata: error instanceof Error ? error.message : 'Bilinmeyen hata',
    };
  }
};

/**
 * En eski gün kaydının tarihi (yalnız anahtar adlarından, değer okunmaz); kayıt yoksa `null`.
 * İlerleme ekranı geçmiş ay gezintisinin alt sınırını buradan alır.
 */
export const localIlkKayitTarihi = async (): Promise<string | null> => {
  try {
    await migrasyonyiGarantile();
    const anahtarlar = await Depolama.onEkiOlanAnahtarlar(DEPOLAMA_ANAHTARLARI.NAMAZ_GUN_ONEK);
    let enEski: string | null = null;
    for (const anahtar of anahtarlar) {
      const tarih = anahtardanTarih(anahtar);
      if (/^\d{4}-\d{2}-\d{2}$/.test(tarih) && (enEski === null || tarih < enEski)) enEski = tarih;
    }
    return enEski;
  } catch {
    return null;
  }
};

/**
 * Tum local verileri senkronizasyon/turetme formatinda dondurur.
 * (Puan reconcile bunu kullanir — davranis korunur: yalniz gercek NAMAZ_ISIMLERI dahil.)
 */
export const localVerileriSenkronizasyonIcinAl = async (): Promise<
  { tarih: string; namazAdi: NamazAdi; tamamlandi: boolean; cemaatle?: boolean }[]
> => {
  await migrasyonyiGarantile();
  const anahtarlar = await Depolama.onEkiOlanAnahtarlar(
    DEPOLAMA_ANAHTARLARI.NAMAZ_GUN_ONEK
  );
  const ciftler = await Depolama.cogunuOku(anahtarlar);
  const sonuc: { tarih: string; namazAdi: NamazAdi; tamamlandi: boolean; cemaatle?: boolean }[] = [];

  for (const [anahtar, ham] of ciftler) {
    const gun = hamGunVerisiniCoz(ham);
    const tarih = anahtardanTarih(anahtar);
    Object.entries(gun).forEach(([namazAdi, tamamlandi]) => {
      if ((NAMAZ_ISIMLERI as readonly string[]).includes(namazAdi)) {
        sonuc.push(
          tamamlandi === true && gun[cemaatAnahtari(namazAdi)] === true
            ? { tarih, namazAdi: namazAdi as NamazAdi, tamamlandi, cemaatle: true }
            : { tarih, namazAdi: namazAdi as NamazAdi, tamamlandi }
        );
      }
    });
  }

  return sonuc;
};

/**
 * Tum local namaz verilerini temizler (tum gun-anahtarlari + eski blob)
 */
export const localVerileriTemizle = async (): Promise<void> => {
  // Once gocu tamamla: askida kalan bir gocun, silme sonrasi bayat blob'dan veri "diriltmesini"
  // engeller (goc bitince bayrak set olur, sonraki goc calismaz).
  await migrasyonyiGarantile();
  const anahtarlar = await Depolama.onEkiOlanAnahtarlar(
    DEPOLAMA_ANAHTARLARI.NAMAZ_GUN_ONEK
  );
  await Depolama.cogunuSil(anahtarlar);
  await AsyncStorage.removeItem(DEPOLAMA_ANAHTARLARI.NAMAZ_VERILERI);
  kayitDegistiBildir();
};

/**
 * Son senkronizasyon zamanini kaydeder
 */
export const sonSenkronizasyonuKaydet = async (): Promise<void> => {
  await AsyncStorage.setItem(
    DEPOLAMA_ANAHTARLARI.SON_SENKRONIZASYON,
    new Date().toISOString()
  );
};

/**
 * Son senkronizasyon zamanini getirir
 */
export const sonSenkronizasyonuAl = async (): Promise<string | null> => {
  return await AsyncStorage.getItem(DEPOLAMA_ANAHTARLARI.SON_SENKRONIZASYON);
};

/**
 * Belirli bir tarih icin "kilinan" olarak isaretlenmis vakitleri dondurur.
 * Muhafiz storage key'ini (MUHAFIZ_AYARLARI_kilinan_<tarih>) okur;
 * ArkaplanMuhafiz ve VakitSayac servisleri ayni kaydi paylasir.
 */
export const kilinanVakitleriAl = async (tarih: string): Promise<VakitAdi[]> => {
  try {
    const anahtar = `${DEPOLAMA_ANAHTARLARI.MUHAFIZ_AYARLARI}_kilinan_${tarih}`;
    const veri = await AsyncStorage.getItem(anahtar);
    if (veri) {
      // Bozuk/beklenmedik veri tipine karsi koru (downstream .includes/.map crash'ini onler)
      const parsed = JSON.parse(veri);
      return Array.isArray(parsed) ? (parsed as VakitAdi[]) : [];
    }
    return [];
  } catch (error) {
    Logger.error('LocalNamaz', 'Kılınan vakitler alınamadı', error);
    return [];
  }
};
