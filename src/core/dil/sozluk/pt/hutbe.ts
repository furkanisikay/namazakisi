import type { Sozluk } from '../tr';

export const hutbe: Sozluk['hutbe'] = {
  baslik: 'Sermão de Jumu’ah',
  kaynak: 'Frases do próprio sermão. Fonte: Diyanet',
  hazir: 'Pronto sem Internet',
  gelmedi: 'O desta semana ainda não chegou',
  yerini: 'Ver no texto',
  tamami: 'Texto completo, {sure}',
  inmedi: 'Não foi possível transferir. Verifique a ligação à Internet.',
  soru: 'A pergunta da semana',
  hatirlat: 'Lembrar durante a semana',
  hatirlatilacak: 'Lembrete na quarta-feira',
  oncekiler: 'Semanas anteriores',
  gonderin: 'Enviar à família',
  kaynagiAcin: 'Abrir no site da Diyanet',
  ilk: {
    baslik: 'O primeiro sermão precisa de Internet uma vez',
    aciklama: 'Será transferido um pequeno texto. Depois poderá ler sem Internet.',
  },
  okunuyor: {
    baslik: 'O sermão pode estar a decorrer',
    aciklama: 'Agora é hora de ouvir. O texto estará aqui depois.',
    yineDe: 'Ler mesmo assim',
  },
  ayar: {
    ozet: 'O tema aparece no lembrete',
    dil: 'Idioma do sermão',
    telefon: 'Largar o telemóvel durante o sermão',
    telefonOzeti: 'Só na mesquita, se o telemóvel ficar na mão',
    soruOzeti: 'Só nas semanas com pergunta',
  },
  bildirim: {
    konu: 'No sermão de hoje: {konu}',
    telefonBaslik: 'Larga o telemóvel, ouve o sermão',
    telefonGovde: 'O sermão deve ser ouvido como se estivesse em oração.',
  },
};
