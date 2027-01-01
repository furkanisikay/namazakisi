/**
 * Ayarlar stack'indeki ekran adlarının TEK KAYNAĞI.
 *
 * `AppNavigator.tsx` bu listeden bir `Record` ile ekran haritası üretir —
 * `Record<AyarlarEkranAdi, ...>` tüm adları zorunlu kıldığı için liste ile
 * gerçek `<Stack.Screen>` tanımları ayrışırsa `npm run typecheck` düşer
 * (nöbetçi TEST değil, DERLEME ZAMANI garantisi — bkz. task-1-brief.md).
 *
 * `src/core/ayarlar/aramaIndeksi.ts` de her kaydın `sayfa` alanı için bu
 * tipi `import type` ile kullanır (runtime bağ kurmaz, `src/core/` saf kalır).
 */
import type { GunlukIcerik } from '../core/icerik/gununAyeti';
import type { DuvarKagidiAyari } from '../core/icerik/gununAyetiYuku';
import type { NamazId } from '../core/rehber/namazlar';
import type { SorunKonusu } from '../core/tani/mektup';
export const AYARLAR_EKRANLARI = [
  'AyarlarAna',
  // Sade tasarım (Dalga 3): görev bazlı yeni sayfalar
  'Hatirlatmalar',
  'VakitGirinceAyarlari',
  'CumaHatirlatmaAyarlari',
  'OrucAyarlari',
  'CamiyeGitAyarlari',
  'YatisHatirlatmaAyarlari',
  'TakvimCakismaAyarlari',
  'GunSonuAyarlari',
  'OzelGunAyarlari',
  'NamazVakitleriAyarlari',
  'SaatVeWidgetAyarlari',
  // Günün ayeti (#380 widget, #381 duvar kâğıdı): sayfa widget'tan da açılır (`namazakisi://gunun-ayeti`)
  'GununAyeti',
  // Ayeti seçilen arka planla hikâye görseli olarak paylaşma
  'AyetPaylas',
  // Duvar kâğıdı görünümü düzenleyicisi (tam ekran, kendi üst çubuğu)
  'DuvarDuzenleyici',
  // Cuma hutbesi: özü (kendi üst çubuğu) ve tam metni; cuma hatırlatmasından da açılır (`useHutbeIstegi`)
  'CumaHutbesi',
  'HutbeMetni',
  // 3B namaz rehberi (yalnız Türkçe arayüzde satırı görünür)
  'NamazRehberi',
  // Cepteki telefonun (ya da saatin) rekât sayması
  'RekatAyarlari',
  // Rekât saymanın vakit vakit seçimleri
  'RekatAyrinti',
  'Yardim',
  'Camilerim',
  'KonumAyarlari',
  'GorünumAyarlari', // dil-haric: kimlik (rota adı)
  // Arayüz dili (seçicide birden çok dil varken Ayarlar'da satırı görünür)
  'DilAyarlari',
  'BildirimAyarlari',
  'SeriHedefAyarlari',
  'MuhafizAyarlari',
  'Hakkinda',
  'NafileAyarlari',
  'NowBarAyarlari',
  'CamideyimAyarlari',
  'NamazModuAyarlari',
  'SaatAyarlari',
  // Cihaz ağı: bağlı TV'ler + saat (tasarım 2026-10-21); TV ekleme aşağıdaki sayfada
  'Cihazlarim',
  // Telefon ↔ tablet eşleştirme (kod göster / okut)
  'CihazEkle',
  // Android TV ekleme (QR ya da 7 haneli kod)
  'TelevizyonAyarlari',
  'KildimUygulamalari',
  'OtomasyonRehberi',
  'DebugLogs',
  'TakvimAyarlari',
  'SeferilikAyarlari',
  // Hesap yöntemi (ülkeye göre takvim, ikindi, dakika düzeltmesi)
  'HesapYontemiAyarlari',
  'NelerYeni',
  'YedeklemeAktarim',
  'IceAktarmaSihirbazi',
  'EsitlemeAyarlari',
  'TaniGeriBildirim',
] as const;

export type AyarlarEkranAdi = (typeof AYARLAR_EKRANLARI)[number];

/**
 * `vurgula` çapası olan HER hedef sayfaya gidebilir. `ac`: Hatırlatmalar'daki anahtar
 * ayrıntıda açma akışını başlatsın (rıza isteyen takvim çakışması).
 */
type OrtakAyarParametreleri = { vurgula?: string; ac?: boolean };

/**
 * `namazakisi://tv?v=1&a=…&p=…&k=…` derin bağlantısının sorgu alanları (iPhone kamerasıyla
 * okutulan TV QR'ı). React Navigation sorguyu dize parametrelere çevirir; sayfa onları tek
 * doğrulama kapısından (`tvQrCoz`) geçirir.
 */
export type TvDerinParametreleri = { v?: string; a?: string; p?: string; k?: string; i?: string; s?: string; d?: string };

/** `namazakisi://cihaz?…` (telefon ↔ tablet kare kodu) alanları; aynı doğrulama kapısından geçer. */
export type CihazDerinParametreleri = { v?: string; a?: string; p?: string; i?: string; s?: string; d?: string; t?: string };

export type AyarlarStackParamList = Record<AyarlarEkranAdi, OrtakAyarParametreleri | undefined> & {
  TelevizyonAyarlari: (OrtakAyarParametreleri & TvDerinParametreleri) | undefined;
  CihazEkle: (OrtakAyarParametreleri & CihazDerinParametreleri) | undefined;
  /** `namaz`: rehber sıradaki yerine bu namazla açılır. */
  NamazRehberi: (OrtakAyarParametreleri & { anaEkrandan?: boolean; namaz?: NamazId }) | undefined;
  /** `basla`: hatırlatmadan ya da Kontrol Merkezi'nden gelindi, sayma hemen başlar. */
  RekatAyarlari: (OrtakAyarParametreleri & { basla?: boolean }) | undefined;
  /** `tarih`: hutbenin cuması (YYYY-MM-DD); yoksa telefondaki son hutbe. */
  CumaHutbesi: (OrtakAyarParametreleri & { tarih?: string }) | undefined;
  /** `vurgu`: özdeki sözün sırası; metin ona kaydırılır. */
  HutbeMetni: OrtakAyarParametreleri & { tarih: string; vurgu?: number };
  /** `konu`: sorun bu konu seçili açılır (kapanma kartı, açılmayan ekran). */
  TaniGeriBildirim: (OrtakAyarParametreleri & { konu?: SorunKonusu }) | undefined;
  /** `bilgi`: seçim ne olursa olsun bilgiler okunur; `cevap`: sorunun cevabı açık gelir (widget dokunuşunda sorgudan "1"). */
  GununAyeti: (OrtakAyarParametreleri & { anaEkrandan?: boolean; icerik?: GunlukIcerik; cevap?: boolean | string }) | undefined;
  /** `ayetRef`: paylaşılacak ayet ("62:9"); yoksa şu anki ayet. `bilgi`: liste bilgilerden kurulur. */
  AyetPaylas: (OrtakAyarParametreleri & { ayetRef?: string; icerik?: GunlukIcerik; gorunum?: { arka: DuvarKagidiAyari['zemin']; foto: { uri: string; genislik: number; yukseklik: number } | null; fotoAyari: DuvarKagidiAyari['foto'] } }) | undefined;
};
