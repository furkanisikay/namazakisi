/**
 * Kaza Defteri özelliği için tip tanımları
 */

/** Kaza namazı KİMLİĞİ (depolama/karşılaştırma anahtarı). Görünen ad: `KAZA_ADLARI`. */
export type KazaNamazAdi = 'Sabah' | 'Öğle' | 'İkindi' | 'Akşam' | 'Yatsı' | 'Vitir'; // dil-haric: kimlik

export const KAZA_NAMAZ_LISTESI: KazaNamazAdi[] = [
  'Sabah',
  'Öğle', // dil-haric: kimlik
  'İkindi', // dil-haric: kimlik
  'Akşam', // dil-haric: kimlik
  'Yatsı', // dil-haric: kimlik
  'Vitir',
];

/**
 * Tek bir namaz türü için kaza takip verisi
 */
export interface KazaNamaz {
  namazAdi: KazaNamazAdi;
  toplamBorc: number;    // Eklenen toplam borç miktarı
  kalanBorc: number;     // Henüz kılınmamış kaza sayısı
  tamamlanan: number;    // Toplam kılınan (tüm zamanlar)
}

/**
 * Kaza Defteri'nin tüm durumu
 */
export interface KazaDurumu {
  namazlar: KazaNamaz[];       // 6 namaz türü (Vitir dahil)
  toplamKalan: number;         // Tüm kalanların toplamı
  toplamTamamlanan: number;    // Tüm tamamlananların toplamı

  // Günlük takip
  gunlukHedef: number;         // Günlük hedef (0 = belirsiz)
  gunlukTamamlanan: number;    // Bugün kılınan kaza sayısı
  gunlukHedefTarihi: string;   // YYYY-MM-DD — gece sıfırlama için

  // Gizlilik
  toplamGizleMi: boolean;      // Toplam borç sayısını blur'la gizle

  // Meta
  guncellemeTarihi: string;
}

/**
 * Hesaplama Sihirbazı için kullanıcı girdisi
 */
export interface HesaplamaSihirbazGirdisi {
  dogumTarihi: string;               // YYYY-MM-DD
  ergenlikYasi: number;              // Varsayılan: erkek=14, kız=12
  kildigiTahminiYuzdesi: number;     // 0–100: bugüne kadar namazların yüzde kaçını kıldı
}

/**
 * Motivasyon önerisi — "Her vakitten sonra X kaza kılarsanız Y günde biter"
 */
export interface MotivasyonOnerisi {
  kazaAdediPerVakit: number;       // Örn: 3
  toplamGunlukKaza: number;        // kazaAdediPerVakit × 6 vakit
  tamamlanmaGunSayisi: number;     // toplamKalan / toplamGunlukKaza
  tamamlanmaAySayisi: number;      // tamamlanmaGunSayisi / 30
  aciklama: string;                // "Her vakitten sonra 3 kaza kılarsanız 47 günde biter"
}

/** Defterin hızı ve bitiş günü (`kazaIstatistikHesapla`). */
export interface KazaIstatistik {
  /** Son bir ayda günde kılınan kaza. */
  gunlukOrtalama: number;
  /** ISO tarih; hız borca yetişmiyorsa null. */
  tahminiTamamlanmaTarihi: string | null;
  /** Hızın bir üstündeki tam sayı ve onunla bitiş günü. */
  birFazla: { hedef: number; tarih: string } | null;
  motivasyonOnerileri: MotivasyonOnerisi[];
}
