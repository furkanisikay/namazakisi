/**
 * Bayram namazının vakti — SAF.
 *
 * Diyanet'in il il ilan ettiği saatler güneşin 5° yükseldiği ana denk gelir (81 il, 2026'nın iki
 * bayramı: ortanca 5,05° ve 5,03°, sapma en çok 1-2 dakika). Hesap çevrimdışı ve her yerde çalışır.
 * Kaynak ve ölçüm: `docs/superpowers/specs/2026-12-25-bayram-teravih-tesrik-kaynak.md`.
 */
import { Coordinates } from 'adhan';
import { ozelGunBul } from '../samimiyet/ozelGunler';
import { gunEkle, ISOTarihiDateNesnesiNeCevir } from '../utils/TarihYardimcisi';
import { aktifPrayerTimes } from '../vakit/aktifHesap';

const GUNES_YUKSEKLIGI = 5;

/** Bayram namazı yalnız ilk gün kılınır: bir önceki gün arefedir. */
export const bayramNamaziGunuMu = (iso: string): boolean =>
  /Bayrami$/.test(ozelGunBul(iso)?.tur ?? '') && ozelGunBul(gunEkle(iso, -1))?.tur === 'arefe';

/** O sabahın bayram namazı saati. Güneşin 5°'ye çıkmadığı yerde (kutup kışı) `null`. */
export function bayramNamaziSaati(konum: { lat: number; lng: number }, iso: string): Date | null {
  const pt = aktifPrayerTimes(new Coordinates(konum.lat, konum.lng), ISOTarihiDateNesnesiNeCevir(iso), (p) => {
    // Negatif "imsak açısı" güneşin ufkun üstündeki yüksekliğidir; yöntemin düzeltmeleri karışmaz.
    p.method = 'Other';
    p.fajrAngle = -GUNES_YUKSEKLIGI;
    p.adjustments = { ...p.adjustments, fajr: 0 };
    p.methodAdjustments = { ...p.methodAdjustments, fajr: 0 };
  });
  // Açı tutmayınca adhan gece payına düşer ve güneşten ÖNCESİNİ verir.
  return pt.fajr > pt.sunrise && pt.fajr < pt.dhuhr ? pt.fajr : null;
}
