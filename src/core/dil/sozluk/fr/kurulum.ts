import type { Sozluk } from '../tr';

export const kurulum: Sozluk['kurulum'] = {
  konum: {
    soru: 'Les heures de prière et la direction de la Qibla sont calculées d’après votre position.',
    gizlilik: 'Votre position n’est jamais envoyée à nos serveurs ni partagée avec des tiers.',
    izinYok: 'L’autorisation de localisation n’a pas été accordée.',
    izinKapali: 'L’autorisation de localisation est désactivée. Vous pouvez l’activer dans les réglages ou choisir une ville.',
    bulunamadi: 'Votre position est introuvable. Choisissez votre ville.',
    izinOkunamadi: 'Impossible de lire l’autorisation de localisation. Choisissez votre ville.',
    bulunduguYer: 'Votre position',
    sehirBaslik: 'Choisissez votre ville',
    sehirArayin: 'Rechercher une ville',
    turkiye: 'Turquie',
    baskaUlke: 'Un autre pays',
    yontemNotu: 'Vous pourrez changer la méthode de calcul plus tard dans Réglages › Heures de prière › Méthode de calcul.',
    yontem: 'Méthode de calcul : {yontem}',
  },
  seccade: {
    serin: 'Déroulez votre tapis de prière',
    kible: 'Qibla, téléphone orienté vers le sud',
  },
  haber: {
    soru: 'Nous vous prévenons au début de chaque heure de prière et avant sa fin.',
    verin: 'Autoriser les notifications',
    simdiDegil: 'Passer pour l’instant',
    vermeyecegiz: 'Notifications désactivées',
  },
  duzey: {
    dinleyin: 'Écouter',
  },
  dugme: {
    konumBulunuyor: 'Recherche de la position',
    konumumuBulun: 'Trouver ma position',
    sehrimiKendimSecerim: 'Je choisis ma ville moi-même',
  },
  kayitHatasi: 'Impossible d’enregistrer les réglages. Réessayez.',
};
