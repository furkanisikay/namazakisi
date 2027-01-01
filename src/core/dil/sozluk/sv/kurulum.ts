import type { Sozluk } from '../tr';

export const kurulum: Sozluk['kurulum'] = {
  konum: {
    soru: 'Bönetiderna och böneriktningen (Qibla) beräknas utifrån din plats.',
    gizlilik: 'Din plats skickas aldrig till våra servrar och delas inte med tredje part.',
    izinYok: 'Platsbehörighet beviljades inte.',
    izinKapali: 'Platsbehörigheten är avstängd. Du kan slå på den i Inställningar eller välja en stad.',
    bulunamadi: 'Vi kunde inte hitta din plats. Välj din stad.',
    izinOkunamadi: 'Vi kunde inte läsa platsbehörigheten. Välj din stad.',
    bulunduguYer: 'Din plats',
    sehirBaslik: 'Välj din stad',
    sehirArayin: 'Sök efter en stad',
    turkiye: 'Turkiet',
    baskaUlke: 'Ett annat land',
    yontemNotu: 'Du kan ändra beräkningsmetoden senare i Inställningar › Bönetider › Beräkningsmetod.',
    yontem: 'Beräkningsmetod: {yontem}',
  },
  seccade: {
    serin: 'Rulla ut din bönematta',
    kible: 'Qibla, när telefonen pekar mot söder',
  },
  haber: {
    soru: 'Vi meddelar dig när en bönetid börjar och innan den slutar.',
    verin: 'Tillåt aviseringar',
    simdiDegil: 'Hoppa över tills vidare',
    vermeyecegiz: 'Aviseringar av',
  },
  duzey: {
    dinleyin: 'Lyssna',
  },
  dugme: {
    konumBulunuyor: 'Hittar plats',
    konumumuBulun: 'Hitta min plats',
    sehrimiKendimSecerim: 'Jag väljer min stad',
  },
  kayitHatasi: 'Inställningarna kunde inte sparas. Försök igen.',
};
