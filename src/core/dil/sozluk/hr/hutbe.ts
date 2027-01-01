import type { Sozluk } from '../tr';

export const hutbe: Sozluk['hutbe'] = {
  baslik: 'Džumanska hutba',
  kaynak: 'Rečenice iz same hutbe. Izvor: Diyanet',
  hazir: 'Spremno bez interneta',
  gelmedi: 'Ovotjedna još nije stigla',
  yerini: 'Pogledajte u tekstu',
  tamami: 'Cijeli tekst, {sure}',
  inmedi: 'Preuzimanje nije uspjelo. Provjerite internetsku vezu.',
  soru: 'Pitanje tjedna',
  hatirlat: 'Podsjetite me tijekom tjedna',
  hatirlatilacak: 'Podsjetnik u srijedu',
  oncekiler: 'Prethodni tjedni',
  gonderin: 'Pošaljite ukućanima',
  kaynagiAcin: 'Otvorite na stranici Diyaneta',
  ilk: {
    baslik: 'Za prvu hutbu jednom je potreban internet',
    aciklama: 'Preuzet će se mali tekst. Poslije možete čitati bez interneta.',
  },
  okunuyor: {
    baslik: 'Hutba je možda u tijeku',
    aciklama: 'Sada je vrijeme za slušanje. Tekst će poslije biti ovdje.',
    yineDe: 'Ipak čitajte',
  },
  ayar: {
    ozet: 'Tema se vidi u podsjetniku',
    dil: 'Jezik hutbe',
    telefon: 'Odlaganje telefona tijekom hutbe',
    telefonOzeti: 'Samo u džamiji, ako vam telefon ostane u ruci',
    soruOzeti: 'Samo u tjednima s pitanjem',
  },
  bildirim: {
    konu: 'Danas u hutbi: {konu}',
    telefonBaslik: 'Odloži telefon, slušaj hutbu',
    telefonGovde: 'Hutbu treba slušati kao da si u namazu.',
  },
};
