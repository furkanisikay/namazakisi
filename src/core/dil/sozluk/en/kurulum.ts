import type { Sozluk } from '../tr';

export const kurulum: Sozluk['kurulum'] = {
  konum: {
    soru: 'Which way is your qibla, and when are your prayer times?',
    gizlilik: 'Your location is never sent to our servers or shared with third parties.',
    izinYok: 'Location permission was not granted.',
    izinKapali: 'Location permission is off. You can turn it on in Settings or choose a city.',
    bulunamadi: 'We couldn’t find your location. Choose your city.',
    izinOkunamadi: 'We couldn’t read the location permission. Choose your city.',
    bulunduguYer: 'Your location',
    sehirBaslik: 'Choose your city',
    sehirArayin: 'Search for a city',
    turkiye: 'Türkiye',
    baskaUlke: 'Another country',
    yontemNotu: 'You can change the calculation method later in Settings › Prayer times › Calculation method.',
    yontem: 'Calculation method: {yontem}',
  },
  seccade: {
    serin: 'Unroll your prayer rug',
    kible: 'Qibla, with your phone facing south',
  },
  haber: {
    soru: 'Shall we let you know when a prayer time starts and before it ends?',
    verin: 'Let me know',
    simdiDegil: 'Not now',
    vermeyecegiz: 'We won’t send you notifications.',
  },
  duzey: {
    dinleyin: 'Listen',
  },
  dugme: {
    konumBulunuyor: 'Finding location',
    konumumuBulun: 'Find my location',
    sehrimiKendimSecerim: 'I’ll choose my city',
  },
  kayitHatasi: 'Settings could not be saved. Try again.',
};
