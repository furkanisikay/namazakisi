/** Rehber hangi namazla açılır: süren vaktin namazı; o kılındıysa ya da vakti yoksa sıradaki. */
import { ozelGunBul, ramazanGunuMu } from '../samimiyet/ozelGunler';
import { gunEkle, ISOTarihiDateNesnesiNeCevir } from '../utils/TarihYardimcisi';
import type { NamazId } from './namazlar';

const SIRA = ['imsak', 'ogle', 'ikindi', 'aksam', 'yatsi'] as const;
type Vakit = (typeof SIRA)[number];
const NAMAZ = { imsak: 'sabah', ogle: 'ogle', ikindi: 'ikindi', aksam: 'aksam', yatsi: 'yatsi' } as const;

/** Bayram namazı yalnız ilk gün kılınır; bir önceki gün arefedir. */
const bayramSabahiMi = (iso: string) => /Bayrami$/.test(ozelGunBul(iso)?.tur ?? '') && ozelGunBul(gunEkle(iso, -1))?.tur === 'arefe';

export function siradakiNamaz(g: {
  /** Namaz günü (gece yarısından sonra dün). */
  gun: string;
  vakit: Vakit | 'gunes';
  kilinan: readonly string[];
  kadin: boolean;
}): { id: NamazId; vakit: Vakit; ertesiGun: boolean } {
  const sabahBitti = g.vakit === 'gunes' || (g.vakit === 'imsak' && g.kilinan.includes('imsak'));
  let sira = g.vakit === 'gunes' ? 1 : SIRA.indexOf(g.vakit);
  if (g.vakit !== 'gunes' && g.kilinan.includes(g.vakit)) sira++;
  // Ramazan akşamla başlar: ertesi günü oruçlu olan her gece teravih vardır
  if (sira === SIRA.length && ramazanGunuMu(gunEkle(g.gun, 1))) return { id: 'teravih', vakit: 'yatsi', ertesiGun: false };
  const vakit = SIRA[sira % SIRA.length];
  if (sabahBitti && bayramSabahiMi(g.gun)) return { id: 'bayram', vakit, ertesiGun: false };
  const cuma = vakit === 'ogle' && !g.kadin && ISOTarihiDateNesnesiNeCevir(g.gun).getDay() === 5;
  return { id: cuma ? 'cuma' : NAMAZ[vakit], vakit, ertesiGun: sira === SIRA.length };
}
