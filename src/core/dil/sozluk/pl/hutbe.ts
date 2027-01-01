import type { Sozluk } from '../tr';

export const hutbe: Sozluk['hutbe'] = {
  baslik: 'Chutba piątkowa',
  kaynak: 'Zdania z samej chutby. Źródło: Diyanet',
  hazir: 'Gotowe offline',
  gelmedi: 'Tej z tego tygodnia jeszcze nie ma',
  yerini: 'Zobacz w tekście',
  tamami: 'Cały tekst, {sure}',
  inmedi: 'Nie udało się pobrać. Sprawdź połączenie z internetem.',
  soru: 'Pytanie tygodnia',
  hatirlat: 'Przypomnij w tygodniu',
  hatirlatilacak: 'Przypomnienie w środę',
  oncekiler: 'Poprzednie tygodnie',
  gonderin: 'Wyślij bliskim',
  kaynagiAcin: 'Otwórz na stronie Diyanet',
  ilk: {
    baslik: 'Pierwsza chutba wymaga raz internetu',
    aciklama: 'Pobierze się krótki tekst. Potem można czytać offline.',
  },
  okunuyor: {
    baslik: 'Chutba może właśnie trwać',
    aciklama: 'Teraz czas słuchać. Tekst będzie tu po modlitwie.',
    yineDe: 'Czytaj mimo to',
  },
  ayar: {
    ozet: 'Temat widać w przypomnieniu',
    dil: 'Język chutby',
    telefon: 'Odkładanie telefonu podczas chutby',
    telefonOzeti: 'Tylko w meczecie, gdy telefon zostaje w ręku',
    soruOzeti: 'Tylko w tygodnie z pytaniem',
  },
  bildirim: {
    konu: 'Dziś w chutbie: {konu}',
    telefonBaslik: 'Odłóż telefon, słuchaj chutby',
    telefonGovde: 'Chutby należy słuchać tak, jakby się było w modlitwie.',
  },
};
