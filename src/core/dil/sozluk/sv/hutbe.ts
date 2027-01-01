import type { Sozluk } from '../tr';

export const hutbe: Sozluk['hutbe'] = {
  baslik: 'Khutban på fredagen',
  kaynak: 'Khutbans egna meningar. Källa: Diyanet',
  hazir: 'Klar offline',
  gelmedi: 'Veckans har inte kommit än',
  yerini: 'Se i texten',
  tamami: 'Hela texten, {sure}',
  inmedi: 'Nedladdningen misslyckades. Kontrollera internetanslutningen.',
  soru: 'Veckans fråga',
  hatirlat: 'Påminn mig i veckan',
  hatirlatilacak: 'Påminnelse på onsdag',
  oncekiler: 'Tidigare veckor',
  gonderin: 'Skicka till familjen',
  kaynagiAcin: 'Öppna på Diyanets webbplats',
  ilk: {
    baslik: 'Den första khutban kräver internet en gång',
    aciklama: 'En liten text laddas ner. Sedan kan du läsa offline.',
  },
  okunuyor: {
    baslik: 'Khutban kan pågå just nu',
    aciklama: 'Nu är det dags att lyssna. Texten finns här efteråt.',
    yineDe: 'Läs ändå',
  },
  ayar: {
    ozet: 'Ämnet syns i påminnelsen',
    dil: 'Khutbans språk',
    telefon: 'Lägg undan telefonen under khutban',
    telefonOzeti: 'Bara i moskén, om telefonen är kvar i handen',
    soruOzeti: 'Bara de veckor som har en fråga',
  },
  bildirim: {
    konu: 'I dagens khutba: {konu}',
    telefonBaslik: 'Lägg undan telefonen, lyssna på khutban',
    telefonGovde: 'Man ska lyssna på khutban som om man vore i bön.',
  },
};
