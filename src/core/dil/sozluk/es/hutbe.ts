import type { Sozluk } from '../tr';

export const hutbe: Sozluk['hutbe'] = {
  baslik: 'Sermón de Yumu’a',
  kaynak: 'Frases del propio sermón. Fuente: Diyanet',
  hazir: 'Listo sin conexión',
  gelmedi: 'El de esta semana aún no ha llegado',
  yerini: 'Ver en el texto',
  tamami: 'Texto completo, {sure}',
  inmedi: 'No se pudo descargar. Compruebe su conexión a Internet.',
  soru: 'La pregunta de la semana',
  hatirlat: 'Recordármela entre semana',
  hatirlatilacak: 'Recordatorio el miércoles',
  oncekiler: 'Semanas anteriores',
  gonderin: 'Enviar a la familia',
  kaynagiAcin: 'Abrir en la web de Diyanet',
  ilk: {
    baslik: 'El primer sermón necesita Internet una vez',
    aciklama: 'Se descargará un texto pequeño. Después podrá leerlo sin conexión.',
  },
  okunuyor: {
    baslik: 'Puede que el sermón esté en curso',
    aciklama: 'Ahora es momento de escuchar. El texto estará aquí después.',
    yineDe: 'Leer de todos modos',
  },
  ayar: {
    ozet: 'Su tema aparece en el recordatorio',
    dil: 'Idioma del sermón',
    telefon: 'Dejar el teléfono durante el sermón',
    telefonOzeti: 'Solo en la mezquita, si el teléfono sigue en su mano',
    soruOzeti: 'Solo en las semanas con pregunta',
  },
  bildirim: {
    konu: 'En el sermón de hoy: {konu}',
    telefonBaslik: 'Deja el teléfono y escucha el sermón',
    telefonGovde: 'El sermón debe escucharse como si se estuviera en oración.',
  },
};
