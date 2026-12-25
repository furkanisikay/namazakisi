/**
 * Bir namaz gününün KAPANIŞI: beş vaktin hepsi, ERTESİ GÜN ÖĞLE GİRENE kadar işaretlenebilir
 * (sahip kararı 2026-12-25). O ana kadar seri kırılmış sayılmaz; sonrasında kayıt yine düzelir
 * ama işaret "geç"tir ve seriye sayılmaz (`gecAnahtari`).
 */
import { Coordinates } from 'adhan';
import { aktifPrayerTimes } from '../vakit/aktifHesap';
import { koordinatGecerliMi, type NafileKoordinat } from '../nafile/gunVakitleri';
import { gunEkle, ISOTarihiDateNesnesiNeCevir } from '../utils/TarihYardimcisi';

/** Konum yokken öğle vakti yerine geçen saat (dakika). */
const VARSAYILAN_OGLE_DAKIKASI = 13 * 60;

/** `gun`ün (YYYY-MM-DD) kapandığı an: ertesi günün öğle girişi; konum yoksa 13:00. */
export const gunKapanisAni = (gun: string, koordinat: NafileKoordinat | null | undefined): Date => {
  const ertesi = ISOTarihiDateNesnesiNeCevir(gunEkle(gun, 1));
  if (koordinatGecerliMi(koordinat)) {
    const ogle = aktifPrayerTimes(new Coordinates(koordinat.lat, koordinat.lng), ertesi).dhuhr;
    if (!Number.isNaN(ogle.getTime())) return ogle;
  }
  ertesi.setHours(0, VARSAYILAN_OGLE_DAKIKASI, 0, 0);
  return ertesi;
};
