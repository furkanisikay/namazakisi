import type { Sozluk } from '../tr';

export const kurulum: Sozluk['kurulum'] = {
  konum: {
    soru: 'Namaska vremena i smjer kible računaju se prema Vašoj lokaciji.',
    gizlilik: 'Vaša lokacija se ne šalje na naše servere i ne dijeli se s trećim stranama.',
    izinYok: 'Dozvola za lokaciju nije data.',
    izinKapali: 'Dozvola za lokaciju je isključena. Možete je uključiti u Postavkama ili odabrati grad.',
    bulunamadi: 'Vaša lokacija nije pronađena. Odaberite svoj grad.',
    izinOkunamadi: 'Dozvola za lokaciju nije se mogla očitati. Odaberite svoj grad.',
    bulunduguYer: 'Vaša lokacija',
    sehirBaslik: 'Odaberite svoj grad',
    sehirArayin: 'Potražite grad',
    turkiye: 'Turska',
    baskaUlke: 'Druga država',
    yontemNotu: 'Metodu izračuna možete kasnije promijeniti u Postavke › Namaska vremena › Metoda izračuna.',
    yontem: 'Metoda izračuna: {yontem}',
  },
  seccade: {
    serin: 'Prostrite sedžadu',
    kible: 'Kibla, kada je telefon okrenut prema jugu',
  },
  haber: {
    soru: 'Javit ćemo Vam kada vakat nastupi i prije nego što istekne.',
    verin: 'Dozvolite obavještenja',
    simdiDegil: 'Preskočite za sada',
    vermeyecegiz: 'Obavještenja isključena',
  },
  duzey: {
    dinleyin: 'Poslušajte',
  },
  dugme: {
    konumBulunuyor: 'Traži se lokacija',
    konumumuBulun: 'Pronađite moju lokaciju',
    sehrimiKendimSecerim: 'Grad ću odabrati ručno',
  },
  kayitHatasi: 'Postavke nisu sačuvane. Pokušajte ponovo.',
};
