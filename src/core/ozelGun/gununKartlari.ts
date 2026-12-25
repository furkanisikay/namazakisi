/**
 * Bayram namazı, teşrik tekbiri ve teravih: ana ekran kartı ve vakit bildirimindeki cümle — SAF.
 * İki yüzey aynı kuraldan beslenir. Günler Diyanet tablosundandır (`samimiyet/ozelGunler`).
 */
import { ozelGunBul, ramazanGunuMu } from '../samimiyet/ozelGunler';
import { gunEkle } from '../utils/TarihYardimcisi';
import { aktifHesapAyari } from '../vakit/aktifHesap';
import { aktifDil, metin } from '../dil/aktifDil';
import type { Sozluk } from '../dil/sozluk/tr';
import { OKUMALAR } from '../rehber/okumalar';
import { okunusSec } from '../rehber/okunus';
import { bayramNamaziGunuMu, bayramNamaziSaati } from './bayramNamazi';
import { tesrikSirasi } from './tesrik';

type Konum = { lat: number; lng: number };

/** `one`: tam şimdi yapılacak iş — kart vakit kartının ÜSTÜNE çıkar (değilse altındadır). */
export type GununKarti = { one: boolean } & (
  | { tur: 'bayram'; saat: string; yarin: boolean }
  | { tur: 'tesrik'; sira: number }
  | { tur: 'teravih' }
);

/** İlk teravih ilk oruçtan önceki gece kılınır, arefe gecesi kılınmaz. */
export const teravihGecesiMi = (gunIso: string): boolean => ramazanGunuMu(gunEkle(gunIso, 1));

/** Tablo Diyanet'indir: başka takvime uyan kullanıcıda bayram bir gün oynayabilir. */
export const diyanetTakvimiMi = (): boolean => aktifHesapAyari().profil === 'diyanet';

export const saatYaz = (t: Date): string => `${String(t.getHours()).padStart(2, '0')}:${String(t.getMinutes()).padStart(2, '0')}`;

const bayramSaati = (konum: Konum, iso: string): string | null => {
  const t = bayramNamaziGunuMu(iso) ? bayramNamaziSaati(konum, iso) : null;
  return t && saatYaz(t);
};

/** @param g.gun namaz günü; @param g.takvimGunu cihazın bugünü (gece yarısından sonra bir gün ileridedir);
 * @param g.kilindi bu vaktin farzı işaretlendi mi: tekbir ve teravih farzın ardındandır, o an öne geçer */
export function gununKartlari(g: { gun: string; takvimGunu: string; vakit: string; kilindi: boolean; konum: Konum }): GununKarti[] {
  const kartlar: GununKarti[] = [];
  const sabah = g.vakit === 'imsak' || g.vakit === 'gunes';
  const arefe = ozelGunBul(g.gun)?.tur === 'arefe' && ['ikindi', 'aksam', 'yatsi'].includes(g.vakit);
  const bayramGunu = arefe ? gunEkle(g.gun, 1) : g.gun;
  const saat = sabah || arefe ? bayramSaati(g.konum, bayramGunu) : null;
  if (saat) kartlar.push({ tur: 'bayram', saat, yarin: bayramGunu > g.takvimGunu, one: g.vakit === 'gunes' });
  const sira = tesrikSirasi(g.gun, g.vakit);
  if (sira) kartlar.push({ tur: 'tesrik', sira, one: g.kilindi });
  if (g.vakit === 'yatsi' && teravihGecesiMi(g.gun)) kartlar.push({ tur: 'teravih', one: g.kilindi });
  return kartlar;
}

/** Hatırlatmalar satırının ve ayar aramasının ortak başlığı. */
export const bayramTesrikBasligi = (s: Sozluk): string => [s.ozelGun.bayramNamazi, s.ozelGun.tesrik].join(s.kaza.defter.listeAyirici);

/** Tekbirin okunuşu; Arap harfli dillerde Arapçası yeter (`''`). */
export const tesrikOkunusu = (): string[] =>
  OKUMALAR.tesrik.map((s) => okunusSec(aktifDil(), metin().rehber.sayfa.secim.anlam, s.ar ?? '', s.tr)).filter(Boolean);

/**
 * "Vakit girdi" bildiriminin o güne özel gövdesi; sıradan günde `null`.
 * `onemli`: vaktin bildirimi KAPALI olsa da kurulur — yalnız iki an: arefe öğlesi (tekbir başladı) ve
 * bayramdan önceki yatsı (yarının saati). Öbür vakitler, özellikle imsak, kapatan kişiyi uyandırmaz.
 */
export function gununBildirimi(gun: string, vakit: string, konum: Konum): { govde: string; onemli: boolean } | null {
  if (!diyanetTakvimiMi()) return null;
  const { ozelGun: m, rehber } = metin();
  const cumleler: string[] = [];
  const bugun = vakit === 'imsak' ? bayramSaati(konum, gun) : null;
  const yarin = vakit === 'yatsi' ? bayramSaati(konum, gunEkle(gun, 1)) : null;
  if (bugun) cumleler.push(`${m.bayramNamazi}: ${bugun}`);
  if (yarin) cumleler.push(`${m.yarin}: ${m.bayramNamazi} ${yarin}`);
  const sira = tesrikSirasi(gun, vakit);
  if (sira) {
    const okunus = tesrikOkunusu();
    cumleler.push(`${m.tesrik}: ${okunus.length ? okunus.join(', ') : OKUMALAR.tesrik.map((s) => s.ar).join(' ')}`, m.tesrikNeZaman);
  }
  const onemli = !!yarin || sira === 2;
  if (vakit === 'yatsi' && teravihGecesiMi(gun)) cumleler.push(`${rehber.sayfa.namaz.teravih}: ${rehber.sayfa.not.teravih}`);
  return cumleler.length ? { govde: cumleler.join('\n'), onemli } : null;
}
