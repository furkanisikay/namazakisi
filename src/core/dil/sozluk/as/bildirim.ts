import { cogul } from '../../tipler';
import type { Sozluk } from '../tr';

export const bildirim: Sozluk['bildirim'] = {
  eylem: { kildim: '✅ নামাজ পঢ়িছোঁ', kazayaEkle: 'কাজাত যোগ কৰক', inceleyin: 'চাওক' },
  kanal: {
    genel: 'সাধাৰণ জাননী',
    muhafiz: 'নামাজ প্ৰহৰী',
    muhafizAciklama: 'নামাজৰ সময়ৰ সোঁৱৰণী',
    acil: 'জৰুৰী নামাজ সোঁৱৰণী',
    acilAciklama: 'নামাজৰ সময় শেষ হ’বলৈ ওলাইছে - জৰুৰী সোঁৱৰণী',
    vakit: 'নামাজৰ সময়',
    vakitAciklama: 'নামাজৰ ওৱাক্ত আৰম্ভ হ’লে পঠিওৱা সোঁৱৰণী',
    muhafizSes: 'নামাজ প্ৰহৰী · {ses}',
    acilSes: 'জৰুৰী সোঁৱৰণী · {ses}',
    acilSesAciklama: 'নামাজৰ সময় শেষ হ’বলৈ ওলাইছে — জৰুৰী সোঁৱৰণী',
    titresimli: '{kanal} · কম্পন',
    alarm: 'নামাজৰ এলাৰ্ম',
    alarmSes: 'নামাজৰ এলাৰ্ম · {ses}',
    uygulamaSesi: 'এপৰ ধ্বনি',
    seciliSes: 'আপুনি বাছনি কৰা ধ্বনি',
  },
  cuma: {
    baslik: 'জুমুআ · {sure} বাকী · নামাজ ওচৰত',
    govdeIlk: 'জোহৰলৈ {sure} বাকী। সাজু হওক আৰু মছজিদলৈ যাওক।',
    govde: 'জোহৰলৈ {sure} বাকী। মছজিদলৈ যাওক।',
  },
  camiye: {
    hazirlanBaslik: '{ad} · আজানলৈ {dk} মি · মছজিদৰ বাবে সাজু হওক',
    hazirlanGovde: 'মছজিদত {ad}ৰ নামাজ পাবলৈ সাজু হওক; {sonra} মিনিটৰ পিছত ওলাওক — আজান {dk} মিনিটৰ পিছত।',
    yolaCikBaslik: '{ad} · আজানলৈ {dk} মি · মছজিদলৈ যাওক',
    yolaCikGovde: '{ad}ৰ নামাজ পাবলৈ মছজিদলৈ যাওক — আজান {dk} মিনিটৰ পিছত।',
  },
  takvim: {
    etkinlikTek: '“{ad}”',
    etkinlikCoklu: cogul({ one: 'আপোনাৰ কেলেণ্ডাৰৰ {n}টা ক্ৰমাগত কাৰ্যক্ৰম', other: 'আপোনাৰ কেলেণ্ডাৰৰ {n}টা ক্ৰমাগত কাৰ্যক্ৰম' }),
    etkinlikBir: 'আপোনাৰ কেলেণ্ডাৰৰ এটা কাৰ্যক্ৰম',
    sonAnIkindi: 'আছৰৰ বাবে শেষ উপযুক্ত সময় {saat} (তাৰ পিছত মাকৰূহ)',
    sonAnVakit: '{kucuk}ৰ ওৱাক্ত {saat} বজাত শেষ হয়',
    onceBaslik: '{ad} · {saat} বজাত কাৰ্যক্ৰম · আগতে নামাজ পঢ়ক',
    onceGovde: '{etkinlik} {aralik} চলিব; {sonAn}। কাৰ্যক্ৰম আৰম্ভ হোৱাৰ আগতে {kucuk}ৰ নামাজ পঢ়ক।',
    kaplarBaslik: '{ad} · এটা কাৰ্যক্ৰমে নামাজৰ সময় ঢাকি ৰাখিছে',
    kaplarGovde:
      '{etkinlik} {aralik} চলিব আৰু {kucuk}ৰ ওৱাক্ত ({giris}–{son}) ঢাকি ৰাখিব। অলপ বিৰতি লৈ {kucuk}ৰ নামাজ পঢ়াৰ পৰিকল্পনা এতিয়াই কৰক।',
  },
  yatis: {
    yatsiBaslik: '{ad} · শোৱাৰ আগতে পঢ়ক 🌙',
    yatsiGovde: '{ad}ৰ ওৱাক্ত এতিয়াও আছে; টোপনি যোৱাৰ আগতে নামাজত থিয় হওক।',
    ozet: 'আজি {kilinan}/5 · {liste} চিহ্নিত কৰা হোৱা নাই',
    tekOto: 'পঢ়িছে যদি চিহ্নিত কৰক। {oto}',
    tekKaza: 'পঢ়িছে যদি চিহ্নিত কৰক; পঢ়িব পৰা নাই যদি কাজা খাতাত যোগ কৰক।',
    tekSuruyor: 'পঢ়িছে যদি চিহ্নিত কৰক। নামাজৰ ওৱাক্ত এতিয়াও আছে।',
    cokluOto: 'আপুনি পঢ়া নামাজবোৰ চাই চিহ্নিত কৰিবলৈ এপটো খোলক। {oto}',
    coklu: 'আপুনি পঢ়া নামাজবোৰ চাই চিহ্নিত কৰিবলৈ এপটো খোলক।',
    otoSor: 'চিহ্নিত নকৰিলে কাজা খাতাত এই দিনটোৰ বিষয়ে আপোনাক সোধা হ’ব।',
    otoEkle: 'চিহ্নিত নকৰিলে নামাজৰ দিন শেষ হোৱাৰ পিছত সেইবোৰ কাজাত যোগ কৰা হ’ব।',
  },
  gunSonu: {
    baslik: 'আজি সম্পূৰ্ণ হোৱা নাই · ধাৰাবাহিকতা',
    tekBaslik: '{gun} · {vakit} চিহ্নিত কৰা হোৱা নাই',
    govde: 'পঢ়িছে যদি চিহ্নিত কৰক। শেষ সময়: জোহৰৰ আৰম্ভণি।',
  },
  geceSorusu: { baslik: 'ঈশ্বা পঢ়িলেনে?' },
};
