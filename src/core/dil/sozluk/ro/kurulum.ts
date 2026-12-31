import type { Sozluk } from '../tr';

export const kurulum: Sozluk['kurulum'] = {
  konum: {
    soru: 'Orele de rugăciune și direcția Qiblei se calculează după locație.',
    gizlilik: 'Locația nu este trimisă niciodată pe serverele noastre și nu este partajată cu terți.',
    izinYok: 'Permisiunea de locație nu a fost acordată.',
    izinKapali: 'Permisiunea de locație este dezactivată. O puteți activa din Setări sau puteți alege un oraș.',
    bulunamadi: 'Nu am putut găsi locația. Alegeți orașul.',
    izinOkunamadi: 'Nu am putut citi permisiunea de locație. Alegeți orașul.',
    bulunduguYer: 'Locația actuală',
    sehirBaslik: 'Alegeți orașul',
    sehirArayin: 'Căutați un oraș',
    turkiye: 'Turcia',
    baskaUlke: 'Altă țară',
    yontemNotu: 'Puteți schimba ulterior metoda de calcul în Setări › Orele de rugăciune › Metodă de calcul.',
    yontem: 'Metodă de calcul: {yontem}',
  },
  seccade: {
    serin: 'Întindeți covorașul de rugăciune',
    kible: 'Qibla, cu telefonul îndreptat spre sud',
  },
  haber: {
    soru: 'Vă anunțăm când începe timpul unei rugăciuni și înainte să se încheie.',
    verin: 'Permiteți notificările',
    simdiDegil: 'Omiteți deocamdată',
    vermeyecegiz: 'Notificări dezactivate',
  },
  duzey: {
    dinleyin: 'Ascultați',
  },
  dugme: {
    konumBulunuyor: 'Se caută locația',
    konumumuBulun: 'Găsiți-mi locația',
    sehrimiKendimSecerim: 'Aleg orașul',
  },
  kayitHatasi: 'Setările nu au putut fi salvate. Încercați din nou.',
};
