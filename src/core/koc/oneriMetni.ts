/** Öneri bildiriminin başlığı ve gövdesi, etkin dilde. */
import { bicim, metin } from '../dil/aktifDil';
import { NAFILE_ADLARI } from '../nafile/nafileTipleri';
import type { VakitAdi } from '../types';
import type { KocOneriId } from './oneriHafizasi';

export function kocMetni(id: KocOneriId, vakit?: VakitAdi): { baslik: string; govde: string } {
  const m = metin();
  const o = m.koc[id === 'kutu' ? 'kildimDugmesi' : id];
  return { baslik: bicim(o.bildirimBaslik, { vakit: vakit ? m.vakit.adlar[vakit] : '', ad: NAFILE_ADLARI.kusluk }), govde: o.bildirimGovde };
}
