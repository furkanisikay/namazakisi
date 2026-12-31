import type { Sozluk } from '../tr';

export const kurulum: Sozluk['kurulum'] = {
  konum: {
    soru: 'Las horas de rezo y la dirección de la alquibla se calculan según su ubicación.',
    gizlilik: 'Su ubicación no se envía a nuestros servidores ni se comparte con terceros.',
    izinYok: 'No se concedió el permiso de ubicación.',
    izinKapali: 'El permiso de ubicación está desactivado. Puede activarlo en los ajustes o elegir una ciudad.',
    bulunamadi: 'No se encontró su ubicación. Elija su ciudad.',
    izinOkunamadi: 'No se pudo leer el permiso de ubicación. Elija su ciudad.',
    bulunduguYer: 'Su ubicación',
    sehirBaslik: 'Elija su ciudad',
    sehirArayin: 'Buscar una ciudad',
    turkiye: 'Turquía',
    baskaUlke: 'Otro país',
    yontemNotu: 'Puede cambiar el método de cálculo más tarde en Ajustes › Horas de rezo › Método de cálculo.',
    yontem: 'Método de cálculo: {yontem}',
  },
  seccade: {
    serin: 'Extienda su alfombra de oración',
    kible: 'Qibla, con el teléfono orientado al sur',
  },
  haber: {
    soru: 'Le avisamos al comenzar cada hora de rezo y antes de que termine.',
    verin: 'Permitir notificaciones',
    simdiDegil: 'Omitir por ahora',
    vermeyecegiz: 'Notificaciones desactivadas',
  },
  duzey: {
    dinleyin: 'Escuchar',
  },
  dugme: {
    konumBulunuyor: 'Buscando la ubicación',
    konumumuBulun: 'Buscar mi ubicación',
    sehrimiKendimSecerim: 'Prefiero elegir mi ciudad',
  },
  kayitHatasi: 'No se pudieron guardar los ajustes. Vuelva a intentarlo.',
};
