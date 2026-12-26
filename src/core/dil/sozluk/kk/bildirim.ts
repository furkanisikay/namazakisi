import { cogul } from '../../tipler';
import type { Sozluk } from '../tr';

/** İbadete çağrı (cuma, mescit, takvim, yatsı) "сен" + emir; işaretleme/muhasebe "Сіз". Başlıkta süre "мин". */
export const bildirim: Sozluk['bildirim'] = {
  eylem: { kildim: 'Оқыдым', kazayaEkle: 'Қазаға қосу', inceleyin: 'Қарап шығу' },
  kanal: {
    genel: 'Жалпы хабарландырулар',
    muhafiz: 'Намаз сақшысы',
    muhafizAciklama: 'Намаз уақыты туралы еске салғыштар',
    acil: 'Шұғыл намаз еске салғышы',
    acilAciklama: 'Намаз уақыты шығуға жақын - шұғыл еске салғыштар',
    vakit: 'Намаз уақыттары',
    vakitAciklama: 'Намаз уақыты кіргенде жіберілетін еске салғыштар',
    muhafizSes: 'Намаз сақшысы · {ses}',
    acilSes: 'Шұғыл еске салғыш · {ses}',
    acilSesAciklama: 'Намаз уақыты шығуға жақын — шұғыл еске салғыштар',
    titresimli: '{kanal} · Дірілмен',
    alarm: 'Намаз оятқышы',
    alarmSes: 'Намаз оятқышы · {ses}',
    uygulamaSesi: 'Қолданба дыбысы',
    seciliSes: 'Сіз таңдаған дыбыс',
  },
  cuma: {
    baslik: 'Жұма · {sure} қалды · намаз жақын',
    govdeIlk: 'Бесін уақытына {sure} қалды. Дайындал, мешітке жолға шық.',
    govde: 'Бесін уақытына {sure} қалды. Мешітке жолға шық.',
  },
  camiye: {
    hazirlanBaslik: '{ad} · азанға {dk} мин · мешітке дайындал',
    hazirlanGovde: '{ad} намазына мешітте үлгеру үшін дайындал, {sonra} минуттан кейін жолға шық — азанға {dk} мин.',
    yolaCikBaslik: '{ad} · азанға {dk} мин · мешітке жолға шық',
    yolaCikGovde: '{ad} намазына мешітте үлгеру үшін жолға шық — азанға {dk} мин.',
  },
  takvim: {
    etkinlikTek: '«{ad}»',
    etkinlikCoklu: cogul({ one: 'Күнтізбеңдегі {n} іс-шара', other: 'Күнтізбеңдегі қатарынан {n} іс-шара' }),
    etkinlikBir: 'Күнтізбеңдегі бір іс-шара',
    sonAnIkindi: 'екінтіге соңғы қолайлы сәт {saat} (одан кейін мәкрүһ)',
    sonAnVakit: '{kucuk} уақытының шығуы {saat}',
    onceBaslik: '{ad} · іс-шара {saat} · алдымен оқы',
    onceGovde: '{etkinlik} {aralik} аралығында өтеді; {sonAn}. Іс-шара басталмай тұрып {kucuk} намазын оқы.',
    kaplarBaslik: '{ad} · іс-шара намаз уақытын жабады',
    kaplarGovde:
      '{etkinlik} {aralik} аралығында өтеді және {kucuk} уақытын ({giris}–{son}) жабады. Қысқа үзіліс жасап, {kucuk} намазын оқуды қазірден жоспарла.',
  },
  yatis: {
    yatsiBaslik: '{ad} · жатар алдында оқы 🌙',
    yatsiGovde: '{ad} уақыты әлі жалғасуда; ұйқыға кетпей тұрып намазға тұр.',
    ozet: 'Бүгін {kilinan}/5 · {liste} белгіленбеген',
    tekOto: 'Оқыған болсаңыз, белгілеңіз. {oto}',
    tekKaza: 'Оқыған болсаңыз, белгілеңіз; оқи алмаған болсаңыз, қаза дәптеріңізге қосыңыз.',
    tekSuruyor: 'Оқыған болсаңыз, белгілеңіз. Уақыт әлі жалғасуда.',
    cokluOto: 'Оқыған намаздарыңызды белгілеу үшін қолданбаны ашып, қарап шығыңыз. {oto}',
    coklu: 'Оқыған намаздарыңызды белгілеу үшін қолданбаны ашып, қарап шығыңыз.',
    otoSor: 'Белгілемесеңіз, бұл күн туралы Қаза дәптерінде сұралады.',
    otoEkle: 'Белгілемесеңіз, намаз күні біткенде қазаға қосылады.',
  },
  gunSonu: {
    baslik: 'Күн толық емес',
    tekBaslik: '{gun} · {vakit} белгіленбеген',
    govde: 'Оқыған болсаңыз, белгілеңіз. Соңғы мерзім: бесіннің кіруі.',
  },
  geceSorusu: { baslik: 'Құптанды оқыдыңыз ба?' },
};
