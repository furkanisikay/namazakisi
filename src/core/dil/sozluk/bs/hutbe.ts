import type { Sozluk } from '../tr';

export const hutbe: Sozluk['hutbe'] = {
  baslik: 'Džuma-hutba',
  kaynak: 'Rečenice iz same hutbe. Izvor: Diyanet',
  hazir: 'Spremno bez interneta',
  gelmedi: 'Ovosedmična još nije stigla',
  yerini: 'Pogledajte u tekstu',
  tamami: 'Cijeli tekst, {sure}',
  inmedi: 'Preuzimanje nije uspjelo. Provjerite internet vezu.',
  soru: 'Pitanje sedmice',
  hatirlat: 'Podsjetite me u toku sedmice',
  hatirlatilacak: 'Podsjetnik u srijedu',
  oncekiler: 'Prethodne sedmice',
  gonderin: 'Pošaljite ukućanima',
  kaynagiAcin: 'Otvorite na stranici Diyaneta',
  ilk: {
    baslik: 'Za prvu hutbu jednom je potreban internet',
    aciklama: 'Preuzet će se mali tekst. Poslije možete čitati bez interneta.',
  },
  okunuyor: {
    baslik: 'Hutba je možda u toku',
    aciklama: 'Sada je vrijeme za slušanje. Tekst će biti ovdje poslije.',
    yineDe: 'Ipak čitajte',
  },
  ayar: {
    ozet: 'Tema se vidi u podsjetniku',
    dil: 'Jezik hutbe',
    telefon: 'Ostavljanje telefona tokom hutbe',
    telefonOzeti: 'Samo u džamiji, ako vam telefon ostane u ruci',
    soruOzeti: 'Samo u sedmicama s pitanjem',
  },
  bildirim: {
    konu: 'Danas u hutbi: {konu}',
    telefonBaslik: 'Ostavi telefon, slušaj hutbu',
    telefonGovde: 'Hutbu treba slušati kao da si u namazu.',
  },
};
