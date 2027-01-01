/**
 * Yedekleme servisi — tüm yerel veriyi tek bir şifreli zarfta toplar ve
 * içe-aktarmada bu zarfı çözer/doğrular.
 *
 * Mimari: domain saf kalır (store'a bağımsız). Tüm AsyncStorage erişimi merkezî
 * `Depolama` katmanından geçer (atomik kuyruk + güvenli parse). Paylaşılan tipler
 * `core/types`'tadır (domain'in sunuma bağımlı olmaması için).
 *
 * Dosya biçimi (düz JSON zarf): { bicim, surum, olusturulma, uygulamaSurumu,
 * sifreli, nonce, veri, kontrol }. `veri` şifreli payload'ı, `kontrol` payload
 * düz-metninin SHA-256'sını taşır (bütünlük). Detay: spec §4.
 *
 * Hata sözleşmesi: `zarfiCoz` ASLA fırlatmaz — bozuk/yanlış/yeni-sürüm dosyada
 * `null` döner (UI kibar mesaj gösterir).
 *
 * Tasarım: docs/superpowers/specs/2026-06-14-yerel-yedekleme-aktarim-design.md
 */

import * as Sharing from 'expo-sharing';
import { metin } from '../../core/dil/aktifDil';
import * as FileSystem from 'expo-file-system/legacy';
import {
  YedekZarfi,
  YedekPayload,
  YazimPlani,
  KategoriSecimleri,
  NamazGunleri,
  GunNamazHaritasi,
  YEDEK_BICIMI,
  YEDEK_ZARF_SURUMU,
} from '../../core/types';
import { DEPOLAMA_ANAHTARLARI, UYGULAMA } from '../../core/constants/UygulamaSabitleri';
import { Depolama } from '../../data/local/Depolama';
import { hareketleriEkle } from '../../data/local/LocalKazaServisi';
import { defteriHesapla } from './KazaDefteriServisi';
import { eskiAnlikGoruntuUret } from '../../core/kaza/kazaDefteriHesabi';
import { ESKI_KUTU_VAR } from '../../core/sifre/eskiKutu';
import { sifrele, coz, eskiYedegiCoz, kontrolHesapla } from '../../core/utils/yedekSifreleme';
import { AZAMI_YEDEK_DOSYASI_BAYT, yedekPayloadDogrula } from '../../core/yedek/yedekPayloadDogrula';
import { YEDEK_AYAR_ALANLARI, yazimAniBirlestiricisi } from './YedekBirlestirmeServisi';
import { bugunuAl } from '../../core/utils/TarihYardimcisi';
import { Logger } from '../../core/utils/Logger';

/** Kılınan-vakitler anahtar öneki: `${MUHAFIZ_AYARLARI}_kilinan_<tarih>`. */
const KILINAN_VAKIT_ONEK = `${DEPOLAMA_ANAHTARLARI.MUHAFIZ_AYARLARI}_kilinan_`;

/**
 * `cogunuOku`/multiGet HAM string döndürür (Depolama.oku'nun aksine güvenli-parse
 * uygulanmaz). Düz `JSON.parse` yerine bunu kullan: `JSON.parse('null')` → null,
 * `('42')` → sayı gibi nesne-dışı sonuçlar downstream'de çökmeye yol açar; bunları
 * `{}` yapar. (LocalNamazServisi.hamGunVerisiniCoz ile aynı sözleşme.)
 */
const hamNesneyiCoz = (ham: string | null): GunNamazHaritasi => {
  if (!ham) return {};
  try {
    const cozulen: unknown = JSON.parse(ham);
    return cozulen !== null && typeof cozulen === 'object'
      ? (cozulen as GunNamazHaritasi)
      : {};
  } catch {
    return {};
  }
};

/** HAM string'i `string[]`'e güvenli çözer (dizi değilse boş dizi). */
const hamDiziyiCoz = (ham: string | null): string[] => {
  if (!ham) return [];
  try {
    const cozulen: unknown = JSON.parse(ham);
    return Array.isArray(cozulen) ? (cozulen as string[]) : [];
  } catch {
    return [];
  }
};

/** Tüm `namaz_gun_*` anahtarlarını { tarih: {namazAdi:bool} } olarak toplar. */
const namazGunleriniTopla = async (): Promise<NamazGunleri> => {
  const anahtarlar = await Depolama.onEkiOlanAnahtarlar(
    DEPOLAMA_ANAHTARLARI.NAMAZ_GUN_ONEK
  );
  const ciftler = await Depolama.cogunuOku(anahtarlar);
  const sonuc: NamazGunleri = {};
  for (const [anahtar, ham] of ciftler) {
    const tarih = anahtar.slice(DEPOLAMA_ANAHTARLARI.NAMAZ_GUN_ONEK.length);
    sonuc[tarih] = hamNesneyiCoz(ham);
  }
  return sonuc;
};

/** Tüm `${MUHAFIZ_AYARLARI}_kilinan_*` anahtarlarını { tarih: string[] } olarak toplar. */
const kilinanVakitleriTopla = async (): Promise<Record<string, string[]>> => {
  const anahtarlar = await Depolama.onEkiOlanAnahtarlar(KILINAN_VAKIT_ONEK);
  const ciftler = await Depolama.cogunuOku(anahtarlar);
  const sonuc: Record<string, string[]> = {};
  for (const [anahtar, ham] of ciftler) {
    const tarih = anahtar.slice(KILINAN_VAKIT_ONEK.length);
    sonuc[tarih] = hamDiziyiCoz(ham);
  }
  return sonuc;
};

/** Yedeklenecek ayar anahtarlarını tek nesnede toplar. */
const ayarlariTopla = async (): Promise<Record<string, unknown>> => {
  const [
    muhafiz,
    vakitBildirim,
    konum,
    takvim,
    vakitSayac,
    sahurSayac,
    iftarSayac,
    seriAyarlari,
    ozelGun,
    cumaHatirlatma,
    nafile,
    yatisHatirlatma,
    nowBar,
    camiyeGit,
    kazaOneri,
    sadeGorunum,
    seferilik,
    takvimCakisma,
    kazaAyarlari,
    mezhep,
    hatirlatmaRizalari,
    hesap,
    dil,
    oruc,
  ] = await Promise.all([
    Depolama.oku<unknown>(DEPOLAMA_ANAHTARLARI.MUHAFIZ_AYARLARI),
    Depolama.oku<unknown>(DEPOLAMA_ANAHTARLARI.VAKIT_BILDIRIM_AYARLARI),
    Depolama.oku<unknown>(DEPOLAMA_ANAHTARLARI.KONUM_AYARLARI),
    Depolama.oku<unknown>(DEPOLAMA_ANAHTARLARI.TAKVIM_AYARLARI),
    Depolama.oku<unknown>(DEPOLAMA_ANAHTARLARI.VAKIT_SAYAC_AYARLARI),
    Depolama.oku<unknown>(DEPOLAMA_ANAHTARLARI.SAHUR_SAYAC_AYARLARI),
    Depolama.oku<unknown>(DEPOLAMA_ANAHTARLARI.IFTAR_SAYAC_AYARLARI),
    Depolama.oku<unknown>(DEPOLAMA_ANAHTARLARI.SERI_AYARLARI),
    Depolama.oku<unknown>(DEPOLAMA_ANAHTARLARI.OZEL_GUN_AYARLARI),
    Depolama.oku<unknown>(DEPOLAMA_ANAHTARLARI.CUMA_HATIRLATMA_AYARLARI),
    Depolama.oku<unknown>(DEPOLAMA_ANAHTARLARI.NAFILE_AYARLARI),
    // Yatış hatırlatması (issue #290) — beyaz liste: YedekBirlestirmeServisi + yedeklemeSlice.
    Depolama.oku<unknown>(DEPOLAMA_ANAHTARLARI.YATIS_HATIRLATMA_AYARLARI),
    Depolama.oku<unknown>(DEPOLAMA_ANAHTARLARI.NOW_BAR_AYARLARI),
    Depolama.oku<unknown>(DEPOLAMA_ANAHTARLARI.CAMIYE_GIT_AYARLARI),
    // "Her farzla bir kaza" (issue #294) — beyaz liste: YedekBirlestirmeServisi + yedeklemeSlice.
    Depolama.oku<unknown>(DEPOLAMA_ANAHTARLARI.KAZA_ONERI_AYARLARI),
    // Sade görünüm (issue #295) — beyaz liste: YedekBirlestirmeServisi + yedeklemeSlice.
    Depolama.oku<unknown>(DEPOLAMA_ANAHTARLARI.SADE_GORUNUM_AYARLARI),
    // Seferîlik bilgi kartı (issue #296) — beyaz liste: YedekBirlestirmeServisi + yedeklemeSlice.
    // Kapatma hafızası (SEFERILIK_KART_HAFIZASI) cihaza özgü → GİRMEZ.
    Depolama.oku<unknown>(DEPOLAMA_ANAHTARLARI.SEFERILIK_AYARLARI),
    // Takvim çakışması uyarısı (issue #291) — yalnız AYAR (rıza kaydı dahil);
    // takvim verisi hiç saklanmaz. Beyaz liste: YedekBirlestirmeServisi + yedeklemeSlice.
    Depolama.oku<unknown>(DEPOLAMA_ANAHTARLARI.TAKVIM_CAKISMA_AYARLARI),
    // Kaza Defteri 2.0 ayarları (günlük hedef, gizle) + ortak mezhep — beyaz liste:
    // YedekBirlestirmeServisi + yedeklemeSlice.
    Depolama.oku<unknown>(DEPOLAMA_ANAHTARLARI.KAZA_AYARLARI),
    Depolama.oku<unknown>(DEPOLAMA_ANAHTARLARI.MEZHEP_AYARI),
    // Tek rıza (sade tasarım, Dalga 3) — beyaz liste: YedekBirlestirmeServisi + yedeklemeSlice.
    Depolama.oku<unknown>(DEPOLAMA_ANAHTARLARI.HATIRLATMA_RIZALARI),
    // Namaz vakti hesap ayarı (yöntem/ikindi/dakika) — beyaz liste: YedekBirlestirmeServisi + yedeklemeSlice.
    Depolama.oku<unknown>(DEPOLAMA_ANAHTARLARI.HESAP_AYARI),
    // Arayüz dili (yalnız açık seçim; cihaz dili izleniyorsa kayıt yoktur) — beyaz liste:
    // YedekBirlestirmeServisi + yedeklemeSlice.
    Depolama.oku<unknown>(DEPOLAMA_ANAHTARLARI.DIL_AYARI),
    // Oruç günleri + sahura kaldırma (issue #426) — beyaz liste: YedekBirlestirmeServisi + yedeklemeSlice.
    Depolama.oku<unknown>(DEPOLAMA_ANAHTARLARI.ORUC_AYARLARI),
  ]);
  return {
    muhafiz,
    vakitBildirim,
    konum,
    takvim,
    vakitSayac,
    sahurSayac,
    iftarSayac,
    seriAyarlari,
    ozelGun,
    cumaHatirlatma,
    nafile,
    yatisHatirlatma,
    nowBar,
    camiyeGit,
    kazaOneri,
    sadeGorunum,
    seferilik,
    takvimCakisma,
    kazaAyarlari,
    mezhep,
    hatirlatmaRizalari,
    hesap,
    dil,
    oruc,
  };
};

/** Tüm yedeklenecek anahtarları okuyup `YedekPayload` kurar. */
const payloadOlustur = async (): Promise<YedekPayload> => {
  const [
    namazGunleri,
    kilinanVakitler,
    seri,
    rozetler,
    seviye,
    bonusPuan,
    toplamKilinan,
    mukemmelGun,
    toparlanma,
    kazaTempo,
    kazaDefteri,
    ayarlar,
  ] = await Promise.all([
    namazGunleriniTopla(),
    kilinanVakitleriTopla(),
    Depolama.oku<unknown>(DEPOLAMA_ANAHTARLARI.SERI_DURUMU),
    Depolama.oku<unknown[]>(DEPOLAMA_ANAHTARLARI.ROZET_VERILERI),
    Depolama.oku<unknown>(DEPOLAMA_ANAHTARLARI.SEVIYE_DURUMU),
    Depolama.oku<number>(DEPOLAMA_ANAHTARLARI.BONUS_PUAN),
    Depolama.oku<number>(DEPOLAMA_ANAHTARLARI.TOPLAM_KILILAN_NAMAZ),
    Depolama.oku<number>(DEPOLAMA_ANAHTARLARI.MUKEMMEL_GUN_SAYISI),
    Depolama.oku<number>(DEPOLAMA_ANAHTARLARI.TOPARLANMA_SAYISI),
    Depolama.oku<Record<string, number>>(DEPOLAMA_ANAHTARLARI.KAZA_TEMPO_GECMIS),
    // Kaza Defteri 2.0: hareketler + TÜRETİLMİŞ eski şekilli anlık görüntü
    // (göç okumadan önce garanti edilir). Diskteki eski `KAZA_DURUMU` artık
    // yedeğe GİRMEZ (göçten sonra bayattır); yerine defterden türetilen görüntü
    // yazılır ki eski sürüm bu yedeği açınca/eşitleyince doğru sayıyı görsün.
    defteriHesapla(),
    ayarlariTopla(),
  ]);

  return {
    namazGunleri,
    kilinanVakitler,
    seri: seri ?? null,
    rozetler: rozetler ?? [],
    seviye: seviye ?? null,
    bonusPuan: bonusPuan ?? 0,
    istatistik: {
      toplamKilinan: toplamKilinan ?? 0,
      mukemmelGun: mukemmelGun ?? 0,
      toparlanma: toparlanma ?? 0,
    },
    kaza: eskiAnlikGoruntuUret(kazaDefteri.gorunum),
    kazaTempo: kazaTempo ?? {},
    // Bu sürümün çözemediği (yeni sürüm) hareketler de AYNEN taşınır.
    kazaHareketleri: [...kazaDefteri.girdi.hareketler, ...kazaDefteri.bilinmeyenler],
    ayarlar,
  };
};

/**
 * Mevcut yerel verinin anlık görüntüsünü `YedekPayload` olarak toplar (şifrelemeden).
 * İçe-aktarma orkestratörü (yedeklemeSlice) birleştirme için mevcut tarafı bununla alır.
 */
export const mevcutVeriyiTopla = (): Promise<YedekPayload> => payloadOlustur();

/**
 * Birleştirme planını diske yazar ve açılış göç bayrağını kurar — içe aktarmanın
 * DİSK adımı. İki çağıran AYNI yoldan geçer: `yedeklemeSlice.iceAktarmayiUygula`
 * (ardından store'u tazeler) ve cihazlar arası eşitlemenin arka plan yolu (Redux
 * yok; store açılışta diskten yüklenir). İkinci bir yazma yolu AÇMA.
 *
 * Sıra (AGENTS.md "İçe-aktarma sırası"): plan → göç bayrağı (açılış göçü
 * içe-aktarılan günleri EZMESİN).
 *
 * `kaynak`: planın türediği gelen veri. Birleşen anahtarlar plandaki (eskimiş olabilecek)
 * değerle değil, yazma kuyruğunun içinde diskteki GÜNCEL kayıtla yeniden birleştirilir.
 */
export const planiDiskeYaz = async (
  plan: YazimPlani,
  kaynak: { gelen: YedekPayload; secimler: KategoriSecimleri }
): Promise<void> => {
  for (const [anahtar, deger] of Object.entries(plan)) {
    if (anahtar.startsWith(DEPOLAMA_ANAHTARLARI.KAZA_HAREKET_ONEK)) {
      // Kaza defteri: düz yazım DEĞİL, defterin tek kapısından kimlik birleşimi —
      // plan toplandıktan sonra eklenen bir hareket (bildirimden "Kazaya ekle")
      // ezilmesin; bozuk ay anahtarının üstüne yazılmasın.
      await hareketleriEkle(Array.isArray(deger) ? (deger as unknown[]) : []);
      continue;
    }
    const birlestir = yazimAniBirlestiricisi(anahtar, kaynak.gelen, kaynak.secimler);
    if (birlestir) await Depolama.guncelle<unknown>(anahtar, birlestir);
    else await Depolama.yaz(anahtar, deger);
  }
  await Depolama.hamYaz(DEPOLAMA_ANAHTARLARI.NAMAZ_GUN_MIGRASYON, '1');
};

/**
 * Tüm yerel veriyi okur, payload'ı kurar, bütünlük özetini hesaplar, şifreler ve
 * dış zarfı JSON string olarak döndürür (diske/paylaşıma hazır).
 */
export const yedekZarfiOlustur = async (): Promise<string> => {
  const payload = await payloadOlustur();
  const duzMetin = JSON.stringify(payload);
  const kontrol = await kontrolHesapla(duzMetin);
  const { nonce, veri } = await sifrele(duzMetin);

  const zarf: YedekZarfi = {
    bicim: YEDEK_BICIMI,
    surum: YEDEK_ZARF_SURUMU,
    olusturulma: new Date().toISOString(),
    uygulamaSurumu: UYGULAMA.VERSIYON,
    sifreli: true,
    nonce,
    veri,
    kontrol,
  };

  return JSON.stringify(zarf);
};

/**
 * Tüm yerel veriyi yedek zarfına alır, cache dizinine JSON dosyası olarak yazar ve
 * sistem paylaşım iletişim kutusunu açar (DebugLogsSayfasi.handleShareLogs deseni).
 * `Sharing.isAvailableAsync()` false ise sessizce döner.
 */
export const yedeginiPaylas = async (): Promise<void> => {
  const zarf = await yedekZarfiOlustur();
  const dosyaAdi = `namaz-yedek-${bugunuAl()}.json`;
  const dosyaUri = `${FileSystem.cacheDirectory ?? ''}${dosyaAdi}`;
  await FileSystem.writeAsStringAsync(dosyaUri, zarf, {
    encoding: FileSystem.EncodingType.UTF8,
  });
  const paylasimVar = await Sharing.isAvailableAsync();
  if (paylasimVar) {
    await Sharing.shareAsync(dosyaUri, {
      mimeType: 'application/json',
      dialogTitle: metin().yedekleme.paylasBaslik,
    });

    // Damga: "yedek dosyası oluşturuldu ve paylaşım açıldı" — kendi try/catch'inde,
    // paylaşım başarılıyken damga yazımı patlarsa yedeginiPaylas REDDOLMAMALI.
    try {
      await Depolama.yaz(DEPOLAMA_ANAHTARLARI.SON_DISA_AKTARMA, new Date().toISOString());
    } catch (hata) {
      Logger.warn('YedeklemeServisi', 'Son dışa aktarma damgası yazılamadı', hata);
    }
  }
};

/**
 * Sürüm göçü: eski şema sürümlerini güncel sürüme yükseltir. Şu an tek sürüm (1)
 * olduğundan değişiklik yok; ileride şema değişince burada adım adım dönüştürülür.
 */
const surumGocu = (payload: unknown, _surum: number): unknown => {
  // İçerik şeması tek sürümdür (`YEDEK_SURUMU` = 1): değişiklik yok.
  return payload;
};

/**
 * Yedek dosyası içeriğini çözer ve doğrular. Sırasıyla: JSON ayrıştır → biçim →
 * sürüm (uygulamadan yeni ise null) → şifre çöz → bütünlük (checksum) → payload
 * ayrıştır → sürüm göçü → içerik daraltma (`yedekPayloadDogrula`). Herhangi bir adımda
 * hata/uyuşmazlık → `null` (fırlatmaz). iPhone zarf sürümü 1'i açamaz → `eskiSurum`.
 */
export const zarfiCoz = async (dosyaIcerigi: string): Promise<YedekPayload | 'eskiSurum' | null> => {
  // Dosya boyutu bilinmeden okunmuş olabilir (seçici `size` vermeyebilir) → burada da sına.
  if (typeof dosyaIcerigi !== 'string' || dosyaIcerigi.length > AZAMI_YEDEK_DOSYASI_BAYT) return null;
  let zarf: YedekZarfi;
  try {
    zarf = JSON.parse(dosyaIcerigi) as YedekZarfi;
  } catch {
    return null;
  }

  if (!zarf || typeof zarf !== 'object') return null;
  // Biçim doğrulama: bu bir Namaz Akışı yedeği mi?
  if (zarf.bicim !== YEDEK_BICIMI) return null;
  // İleri-uyum: dosya uygulamadan daha yeni bir şemayla oluşturulmuşsa açma.
  if (typeof zarf.surum !== 'number' || zarf.surum > YEDEK_ZARF_SURUMU) return null;
  if (typeof zarf.nonce !== 'string' || typeof zarf.veri !== 'string') return null;

  // Şifre çöz (yanlış nonce/bozuk veri/MAC hatası → null).
  const eski = zarf.surum < YEDEK_ZARF_SURUMU;
  if (eski && !ESKI_KUTU_VAR) return 'eskiSurum';
  const duzMetin = eski ? eskiYedegiCoz(zarf.nonce, zarf.veri) : await coz(zarf.nonce, zarf.veri);
  if (duzMetin === null) return null;

  // Bütünlük: payload düz-metninin SHA-256'sı zarftaki kontrol ile eşleşmeli.
  const kontrol = await kontrolHesapla(duzMetin);
  if (kontrol !== zarf.kontrol) return null;

  let ham: unknown;
  try {
    ham = JSON.parse(duzMetin);
  } catch {
    return null;
  }

  // Zarf anahtarı sır değildir → MAC/özet özgünlük kanıtlamaz; içerik alan alan daraltılır
  // (düz nesne değilse null). Sürüm göçünden SONRA: göç eski şemayı güncele çevirir.
  return yedekPayloadDogrula(surumGocu(ham, zarf.surum), YEDEK_AYAR_ALANLARI);
};
