import type { Sozluk } from '../tr';

export const kurulum: Sozluk['kurulum'] = {
  konum: {
    soru: 'Vremena namaza i smjer kible izračunavaju se prema vašoj lokaciji.',
    gizlilik: 'Vaša se lokacija nikad ne šalje na naše poslužitelje i ne dijeli se s trećim stranama.',
    izinYok: 'Dopuštenje za lokaciju nije dano.',
    izinKapali: 'Dopuštenje za lokaciju je isključeno. Možete ga uključiti u Postavkama ili odabrati grad.',
    bulunamadi: 'Nismo uspjeli pronaći vašu lokaciju. Odaberite svoj grad.',
    izinOkunamadi: 'Nismo uspjeli očitati dopuštenje za lokaciju. Odaberite svoj grad.',
    bulunduguYer: 'Vaša lokacija',
    sehirBaslik: 'Odaberite svoj grad',
    sehirArayin: 'Potražite grad',
    turkiye: 'Turska',
    baskaUlke: 'Druga zemlja',
    yontemNotu: 'Metodu izračuna kasnije možete promijeniti u Postavke › Vremena namaza › Metoda izračuna.',
    yontem: 'Metoda izračuna: {yontem}',
  },
  seccade: {
    serin: 'Prostrite sedžadu',
    kible: 'Kibla, kada je telefon okrenut prema jugu',
  },
  haber: {
    soru: 'Javit ćemo vam kad nastupi vrijeme namaza i prije nego što istekne.',
    verin: 'Dopustite obavijesti',
    simdiDegil: 'Preskočite zasad',
    vermeyecegiz: 'Obavijesti isključene',
  },
  duzey: {
    dinleyin: 'Poslušajte',
  },
  dugme: {
    konumBulunuyor: 'Traženje lokacije',
    konumumuBulun: 'Pronađi moju lokaciju',
    sehrimiKendimSecerim: 'Odabrat ću grad ručno',
  },
  kayitHatasi: 'Postavke nije bilo moguće spremiti. Pokušajte ponovno.',
};
