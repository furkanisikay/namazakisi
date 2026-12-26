/** Namaz rehberinin açılacağı namaz ve giriş saati ("15:27"). Konum yoksa `null`: rehber sabahla açılır. */
import { NamazVaktiHesaplayiciServisi } from './NamazVaktiHesaplayiciServisi';
import { kilinanVakitleriAl } from '../../data/local/LocalNamazServisi';
import { bayramNamaziSaati } from '../../core/ozelGun/bayramNamazi';
import { diyanetTakvimiMi } from '../../core/ozelGun/gununKartlari';
import { tesrikVaktiMi } from '../../core/ozelGun/tesrik';
import { siradakiNamaz } from '../../core/rehber/siradakiNamaz';
import type { NamazId } from '../../core/rehber/namazlar';
import { aktifGunuHesapla } from '../../core/utils/gunNavigasyonYardimcisi';
import { bugunuAl, gunEkle, ISOTarihiDateNesnesiNeCevir } from '../../core/utils/TarihYardimcisi';

const FARZLAR = [['sabah', 'imsak'], ['ogle', 'ogle'], ['cuma', 'ogle'], ['ikindi', 'ikindi'], ['aksam', 'aksam'], ['yatsi', 'yatsi']] as const satisfies readonly (readonly [NamazId, string])[];

const bayram = (k: { latitude: number; longitude: number } | null, gun: string) => k && bayramNamaziSaati({ lat: k.latitude, lng: k.longitude }, gun);

export async function siradakiNamaziBul(kadin: boolean): Promise<{ id: NamazId; gun: string; saat?: string; saatler: Partial<Record<NamazId, string>>; tesrik: NamazId[] } | null> {
  const servis = NamazVaktiHesaplayiciServisi.getInstance();
  const suan = servis.getSuankiVakitBilgisi();
  const vakitler = (iso: string) => servis.getGunlukVakitler(ISOTarihiDateNesnesiNeCevir(iso));
  const bugun = bugunuAl();
  const imsak = suan && vakitler(bugun)?.imsak;
  if (!suan || !imsak) return null;
  const gun = aktifGunuHesapla(bugun, new Date(), imsak, gunEkle(bugun, -1));
  const s = siradakiNamaz({ gun, vakit: suan.vakit, kilinan: await kilinanVakitleriAl(gun), kadin });
  const giris = s.id === 'bayram' ? bayram(servis.getKonfig(), gun) : s.id === 'teravih' ? undefined : vakitler(s.ertesiGun ? gunEkle(gun, 1) : gun)?.[s.vakit];
  // Teşrik günleri Diyanet takvimindendir; başka takvimde bayram bir gün oynayabildiği için adım eklenmez
  const tesrikli = ([, vakit]: readonly [NamazId, string]) => tesrikVaktiMi(s.ertesiGun && vakit === s.vakit ? gunEkle(gun, 1) : gun, vakit);
  const tesrik = diyanetTakvimiMi() ? FARZLAR.filter(tesrikli).map(([namaz]) => namaz) : [];
  const iki = (n: number) => String(n).padStart(2, '0');
  const yaz = (z: Date) => `${iki(z.getHours())}:${iki(z.getMinutes())}`;
  // seçicideki beş vaktin saati: sıradaki namazın günü
  const gunun = vakitler(s.ertesiGun ? gunEkle(gun, 1) : gun);
  const saatler = gunun ? Object.fromEntries(FARZLAR.map(([namaz, vakit]) => [namaz, yaz(gunun[vakit])])) : {};
  return { id: s.id, gun, saat: giris ? yaz(giris) : undefined, saatler, tesrik };
}
