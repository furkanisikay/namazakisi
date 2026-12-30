/** Sıklık ve zaman etiketleri: "Günde bir", "3 saat arayla", "Dün 23:00", "İmsak 06:48". */
import { bicim, sayili } from '../../../../core/dil/aktifDil';
import type { Sozluk } from '../../../../core/dil/sozluk/tr';
import { saatMetni } from '../../../../core/anaEkran/vakitAraligi';
import { isoGun, type AyetDilimi, type AyetSikligi, type GunlukIcerik } from '../../../../core/icerik/gununAyeti';
import type { GosterilenAyet } from '../duvar/useBugununAyeti';

/** Kaydırıcının sırası: seyrekten sıka. */
export const SIKLIK_SIRASI: readonly AyetSikligi[] = ['gun', 'vakit', 12, 8, 6, 4, 3, 2, 1];

export const siklikEtiketi = (siklik: AyetSikligi, s: Sozluk): string => {
  if (siklik === 'gun') return s.gununAyeti.siklik.gunluk;
  if (siklik === 'vakit') return s.cami.sessiz.herVakitBaslik;
  if (siklik === 1) return s.gununAyeti.ekran.saatBasi;
  return bicim(s.gununAyeti.ekran.arayla, { sure: sayili(s.sure.saat, siklik) });
};

const vakitEtiketi = (sira: number, s: Sozluk): string =>
  [s.vakit.imsakVakti, s.vakit.adlar.ogle, s.vakit.adlar.ikindi, s.vakit.adlar.aksam, s.vakit.adlar.yatsi][sira];

export const icerikEtiketi = (icerik: GunlukIcerik, s: Sozluk): string => s.gununAyeti.bilgi[icerik];

export const siradakiEtiketi = (d: AyetDilimi, s: Sozluk): string => {
  const saat = saatMetni(new Date(d.baslangicMs));
  return bicim(s.gununAyeti.ekran.siradaki, { an: d.vakit === undefined ? saat : `${vakitEtiketi(d.vakit, s)} ${saat}` });
};

/** Okunan ayetin zamanı; `suanki` şimdi gösterilen ayettir. */
export function ayetZamani(x: GosterilenAyet, suanki: GosterilenAyet, siklik: AyetSikligi, s: Sozluk, simdi = new Date()): string {
  const gunluk = siklik === 'gun';
  if (x === suanki) return gunluk ? s.genel.sekmeler.bugun : s.sade.simdi;
  // Öğlen: gün metninden kurulan tarih saat dilimiyle başka güne kaymasın.
  const gunTarihi = (gun: string) => new Date(`${gun}T12:00:00`);
  // Saati yazılan ayetin günü takvim günüdür: gece 02:00'de gelen ayete sabah "Dün 02:00" denmez.
  const gun = gunluk ? x.gun : isoGun(x.baslangic);
  const bugun = gunluk ? gunTarihi(suanki.gun) : simdi;
  const dun = isoGun(new Date(bugun.getFullYear(), bugun.getMonth(), bugun.getDate() - 1));
  const t = gunTarihi(gun);
  const m = s.gununAyeti.sayfa;
  const gunAdi = gun === dun ? m.dun : bicim(m.kisaTarih, { gun: t.getDate(), ay: s.tarih.aylar[t.getMonth()] });
  if (gunluk) return gunAdi;
  const an = siklik === 'vakit' && x.vakit !== undefined ? vakitEtiketi(x.vakit, s) : saatMetni(x.baslangic);
  return gun === isoGun(simdi) ? an : `${gunAdi} ${an}`;
}
