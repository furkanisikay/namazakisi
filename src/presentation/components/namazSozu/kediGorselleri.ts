import type { ImageSourcePropType } from 'react-native';
import { NamazAdi } from '../../../core/constants/UygulamaSabitleri';

/** otur: kedi kapıda çağırır. oda: namaz kılındı, kedi yok. uyku: dün eksik kaldı. */
export type KediSahnesi = 'otur' | 'oda' | 'uyku';

const OTUR: Partial<Record<string, ImageSourcePropType>> = {
  [NamazAdi.Sabah]: require('../../../../assets/kedi/otur-sabah.webp'),
  [NamazAdi.Ogle]: require('../../../../assets/kedi/otur-ogle.webp'),
  [NamazAdi.Ikindi]: require('../../../../assets/kedi/otur-ikindi.webp'),
  [NamazAdi.Aksam]: require('../../../../assets/kedi/otur-aksam.webp'),
  [NamazAdi.Yatsi]: require('../../../../assets/kedi/otur-yatsi.webp'),
};
const ODA = { gunduz: require('../../../../assets/kedi/oda-gunduz.webp'), gece: require('../../../../assets/kedi/oda-gece.webp') };
const UYKU = { gunduz: require('../../../../assets/kedi/uyku-gunduz.webp'), gece: require('../../../../assets/kedi/uyku-gece.webp') };

/** Işık vaktin ışığıdır: öğlen gece resmi çıkmaz. */
export function kediGorseli(sahne: KediSahnesi, vakit: string): ImageSourcePropType {
  const zaman = vakit === NamazAdi.Ogle || vakit === NamazAdi.Ikindi ? 'gunduz' : 'gece';
  if (sahne === 'oda') return ODA[zaman];
  if (sahne === 'uyku') return UYKU[zaman];
  return OTUR[vakit] ?? OTUR[NamazAdi.Ogle]!;
}

/** Fotoğrafın üstündeki yazı renkleri; zemin temadan bağımsız koyudur. */
export const SAHNE_RENKLERI = { zemin: '#0b1020', metin: '#ffffff', ikincil: '#ffffffd9', altin: '#f4cd84', cip: '#0b1020b3' } as const;
