import type { Sozluk } from '../tr';

export const kurulum: Sozluk['kurulum'] = {
  konum: {
    soru: 'Gli orari di preghiera e la direzione della qibla si calcolano in base alla sua posizione.',
    gizlilik: 'La sua posizione non viene mai inviata ai nostri server né condivisa con terzi.',
    izinYok: 'L’autorizzazione alla posizione non è stata concessa.',
    izinKapali: 'L’autorizzazione alla posizione è disattivata. Può attivarla nelle Impostazioni o scegliere una città.',
    bulunamadi: 'Non siamo riusciti a trovare la sua posizione. Scelga la sua città.',
    izinOkunamadi: 'Non siamo riusciti a leggere l’autorizzazione alla posizione. Scelga la sua città.',
    bulunduguYer: 'La sua posizione',
    sehirBaslik: 'Scelga la sua città',
    sehirArayin: 'Cercare una città',
    turkiye: 'Turchia',
    baskaUlke: 'Un altro paese',
    yontemNotu: 'Può cambiare il metodo di calcolo in seguito in Impostazioni › Orari di preghiera › Metodo di calcolo.',
    yontem: 'Metodo di calcolo: {yontem}',
  },
  seccade: {
    serin: 'Srotoli il tappeto da preghiera',
    kible: 'Qibla, con il telefono rivolto a sud',
  },
  haber: {
    soru: 'La avvisiamo quando inizia un orario di preghiera e prima che finisca.',
    verin: 'Consentire le notifiche',
    simdiDegil: 'Saltare per ora',
    vermeyecegiz: 'Notifiche disattivate',
  },
  duzey: {
    dinleyin: 'Ascoltare',
  },
  dugme: {
    konumBulunuyor: 'Ricerca della posizione',
    konumumuBulun: 'Trovare la mia posizione',
    sehrimiKendimSecerim: 'Scelgo io la città',
  },
  kayitHatasi: 'Non è stato possibile salvare le impostazioni. Riprovi.',
};
