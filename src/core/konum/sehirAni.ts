/**
 * Şehir anı: yeni yerde sıradaki vakit evdekinden en az 5 dk farklıysa ne yazılır (saf).
 * Ev = ikamet ("Burası evim"). İki yer aynı ülkede (aynı saat diliminde) olmalıdır; çağıran denetler.
 */
import { Coordinates } from 'adhan';
import { bicim, metin } from '../dil/aktifDil';
import { dakikaKisa } from '../dil/sure';
import { saatMetni } from '../anaEkran/vakitAraligi';
import { aktifPrayerTimes } from '../vakit/aktifHesap';
import type { KonumAdiGirdisi } from './konumDegisimBildirimi';

/** Bundan küçük fark söylenmez; yolda da fark bir önceki bildirimden bu kadar değişmedikçe yinelenmez. */
export const SEHIR_FARKI_ESIGI_DK = 5;

type Nokta = { lat: number; lng: number };

const FARZLAR = [
  ['imsak', 'fajr'],
  ['ogle', 'dhuhr'],
  ['ikindi', 'asr'],
  ['aksam', 'maghrib'],
  ['yatsi', 'isha'],
] as const;

export interface SehirAni {
  baslik: string;
  govde: string;
  /** Buradaki vakit evdekinden kaç dk sonra (erkense eksi). */
  farkDk: number;
}

/** `null` = fark küçük, bildirim gerekmez. */
export function sehirAni(yeni: Nokta, adres: KonumAdiGirdisi, ev: Nokta, simdi: Date): SehirAni | null {
  for (const gun of [0, 1]) {
    const tarih = new Date(simdi.getFullYear(), simdi.getMonth(), simdi.getDate() + gun);
    const burada = aktifPrayerTimes(new Coordinates(yeni.lat, yeni.lng), tarih);
    const siradaki = FARZLAR.find(([, ad]) => burada[ad] > simdi);
    if (!siradaki) continue;
    const [vakit, ad] = siradaki;
    const evde = aktifPrayerTimes(new Coordinates(ev.lat, ev.lng), tarih)[ad];
    const farkDk = Math.round((burada[ad].getTime() - evde.getTime()) / 60000);
    if (!(Math.abs(farkDk) >= SEHIR_FARKI_ESIGI_DK)) return null;
    const m = metin().yasayanSeri;
    return {
      baslik: bicim(farkDk < 0 ? m.erken : m.gec, { vakit: metin().vakit.adlar[vakit], sure: dakikaKisa(Math.abs(farkDk)) }),
      govde: bicim(m.sehirGovde, { yer: adres.il.trim() || adres.ilce.trim(), saat: saatMetni(burada[ad]), ev: saatMetni(evde) }),
      farkDk,
    };
  }
  return null;
}
