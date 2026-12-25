/**
 * Seri ve rekoru namaz kayitlarindan ONARIR (saf).
 *
 * Eski motor, uygulama acilmadan (bildirim, widget, saat) tamamlanan gunu kacmis sayiyordu; yarim
 * kalan toparlanma da rekoru dusuruyordu. Kayitlar ilk gunden BUGUNKU motordan gecirilir, eksik
 * yazilmis sayilar cikan sonuca yukseltilir. Sayi ASLA dusurulmez.
 */
import { gunEkle } from '../../core/utils/TarihYardimcisi';
import { ozelGunKumesi } from '../../core/seri/ozelGunKumesi';
import type { GunlukNamazlar } from '../../core/types';
import type { OzelGunAyarlari, SeriAyarlari, SeriDurumu } from '../../core/types/SeriTipleri';
import { bosSeriDurumuOlustur, gunTamMi, oncekiGunuAl, ozelGunAktifMi, seriHesapla } from './SeriHesaplayiciServisi';

/** Kaydi olan ilk gunden `son` gune (dahil) kadar motoru bastan kosturur. */
const bastanHesapla = (
  kayitlar: GunlukNamazlar[],
  son: string,
  ayarlar: SeriAyarlari,
  ozelGunAyarlari: OzelGunAyarlari
): SeriDurumu | null => {
  const gunler = new Map(kayitlar.map((k) => [k.tarih, k]));
  const ilk = [...gunler.keys()].sort()[0];
  const ozelGunler = ozelGunKumesi(ozelGunAyarlari);
  let durum: SeriDurumu | null = null;
  // Eski surum erken bitirilen araligin sonunu kisaltmiyordu: aralikta tam gun gorulunce bitmis sayilir.
  let aralikBitti = false;
  for (let gun = ilk; gun && gun <= son; gun = gunEkle(gun, 1)) {
    const kayit = gunler.get(gun) ?? null;
    if (!ozelGunler.has(gun)) aralikBitti = false;
    else if (gunTamMi(kayit, ayarlar.tamGunEsigi)) aralikBitti = true;
    const dondur = ozelGunAktifMi(gun, ozelGunAyarlari) || (ozelGunler.has(gun) && !aralikBitti);
    // Motor yalniz aktif araligi tanir: donuk gun ona tek gunluk aktif aralik olarak verilir.
    const gununAyari: OzelGunAyarlari = {
      ozelGunModuAktif: dondur,
      aktifOzelGun: dondur ? { id: '', baslangicTarihi: gun, bitisTarihi: gun, olusturulmaTarihi: '' } : null,
      gecmisKayitlar: [],
    };
    // Buz gecmise islemez: eskiden toparlanmada kacan gun seriyi bitirirdi, aylar onceki seri geri gelmesin.
    if (durum?.toparlanmaDurumu && !durum.dondurulduMu && durum.sonTamGun && durum.sonTamGun < oncekiGunuAl(gun)) {
      durum = { ...bosSeriDurumuOlustur(), enUzunSeri: durum.enUzunSeri };
    }
    durum = seriHesapla(durum, kayit, null, ayarlar, gununAyari, gun).seriDurumu;
  }
  return durum;
};

/** Toparlanmada seri, kurtarilacak eski sayidir. */
const seriUzunlugu = (d: SeriDurumu): number => d.toparlanmaDurumu?.oncekiSeri ?? d.mevcutSeri;

export const seriyiKayittanOnar = (
  durum: SeriDurumu,
  kayitlar: GunlukNamazlar[],
  bugun: string,
  ayarlar: SeriAyarlari,
  ozelGunAyarlari: OzelGunAyarlari
): SeriDurumu => {
  // Motorun son isledigi gune kadar: sonrasini acilistaki seri kontrolu puaniyla birlikte isler.
  const son = durum.sonTamGun ?? oncekiGunuAl(bugun);
  const hesap = bastanHesapla(kayitlar, son, ayarlar, ozelGunAyarlari);
  if (!hesap) return durum;

  const enUzunSeri = Math.max(durum.enUzunSeri, hesap.enUzunSeri);
  const { bugunOncesi } = durum;
  // Ayni gun geri alinirsa bu goruntuye donulur; onarilmazsa eksik sayi geri gelir.
  const hesapOncesi = bugunOncesi && hesap.bugunOncesi?.tarih === bugunOncesi.tarih ? hesap.bugunOncesi : null;
  const oncesiRekoru = Math.max(bugunOncesi?.enUzunSeri ?? 0, hesapOncesi?.enUzunSeri ?? 0);

  // Donuk biten hesapta son tam gun geridedir (ozel gun bitince motor `sonTamGun`u dune ceker).
  const ayniGun = !durum.sonTamGun || hesap.sonTamGun === durum.sonTamGun || hesap.dondurulduMu;
  if (!ayniGun || seriUzunlugu(hesap) <= seriUzunlugu(durum)) {
    return { ...durum, enUzunSeri, ...(bugunOncesi && { bugunOncesi: { ...bugunOncesi, enUzunSeri: oncesiRekoru } }) };
  }
  return {
    ...durum,
    enUzunSeri,
    mevcutSeri: hesap.mevcutSeri,
    seriBaslangici: hesap.seriBaslangici,
    toparlanmaDurumu: hesap.toparlanmaDurumu,
    sonTamGun: durum.sonTamGun ?? hesap.sonTamGun,
    ...(bugunOncesi && { bugunOncesi: { ...(hesapOncesi ?? bugunOncesi), enUzunSeri: oncesiRekoru } }),
  };
};
