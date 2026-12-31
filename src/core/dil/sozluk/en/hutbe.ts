import type { Sozluk } from '../tr';

export const hutbe: Sozluk['hutbe'] = {
  baslik: 'Jumu\'ah sermon',
  kaynak: 'The sermon’s own sentences. Source: Diyanet',
  hazir: 'Ready offline',
  gelmedi: 'This week’s hasn’t arrived yet',
  yerini: 'See in text',
  tamami: 'Full text, {sure}',
  inmedi: 'Could not download. Check your internet connection.',
  soru: 'This week’s question',
  hatirlat: 'Remind me midweek',
  hatirlatilacak: 'Reminder on Wednesday',
  oncekiler: 'Previous weeks',
  gonderin: 'Send to family at home',
  kaynagiAcin: 'Open on the Diyanet website',
  ilk: {
    baslik: 'The first sermon needs the internet once',
    aciklama: 'A small text will be downloaded. After that you can read it offline.',
  },
  okunuyor: {
    baslik: 'The sermon may be in progress',
    aciklama: 'Now is the time to listen. The text will be here afterwards.',
    yineDe: 'Read anyway',
  },
  ayar: {
    ozet: 'Its topic appears in the reminder',
    dil: 'Sermon language',
    telefon: 'Put the phone down during the sermon',
    telefonOzeti: 'Only at the mosque, if the phone stays in your hand',
    soruOzeti: 'Only in weeks with a question',
  },
  bildirim: {
    konu: 'In today’s sermon: {konu}',
    telefonBaslik: 'Put the phone down, listen to the sermon',
    telefonGovde: 'Listen to the sermon as if you were in prayer.',
  },
};
