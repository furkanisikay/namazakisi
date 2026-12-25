/**
 * Teşrik tekbirinin vakitleri — SAF. Arefe sabahından Kurban Bayramı'nın dördüncü günü ikindisine
 * kadar 23 vakit, her farzın ardından (Din İşleri Yüksek Kurulu, cevap 297).
 */
import { ozelGunBul } from '../samimiyet/ozelGunler';
import { gunEkle } from '../utils/TarihYardimcisi';

export const TESRIK_VAKIT_SAYISI = 23;
const VAKITLER = ['imsak', 'ogle', 'ikindi', 'aksam', 'yatsi'];

/** Bu vaktin farzı 23 vaktin kaçıncısı (1-23)? Teşrik vakti değilse `null`. `gunIso` namaz günüdür. */
export function tesrikSirasi(gunIso: string, vakit: string): number | null {
  const v = VAKITLER.indexOf(vakit);
  if (v < 0) return null;
  for (let gun = 0; gun < 5; gun++) {
    const arefe = gunEkle(gunIso, -gun);
    if (ozelGunBul(arefe)?.tur !== 'arefe' || ozelGunBul(gunEkle(arefe, 1))?.tur !== 'kurbanBayrami') continue;
    const sira = gun * VAKITLER.length + v + 1;
    return sira <= TESRIK_VAKIT_SAYISI ? sira : null;
  }
  return null;
}

export const tesrikVaktiMi = (gunIso: string, vakit: string): boolean => tesrikSirasi(gunIso, vakit) !== null;
