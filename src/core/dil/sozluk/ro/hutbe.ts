import type { Sozluk } from '../tr';

export const hutbe: Sozluk['hutbe'] = {
  baslik: 'Predica de vineri',
  kaynak: 'Propozițiile predicii înseși. Sursa: Diyanet',
  hazir: 'Gata offline',
  gelmedi: 'Cea din această săptămână nu a sosit încă',
  yerini: 'Vedeți în text',
  tamami: 'Textul complet, {sure}',
  inmedi: 'Descărcarea nu a reușit. Verificați conexiunea la internet.',
  soru: 'Întrebarea săptămânii',
  hatirlat: 'Amintiți-mi în timpul săptămânii',
  hatirlatilacak: 'Memento miercuri',
  oncekiler: 'Săptămânile trecute',
  gonderin: 'Trimiteți celor de acasă',
  kaynagiAcin: 'Deschideți pe site-ul Diyanet',
  ilk: {
    baslik: 'Prima predică are nevoie o dată de internet',
    aciklama: 'Se va descărca un text mic. Apoi puteți citi offline.',
  },
  okunuyor: {
    baslik: 'Predica poate fi în desfășurare',
    aciklama: 'Acum e timpul să ascultați. Textul va fi aici după aceea.',
    yineDe: 'Citiți oricum',
  },
  ayar: {
    ozet: 'Tema apare în memento',
    dil: 'Limba predicii',
    telefon: 'Lăsarea telefonului în timpul predicii',
    telefonOzeti: 'Doar la moschee, dacă telefonul vă rămâne în mână',
    soruOzeti: 'Doar în săptămânile cu întrebare',
  },
  bildirim: {
    konu: 'Azi în predică: {konu}',
    telefonBaslik: 'Lasă telefonul, ascultă predica',
    telefonGovde: 'Predica trebuie ascultată ca și cum ai fi în rugăciune.',
  },
};
