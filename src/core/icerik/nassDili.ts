/**
 * Nass (ayet/hadis) içeriğinin dil kuralı — SAF.
 *
 * Sahip kararı (2026-10-24): Türkçe dışında YALNIZ ayet. Hadis yalnız repoda künyesi
 * doğrulanmış Türkçe metinle gösterilir (lisansı temiz, dereceli bir hadis çeviri seti
 * yok; dinî denetimden geçmemiş hadis çevirisi yayımlanmaz). Ayet meali QuranEnc'ten
 * birebir ve KESİLMEDEN (`ayetMealleri.ts`, üretici `scripts/icerik/ayet-mealleri-uret.js`);
 * künyede yayımcı ve sürüm yazar. Meali olmayan ayet o dilde gösterilmez (tahmin YOK).
 */
import { aktifDil, bicim, sozluk, yaziyaCevir } from '../dil/aktifDil';
import type { DilKodu } from '../dil/diller';

/** Hadis gösterilen diller. */
export const HADIS_DILLERI: readonly DilKodu[] = ['tr'];

export type NassTuru = 'hadis' | 'ayet';

/** Etkin dilde hadis gösterilebilir mi? */
export const hadisGosterilir = (dil: DilKodu = aktifDil()): boolean => HADIS_DILLERI.includes(dil);

/** QuranEnc başlığından yayımcı: "English Translation - Noor International Center" → "Noor International Center". */
function yayimci(baslik: string): string {
  const i = baslik.lastIndexOf(' - ');
  return i >= 0 ? baslik.slice(i + 3) : baslik;
}

/**
 * Ayetin etkin dildeki meali ve künyesi ("sûre:ayet"). Türkçede `null` döner (Türkçe havuz
 * kendi doğrulanmış metnini taşır); meali olmayan dilde de `null`.
 */
export function ayetMeali(ref: string, dil: DilKodu = aktifDil()): { metin: string; kaynak: string } | null {
  if (dil === 'tr') return null;
  // TEMBEL: bütün dillerin meali; Türkçede hiç gerekmez, arka plan uyanışında belleğe girmesin.
  const { AYET_MEALLERI } = require('../data/ayetMealleri') as typeof import('../data/ayetMealleri');
  const kaynak = AYET_MEALLERI[dil];
  const metin = kaynak?.ayetler[ref];
  if (!kaynak || !metin) return null;
  // Kiril meal (uz, kk) dilin gösterilen yazısına çevrilir (`core/dil/yazi`).
  return {
    metin: yaziyaCevir(metin, dil),
    kaynak: bicim(sozluk(dil).icerik.ayetKunyesi, { ref, yayimci: yaziyaCevir(yayimci(kaynak.baslik), dil), surum: kaynak.surum }),
  };
}
