import { cogul } from '../../tipler';
import type { Sozluk } from '../tr';

export const bildirim: Sozluk['bildirim'] = {
  eylem: { kildim: '✅ নামাজ পড়েছি', kazayaEkle: 'কাযায় যোগ করুন', inceleyin: 'দেখুন' },
  kanal: {
    genel: 'সাধারণ নোটিফিকেশন',
    muhafiz: 'নামাজ প্রহরী',
    muhafizAciklama: 'নামাজের ওয়াক্তের রিমাইন্ডার',
    acil: 'জরুরি নামাজ রিমাইন্ডার',
    acilAciklama: 'নামাজের ওয়াক্ত শেষ হতে চলেছে - জরুরি রিমাইন্ডার',
    vakit: 'নামাজের সময়',
    vakitAciklama: 'নামাজের ওয়াক্ত শুরু হলে পাঠানো রিমাইন্ডার',
    muhafizSes: 'নামাজ প্রহরী · {ses}',
    acilSes: 'জরুরি রিমাইন্ডার · {ses}',
    acilSesAciklama: 'নামাজের ওয়াক্ত শেষ হতে চলেছে — জরুরি রিমাইন্ডার',
    titresimli: '{kanal} · কম্পন',
    alarm: 'নামাজের অ্যালার্ম',
    alarmSes: 'নামাজের অ্যালার্ম · {ses}',
    uygulamaSesi: 'অ্যাপের শব্দ',
    seciliSes: 'আপনার বেছে নেওয়া শব্দ',
  },
  cuma: {
    baslik: 'জুমা · {sure} বাকি · নামাজ নিকটে',
    govdeIlk: 'যোহর পর্যন্ত {sure} বাকি। প্রস্তুত হয়ে মসজিদে রওনা দিন।',
    govde: 'যোহর পর্যন্ত {sure} বাকি। মসজিদে রওনা দিন।',
  },
  camiye: {
    hazirlanBaslik: '{ad} · আযানের {dk} মি বাকি · মসজিদের জন্য প্রস্তুত হোন',
    hazirlanGovde: 'মসজিদে {ad}-এর জামাত ধরতে প্রস্তুত হোন; {sonra} মিনিট পর বের হোন — আযান {dk} মিনিট পর।',
    yolaCikBaslik: '{ad} · আযানের {dk} মি বাকি · মসজিদে রওনা দিন',
    yolaCikGovde: 'মসজিদে {ad}-এর জামাত ধরতে রওনা দিন — আযান {dk} মিনিট পর।',
  },
  takvim: {
    etkinlikTek: '“{ad}”',
    etkinlikCoklu: cogul({ one: 'আপনার ক্যালেন্ডারের {n}টি ইভেন্ট', other: 'আপনার ক্যালেন্ডারের পরপর {n}টি ইভেন্ট' }),
    etkinlikBir: 'আপনার ক্যালেন্ডারের একটি ইভেন্ট',
    sonAnIkindi: 'আসরের শেষ উপযুক্ত সময় {saat} (এরপর মাকরূহ)',
    sonAnVakit: '{kucuk}-এর ওয়াক্ত শেষ হবে {saat}-এ',
    onceBaslik: '{ad} · {saat}-এ ইভেন্ট · আগে নামাজ পড়ুন',
    onceGovde: '{etkinlik} চলবে {aralik}; {sonAn}। ইভেন্ট শুরুর আগে {kucuk} পড়ে নিন।',
    kaplarBaslik: '{ad} · একটি ইভেন্ট নামাজের ওয়াক্ত জুড়ে আছে',
    kaplarGovde:
      '{etkinlik} চলবে {aralik} এবং {kucuk}-এর ওয়াক্ত ({giris}–{son}) জুড়ে থাকবে। একটু বিরতি নিয়ে {kucuk} পড়ার পরিকল্পনা এখনই করুন।',
  },
  yatis: {
    yatsiBaslik: '{ad} · শোয়ার আগে পড়ুন 🌙',
    yatsiGovde: '{ad}-এর ওয়াক্ত এখনো আছে; ঘুমিয়ে পড়ার আগে নামাজে দাঁড়ান।',
    ozet: 'আজ {kilinan}/5 · {liste} চিহ্নিত হয়নি',
    tekOto: 'পড়ে থাকলে চিহ্নিত করুন। {oto}',
    tekKaza: 'পড়ে থাকলে চিহ্নিত করুন; না পারলে কাযা খাতায় যোগ করুন।',
    tekSuruyor: 'পড়ে থাকলে চিহ্নিত করুন। নামাজের ওয়াক্ত এখনো আছে।',
    cokluOto: 'পড়া নামাজগুলো দেখে চিহ্নিত করতে অ্যাপ খুলুন। {oto}',
    coklu: 'পড়া নামাজগুলো দেখে চিহ্নিত করতে অ্যাপ খুলুন।',
    otoSor: 'চিহ্নিত না করলে কাযা খাতায় এই দিন সম্পর্কে আপনাকে জিজ্ঞেস করা হবে।',
    otoEkle: 'চিহ্নিত না করলে নামাজের দিন শেষ হলে এগুলো কাযায় যোগ হবে।',
  },
  gunSonu: {
    baslik: 'আজ পূর্ণ হয়নি · ধারাবাহিকতা',
    tekBaslik: '{gun} · {vakit} চিহ্নিত হয়নি',
    govde: 'পড়ে থাকলে চিহ্নিত করুন। শেষ সময়: যোহরের শুরু।',
  },
  geceSorusu: { baslik: 'ইশা পড়েছেন?' },
};
