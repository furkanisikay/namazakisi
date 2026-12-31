import type { Sozluk } from '../tr';

export const hutbe: Sozluk['hutbe'] = {
  baslik: 'Sermone del venerdì',
  kaynak: 'Le frasi del sermone stesso. Fonte: Diyanet',
  hazir: 'Pronto offline',
  gelmedi: 'Quello di questa settimana non è ancora arrivato',
  yerini: 'Vedere nel testo',
  tamami: 'Testo completo, {sure}',
  inmedi: 'Download non riuscito. Controllare la connessione a Internet.',
  soru: 'La domanda della settimana',
  hatirlat: 'Ricordare in settimana',
  hatirlatilacak: 'Promemoria mercoledì',
  oncekiler: 'Settimane precedenti',
  gonderin: 'Inviare alla famiglia',
  kaynagiAcin: 'Aprire sul sito di Diyanet',
  ilk: {
    baslik: 'Il primo sermone richiede Internet una volta',
    aciklama: 'Verrà scaricato un piccolo testo. Poi si potrà leggere offline.',
  },
  okunuyor: {
    baslik: 'Il sermone potrebbe essere in corso',
    aciklama: 'È il momento di ascoltare. Il testo sarà qui dopo.',
    yineDe: 'Leggere comunque',
  },
  ayar: {
    ozet: 'Il tema appare nel promemoria',
    dil: 'Lingua del sermone',
    telefon: 'Mettere via il telefono durante il sermone',
    telefonOzeti: 'Solo in moschea, se il telefono resta in mano',
    soruOzeti: 'Solo nelle settimane con una domanda',
  },
  bildirim: {
    konu: 'Nel sermone di oggi: {konu}',
    telefonBaslik: 'Metti via il telefono, ascolta il sermone',
    telefonGovde: 'Il sermone va ascoltato come se si fosse in preghiera.',
  },
};
