/**
 * Bildirim sözünün SEÇİMİ — SAF. Havuz `core/data/davetSozleri.ts`.
 *
 * Seçim güne bağlıdır (rastgele değil): yeniden planlama aynı günün sözünü değiştirmez ve
 * bir söz havuz bitmeden geri gelmez. Türkçe dışında `null` döner; çağıran sözlükteki cümleyi yazar.
 */
import { DAVET_SOZLERI, type DavetHavuzu } from '../data/davetSozleri';
import { aktifDil } from '../dil/aktifDil';

export interface DavetSozu {
  baslik: string;
  cumle: string;
}

const coz = (satir: string): DavetSozu & { etiket?: string } => {
  const [baslik, cumle, etiket] = satir.split(' | ');
  return { baslik, cumle, etiket };
};

const uygunMu = (etiket: string | undefined, gun: Date): boolean => {
  if (etiket === 'is') return gun.getDay() >= 1 && gun.getDay() <= 5;
  if (etiket === 'hs') return gun.getDay() === 0 || gun.getDay() === 6;
  if (etiket === 'kis') return gun.getMonth() >= 10 || gun.getMonth() <= 1;
  if (etiket === 'yaz') return gun.getMonth() >= 5 && gun.getMonth() <= 7;
  return true;
};

const gunNo = (gun: Date): number => Math.floor(Date.UTC(gun.getFullYear(), gun.getMonth(), gun.getDate()) / 86_400_000);

const obeb = (a: number, b: number): number => (b === 0 ? a : obeb(b, a % b));

const adimlar = new Map<number, number>();

/**
 * Havuzda günlük ilerleme. Havuzla aralarında asaldır (hepsi sırayla çıkar) ve bir sözün en yakın
 * üç komşusu olabildiğince uzak günlere düşer: etiketi uymayan söz yerini komşusuna bırakınca
 * o komşu birkaç gün sonra yinelenmesin.
 */
const adim = (n: number): number => {
  const hazir = adimlar.get(n);
  if (hazir) return hazir;
  let enIyi = 1;
  let enUzak = 0;
  for (let a = 1; a < n; a++) {
    if (obeb(a, n) !== 1) continue;
    let gun = 1;
    while (gun < n && Math.min((gun * a) % n, n - ((gun * a) % n)) > 3) gun++;
    if (gun > enUzak) [enIyi, enUzak] = [a, gun];
  }
  adimlar.set(n, enIyi);
  return enIyi;
};

/**
 * `gun`ün sözü. Aynı gün yinelenen hatırlatma `kalanDk` verir; altın oranla dağıtılır, çünkü
 * doğrusal kaydırma havuz boyu tekrar aralığını bölünce (30 dk, 10 söz) hep aynı sözü getirir.
 */
export function davetSozu(havuz: DavetHavuzu, gun: Date, kalanDk = 0): DavetSozu | null {
  if (aktifDil() !== 'tr') return null;
  const satirlar: readonly string[] = DAVET_SOZLERI[havuz];
  const n = satirlar.length;
  const bas = (gunNo(gun) * adim(n) + Math.floor(((kalanDk * 0.618034) % 1) * n)) % n;
  for (let i = 0; i < n; i++) {
    const { etiket, ...soz } = coz(satirlar[(bas + i) % n]);
    if (uygunMu(etiket, gun)) return soz;
  }
  return null;
}

/** Tek satır: "Sofra seni bekliyor. Bir lokma, bir yudum su, bir niyet." */
export const tekSatir = ({ baslik, cumle }: DavetSozu): string => `${baslik}${/[.?]$/.test(baslik) ? '' : '.'} ${cumle}`;

/** İki satır: kart ilkini büyük, ikincisini altına yazar (`sozuAyir`). */
export const ikiSatir = ({ baslik, cumle }: DavetSozu): string => `${baslik}\n${cumle}`;

/** Muhafız gibi rastgele seçen yüzeyler için etiketsiz havuz; Türkçe dışında boş. */
export const davetHavuzu = (havuz: DavetHavuzu): DavetSozu[] =>
  aktifDil() === 'tr' ? DAVET_SOZLERI[havuz].map(coz).map(({ baslik, cumle }) => ({ baslik, cumle })) : [];

let basliklar: Set<string> | undefined;

/** Gövde `ikiSatir` ile yazılmış bir sözse parçaları; değilse (ayet, sözlük cümlesi) `null`. */
export function sozuAyir(govde: string): DavetSozu | null {
  basliklar ??= new Set(Object.values(DAVET_SOZLERI).flat().map((s) => coz(s).baslik));
  const [baslik, ...kalan] = govde.split('\n');
  return kalan.length > 0 && basliklar.has(baslik) ? { baslik, cumle: kalan.join('\n') } : null;
}
