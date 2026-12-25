/**
 * Seri ve rekoru namaz kayitlarindan ONARIR (saf).
 *
 * Eski motor, uygulama acilmadan (bildirim, widget, saat) tamamlanan gunu kacmis sayiyordu; yarim
 * kalan toparlanma da rekoru dusuruyordu. Kayitlar dogru oldugu icin eksik yazilmis sayilar
 * kesintisiz tam gun zincirinden geri yukseltilir. Sayi ASLA dusurulmez: toparlanmayla kurtarilan
 * seri kayittaki zincirden uzun olabilir.
 */
import type { BugunOncesiSnapshot, SeriDurumu } from '../types/SeriTipleri';
import { gunEkle } from '../utils/TarihYardimcisi';

interface Zincir {
  uzunluk: number;
  baslangic: string;
}

/** Tam gun -> o gunde biten zincir. Ozel gunler zinciri koparmaz, uzunluga da katilmaz. */
const zincirleriCikar = (tamGunler: Iterable<string>, ozelGunler: ReadonlySet<string>): Map<string, Zincir> => {
  const zincirler = new Map<string, Zincir>();
  for (const gun of [...new Set(tamGunler)].filter((g) => !ozelGunler.has(g)).sort()) {
    let onceki = gunEkle(gun, -1);
    while (ozelGunler.has(onceki)) onceki = gunEkle(onceki, -1);
    const bagli = zincirler.get(onceki);
    zincirler.set(gun, { uzunluk: (bagli?.uzunluk ?? 0) + 1, baslangic: bagli?.baslangic ?? gun });
  }
  return zincirler;
};

export const seriyiKayittanOnar = (
  durum: SeriDurumu,
  tamGunler: Iterable<string>,
  ozelGunler: ReadonlySet<string>,
  bugun: string
): SeriDurumu => {
  const zincirler = zincirleriCikar(tamGunler, ozelGunler);

  const yukselt = <T extends SeriDurumu | BugunOncesiSnapshot>(d: T, sinir: string): T => {
    const son = d.sonTamGun ? zincirler.get(d.sonTamGun) : undefined;
    const seriEksik = !!son && son.uzunluk > (d.toparlanmaDurumu?.oncekiSeri ?? d.mevcutSeri);
    const mevcutSeri = seriEksik ? son.uzunluk : d.mevcutSeri;
    let enUzunSeri = Math.max(d.enUzunSeri, mevcutSeri);
    for (const [gun, z] of zincirler) {
      if (gun < sinir) enUzunSeri = Math.max(enUzunSeri, z.uzunluk);
    }
    return {
      ...d,
      mevcutSeri,
      enUzunSeri,
      ...(seriEksik && { seriBaslangici: son.baslangic, toparlanmaDurumu: null }),
    };
  };

  const onarilan = yukselt(durum, bugun);
  // Ayni gun geri alinirsa bu goruntuye donulur; onarilmazsa eksik sayi geri gelir.
  const { bugunOncesi } = durum;
  return bugunOncesi?.tarih
    ? { ...onarilan, bugunOncesi: yukselt(bugunOncesi, bugunOncesi.tarih) }
    : onarilan;
};
