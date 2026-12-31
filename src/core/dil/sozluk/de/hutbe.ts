import type { Sozluk } from '../tr';

export const hutbe: Sozluk['hutbe'] = {
  baslik: 'Freitagspredigt',
  kaynak: 'Sätze aus der Predigt selbst. Quelle: Diyanet',
  hazir: 'Offline bereit',
  gelmedi: 'Die dieser Woche ist noch nicht da',
  yerini: 'Stelle ansehen',
  tamami: 'Ganzer Text, {sure}',
  inmedi: 'Download fehlgeschlagen. Prüfen Sie Ihre Internetverbindung.',
  soru: 'Frage dieser Woche',
  hatirlat: 'Unter der Woche erinnern',
  hatirlatilacak: 'Erinnerung am Mittwoch',
  oncekiler: 'Vorherige Wochen',
  gonderin: 'An die Familie senden',
  kaynagiAcin: 'Auf der Diyanet-Seite öffnen',
  ilk: {
    baslik: 'Für die erste Predigt ist einmal Internet nötig',
    aciklama: 'Ein kleiner Text wird geladen. Danach können Sie offline lesen.',
  },
  okunuyor: {
    baslik: 'Die Predigt läuft vielleicht gerade',
    aciklama: 'Jetzt ist Zeit zum Zuhören. Der Text ist danach hier.',
    yineDe: 'Trotzdem lesen',
  },
  ayar: {
    ozet: 'Das Thema steht in der Erinnerung',
    dil: 'Sprache der Predigt',
    telefon: 'Handy weglegen während der Predigt',
    telefonOzeti: 'Nur in der Moschee, wenn das Handy in der Hand bleibt',
    soruOzeti: 'Nur in Wochen mit einer Frage',
  },
  bildirim: {
    konu: 'Heute in der Predigt: {konu}',
    telefonBaslik: 'Leg das Handy weg, hör der Predigt zu',
    telefonGovde: 'Der Predigt sollte man zuhören, als wäre man im Gebet.',
  },
};
