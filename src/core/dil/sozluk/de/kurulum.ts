import type { Sozluk } from '../tr';

export const kurulum: Sozluk['kurulum'] = {
  konum: {
    soru: 'Gebetszeiten und Qibla-Richtung werden anhand Ihres Standorts berechnet.',
    gizlilik: 'Ihr Standort wird nicht an unsere Server gesendet und nicht mit Dritten geteilt.',
    izinYok: 'Die Standortberechtigung wurde nicht erteilt.',
    izinKapali: 'Die Standortberechtigung ist aus. Sie können sie in den Einstellungen einschalten oder eine Stadt wählen.',
    bulunamadi: 'Ihr Standort wurde nicht gefunden. Wählen Sie Ihre Stadt.',
    izinOkunamadi: 'Die Standortberechtigung konnte nicht gelesen werden. Wählen Sie Ihre Stadt.',
    bulunduguYer: 'Ihr Standort',
    sehirBaslik: 'Wählen Sie Ihre Stadt',
    sehirArayin: 'Stadt suchen',
    turkiye: 'Türkei',
    baskaUlke: 'Ein anderes Land',
    yontemNotu: 'Die Berechnungsmethode können Sie später unter Einstellungen › Gebetszeiten › Berechnungsmethode ändern.',
    yontem: 'Berechnungsmethode: {yontem}',
  },
  seccade: {
    serin: 'Rollen Sie Ihren Gebetsteppich aus',
    kible: 'Qibla, wenn Ihr Telefon nach Süden zeigt',
  },
  haber: {
    soru: 'Wir melden uns, wenn eine Gebetszeit beginnt und bevor sie endet.',
    verin: 'Benachrichtigungen erlauben',
    simdiDegil: 'Vorerst überspringen',
    vermeyecegiz: 'Benachrichtigungen aus',
  },
  duzey: {
    dinleyin: 'Anhören',
  },
  dugme: {
    konumBulunuyor: 'Standort wird ermittelt',
    konumumuBulun: 'Meinen Standort finden',
    sehrimiKendimSecerim: 'Ich wähle meine Stadt selbst',
  },
  kayitHatasi: 'Die Einstellungen konnten nicht gespeichert werden. Versuchen Sie es erneut.',
};
