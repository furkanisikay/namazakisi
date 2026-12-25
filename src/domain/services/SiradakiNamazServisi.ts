/** Namaz rehberinin açılacağı namaz ve giriş saati ("15:27"). Konum yoksa `null`: rehber sabahla açılır. */
import { NamazVaktiHesaplayiciServisi } from './NamazVaktiHesaplayiciServisi';
import { kilinanVakitleriAl } from '../../data/local/LocalNamazServisi';
import { bayramNamaziSaati } from '../../core/ozelGun/bayramNamazi';
import { siradakiNamaz } from '../../core/rehber/siradakiNamaz';
import type { NamazId } from '../../core/rehber/namazlar';
import { aktifGunuHesapla } from '../../core/utils/gunNavigasyonYardimcisi';
import { bugunuAl, gunEkle, ISOTarihiDateNesnesiNeCevir } from '../../core/utils/TarihYardimcisi';

const bayram = (k: { latitude: number; longitude: number } | null, gun: string) => k && bayramNamaziSaati({ lat: k.latitude, lng: k.longitude }, gun);

export async function siradakiNamaziBul(kadin: boolean): Promise<{ id: NamazId; gun: string; saat?: string } | null> {
  const servis = NamazVaktiHesaplayiciServisi.getInstance();
  const suan = servis.getSuankiVakitBilgisi();
  const vakitler = (iso: string) => servis.getGunlukVakitler(ISOTarihiDateNesnesiNeCevir(iso));
  const bugun = bugunuAl();
  const imsak = suan && vakitler(bugun)?.imsak;
  if (!suan || !imsak) return null;
  const gun = aktifGunuHesapla(bugun, new Date(), imsak, gunEkle(bugun, -1));
  const s = siradakiNamaz({ gun, vakit: suan.vakit, kilinan: await kilinanVakitleriAl(gun), kadin });
  const giris = s.id === 'bayram' ? bayram(servis.getKonfig(), gun) : vakitler(s.ertesiGun ? gunEkle(gun, 1) : gun)?.[s.vakit];
  const iki = (n: number) => String(n).padStart(2, '0');
  return { id: s.id, gun, saat: giris ? `${iki(giris.getHours())}:${iki(giris.getMinutes())}` : undefined };
}
