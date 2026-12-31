import type { Sozluk } from '../tr';

export const hutbe: Sozluk['hutbe'] = {
  baslik: 'Khutba van Djoemoe\'a',
  kaynak: 'Zinnen uit de khutba zelf. Bron: Diyanet',
  hazir: 'Offline klaar',
  gelmedi: 'Die van deze week is er nog niet',
  yerini: 'In de tekst bekijken',
  tamami: 'Hele tekst, {sure}',
  inmedi: 'Downloaden mislukt. Controleer uw internetverbinding.',
  soru: 'De vraag van deze week',
  hatirlat: 'Doordeweeks herinneren',
  hatirlatilacak: 'Herinnering op woensdag',
  oncekiler: 'Vorige weken',
  gonderin: 'Naar het gezin sturen',
  kaynagiAcin: 'Openen op de site van Diyanet',
  ilk: {
    baslik: 'Voor de eerste khutba is één keer internet nodig',
    aciklama: 'Er wordt een kleine tekst gedownload. Daarna kunt u offline lezen.',
  },
  okunuyor: {
    baslik: 'De khutba is mogelijk bezig',
    aciklama: 'Nu is het tijd om te luisteren. De tekst staat hierna hier.',
    yineDe: 'Toch lezen',
  },
  ayar: {
    ozet: 'Het onderwerp staat in de herinnering',
    dil: 'Taal van de khutba',
    telefon: 'Telefoon wegleggen tijdens de khutba',
    telefonOzeti: 'Alleen in de moskee, als de telefoon in uw hand blijft',
    soruOzeti: 'Alleen in weken met een vraag',
  },
  bildirim: {
    konu: 'Vandaag in de khutba: {konu}',
    telefonBaslik: 'Leg de telefoon weg, luister naar de khutba',
    telefonGovde: 'Naar de khutba luister je alsof je in gebed bent.',
  },
};
