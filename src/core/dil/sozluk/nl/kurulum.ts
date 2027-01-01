import type { Sozluk } from '../tr';

export const kurulum: Sozluk['kurulum'] = {
  konum: {
    soru: 'Gebedstijden en de richting van de qibla worden berekend op basis van uw locatie.',
    gizlilik: 'Uw locatie wordt niet naar onze servers gestuurd en niet met derden gedeeld.',
    izinYok: 'Locatietoestemming is niet gegeven.',
    izinKapali: 'Locatietoestemming staat uit. U kunt die aanzetten in Instellingen of een stad kiezen.',
    bulunamadi: 'Uw locatie is niet gevonden. Kies uw stad.',
    izinOkunamadi: 'De locatietoestemming kon niet worden gelezen. Kies uw stad.',
    bulunduguYer: 'Uw locatie',
    sehirBaslik: 'Kies uw stad',
    sehirArayin: 'Zoek een stad',
    turkiye: 'Turkije',
    baskaUlke: 'Een ander land',
    yontemNotu: 'U kunt de berekeningsmethode later wijzigen bij Instellingen › Gebedstijden › Berekeningsmethode.',
    yontem: 'Berekeningsmethode: {yontem}',
  },
  seccade: {
    serin: 'Rol uw gebedskleed uit',
    kible: 'Qibla, met uw telefoon naar het zuiden gericht',
  },
  haber: {
    soru: 'We laten het u weten wanneer een gebedstijd begint en voordat die afloopt.',
    verin: 'Meldingen toestaan',
    simdiDegil: 'Nu overslaan',
    vermeyecegiz: 'Meldingen uit',
  },
  duzey: {
    dinleyin: 'Luisteren',
  },
  dugme: {
    konumBulunuyor: 'Locatie wordt bepaald',
    konumumuBulun: 'Mijn locatie bepalen',
    sehrimiKendimSecerim: 'Ik kies zelf mijn stad',
  },
  kayitHatasi: 'De instellingen konden niet worden opgeslagen. Probeer het opnieuw.',
};
