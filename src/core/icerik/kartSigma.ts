/**
 * Bildirime yazılacak metnin YER tahmini — SAF.
 *
 * Aynı söz Tamilcede Almancanın bir buçuk katı, Japoncada harf başına iki katı yer kaplar; harf
 * saymak yetmez. Pay = yazının harf genişliği × satır yüksekliği (Latin = 1), 78 dilin gerçek
 * metninden ölçüldü. Kesin yerleşimi telefonda `BildirimKarti.kt` yapar; burası yalnız sığmayacak
 * AYETİ baştan seçmemek içindir (ayet kesilmez).
 */
const ALAN_PAYI: readonly [sonKod: number, pay: number][] = [
  [0x02ff, 1], // Latin
  [0x052f, 1.13], // Yunan, Kiril
  [0x058f, 1.4], // Ermeni
  [0x05ff, 1.2], // İbrani
  [0x07ff, 1.32], // Arap, Thaana, N'Ko
  [0x0aff, 1.1], // Devanagari, Bengal, Gurmukhi, Gucerat
  [0x0fff, 1.4], // Tamil, Telugu, Kannada, Malayalam, Seylan, Tay, Lao
  [0x10ff, 1.5], // Burma, Gürcü
  [0x13ff, 1.4], // Habeş
  [0x1fff, 1.15], // Kmer
  [0x2fff, 1],
  [0xffff, 2.4], // Çin, Japon, Kore
];

/** Künyesiyle birlikte açık karta Türkçe boyunda sığan en uzun ayet (Latin harfi cinsinden). */
export const KARTA_SIGAN_ALAN = 200;

export function metinAlani(metin: string): number {
  let alan = 0;
  for (const c of metin) {
    const kod = c.codePointAt(0) ?? 0;
    alan += c === ' ' ? 0.55 : (ALAN_PAYI.find(([son]) => kod <= son)?.[1] ?? 1);
  }
  return alan;
}

export const kartaSigar = (metin: string, kaynak = ''): boolean => metinAlani(metin) + metinAlani(kaynak) * 0.85 <= KARTA_SIGAN_ALAN;
