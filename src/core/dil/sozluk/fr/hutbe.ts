import type { Sozluk } from '../tr';

export const hutbe: Sozluk['hutbe'] = {
  baslik: 'Prêche de Joumoua',
  kaynak: 'Les phrases mêmes du prêche. Source : Diyanet',
  hazir: 'Prêt hors ligne',
  gelmedi: 'Celui de cette semaine n’est pas encore arrivé',
  yerini: 'Voir dans le texte',
  tamami: 'Texte entier, {sure}',
  inmedi: 'Échec du téléchargement. Vérifiez votre connexion Internet.',
  soru: 'La question de la semaine',
  hatirlat: 'Me le rappeler en semaine',
  hatirlatilacak: 'Rappel mercredi',
  oncekiler: 'Semaines précédentes',
  gonderin: 'Envoyer à la famille',
  kaynagiAcin: 'Ouvrir sur le site de Diyanet',
  ilk: {
    baslik: 'Le premier prêche demande Internet une seule fois',
    aciklama: 'Un petit texte sera téléchargé. Vous pourrez ensuite lire hors ligne.',
  },
  okunuyor: {
    baslik: 'Le prêche est peut-être en cours',
    aciklama: 'C’est le moment d’écouter. Le texte sera ici après.',
    yineDe: 'Lire quand même',
  },
  ayar: {
    ozet: 'Son thème figure dans le rappel',
    dil: 'Langue du prêche',
    telefon: 'Poser le téléphone pendant le prêche',
    telefonOzeti: 'Seulement à la mosquée, si le téléphone reste en main',
    soruOzeti: 'Seulement les semaines avec une question',
  },
  bildirim: {
    konu: 'Au prêche aujourd’hui : {konu}',
    telefonBaslik: 'Pose le téléphone, écoute le prêche',
    telefonGovde: 'Il faut écouter le prêche comme si l’on était en prière.',
  },
};
