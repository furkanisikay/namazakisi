/** Koçun bildirim metinleri, etkin dilde. */
import { bicim, metin } from '../dil/aktifDil';
import { dakikaKisa } from '../dil/sure';
import type { MuhafizVakitZamani } from '../muhafiz/muhafizTeslimPlani';
import { NAFILE_ADLARI } from '../nafile/nafileTipleri';
import type { VakitAdi } from '../types';
import type { KocOneriId } from './oneriHafizasi';
import type { KocOneriEki } from './oneriler';

export const saatYaz = (t: Date): string => `${String(t.getHours()).padStart(2, '0')}:${String(t.getMinutes()).padStart(2, '0')}`;

/** `gunKisaliyor`: vaktin çıkışının gün adı ve saati. */
export const cikisParcalari = ({ cikis }: KocOneriEki = {}): { gun: string; saat: string } => {
  const t = new Date(cikis ?? 0);
  return { gun: metin().tarih.gunler[t.getDay()], saat: saatYaz(t) };
};

export function kocMetni(id: KocOneriId, vakit?: VakitAdi, ek?: KocOneriEki): { baslik: string; govde: string } {
  const m = metin();
  const o = m.koc[id === 'kutu' ? 'kildimDugmesi' : id];
  return {
    baslik: bicim(o.bildirimBaslik, { vakit: vakit ? m.vakit.adlar[vakit] : '', ad: NAFILE_ADLARI.kusluk }),
    govde: [
      bicim(o.bildirimGovde, cikisParcalari(ek)),
      ...(ek?.alisilan ? [bicim(m.koc.yoklama.alisilan, { saat: saatYaz(new Date(ek.alisilan)) })] : []),
    ].join(' '),
  };
}

/** Yoklama bildirimi. Yatsıda sayım yazılmaz: gece yarısından sonrası da vakittir, kalan süre rahatlık verir. */
export function yoklamaMetni(v: Pick<MuhafizVakitZamani, 'vakit' | 'cikis' | 'geceCapasi'>, an: Date, alisilan: Date): { baslik: string; govde: string } {
  const m = metin();
  const genelde = bicim(m.koc.yoklama.alisilan, { saat: saatYaz(alisilan) });
  const kalan = bicim(m.koc.yoklama.kalan, { sure: dakikaKisa(Math.round((v.cikis.getTime() - an.getTime()) / 60_000)) });
  return {
    baslik: bicim(m.koc.yoklama.bildirimBaslik, { vakit: m.vakit.adlar[v.vakit] }),
    govde: v.vakit === 'yatsi' || v.geceCapasi ? genelde : `${kalan} ${genelde}`,
  };
}
