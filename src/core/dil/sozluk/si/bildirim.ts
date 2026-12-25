import { cogul } from '../../tipler';
import type { Sozluk } from '../tr';

export const bildirim: Sozluk['bildirim'] = {
  eylem: { kildim: '✅ ඉටු කළෙමි', kazayaEkle: 'අතපසු ලේඛනයට', inceleyin: 'බලන්න' },
  kanal: {
    genel: 'සාමාන්‍ය දැනුම්දීම්',
    muhafiz: 'සලාත් ආරක්ෂකයා',
    muhafizAciklama: 'සලාත් වේලා සිහිකැඳවීම්',
    acil: 'හදිසි සලාත් සිහිකැඳවීම',
    acilAciklama: 'සලාත් වේලාව අවසන් වීමට ආසන්නයි - හදිසි සිහිකැඳවීම්',
    vakit: 'සලාත් වේලාවන්',
    vakitAciklama: 'සලාත් වේලාවක් එළඹෙන විට යවන සිහිකැඳවීම්',
    muhafizSes: 'සලාත් ආරක්ෂකයා · {ses}',
    acilSes: 'හදිසි සිහිකැඳවීම · {ses}',
    acilSesAciklama: 'සලාත් වේලාව අවසන් වීමට ආසන්නයි — හදිසි සිහිකැඳවීම්',
    titresimli: '{kanal} · කම්පනය සහිත',
    alarm: 'සලාත් එලාමය',
    alarmSes: 'සලාත් එලාමය · {ses}',
    uygulamaSesi: 'යෙදුමේ ශබ්දය',
    seciliSes: 'ඔබ තෝරාගත් ශබ්දය',
  },
  cuma: {
    baslik: 'ජුමුආ · {sure} ඉතිරි · සලාතය ළඟයි',
    govdeIlk: 'ලුහර්ට තව {sure}. සූදානම් වී මස්ජිදයට යන්න.',
    govde: 'ලුහර්ට තව {sure}. මස්ජිදයට යන්න.',
  },
  camiye: {
    hazirlanBaslik: '{ad} · අදාන්ට {dk} මි · මස්ජිදයට සූදානම් වන්න',
    hazirlanGovde: '{ad} මස්ජිදයේදී ලබා ගැනීමට සූදානම් වන්න; මිනිත්තු {sonra}කින් පිටත් වන්න — අදාන්ට මිනිත්තු {dk}යි.',
    yolaCikBaslik: '{ad} · අදාන්ට {dk} මි · මස්ජිදයට යන්න',
    yolaCikGovde: '{ad} ලබා ගැනීමට මස්ජිදයට යන්න — අදාන්ට මිනිත්තු {dk}යි.',
  },
  takvim: {
    etkinlikTek: '“{ad}”',
    etkinlikCoklu: cogul({ one: 'ඔබගේ දින දර්ශනයේ සිදුවීම් {n}ක්', other: 'ඔබගේ දින දර්ශනයේ අඛණ්ඩ සිදුවීම් {n}ක්' }),
    etkinlikBir: 'ඔබගේ දින දර්ශනයේ සිදුවීමක්',
    sonAnIkindi: 'අසර් සඳහා සුදුසු අවසන් වේලාව {saat} (ඉන් පසු තහනම් වේලාව)',
    sonAnVakit: '{kucuk} වේලාව {saat}ට අවසන් වේ',
    onceBaslik: '{ad} · සිදුවීම {saat}ට · පළමුව සලාතය ඉටු කරන්න',
    onceGovde: '{etkinlik} {aralik} පවතී; {sonAn}. සිදුවීම ආරම්භ වීමට පෙර {kucuk} ඉටු කරන්න.',
    kaplarBaslik: '{ad} · සිදුවීමක් සලාත් වේලාව වසා ගනී',
    kaplarGovde:
      '{etkinlik} {aralik} පවතින අතර {kucuk} වේලාව ({giris}–{son}) වසා ගනී. කෙටි විවේකයක් ගෙන {kucuk} ඉටු කිරීමට දැන්ම සැලසුම් කරන්න.',
  },
  yatis: {
    yatsiBaslik: '{ad} · නින්දට පෙර ඉටු කරන්න 🌙',
    yatsiGovde: '{ad} වේලාව තවම පවතී; නින්දට පෙර සලාතය සඳහා නැගිටින්න.',
    ozet: 'අද {kilinan}/5 · {liste} සලකුණු කර නැත',
    tekOto: 'ඉටු කළා නම් සලකුණු කරන්න. {oto}',
    tekKaza: 'ඉටු කළා නම් සලකුණු කරන්න; නොහැකි වූයේ නම් එය අතපසු සලාත් ලේඛනයට එක් කරන්න.',
    tekSuruyor: 'ඉටු කළා නම් සලකුණු කරන්න. සලාත් වේලාව තවම පවතී.',
    cokluOto: 'ඔබ ඉටු කළ සලාත් බලා සලකුණු කිරීමට යෙදුම විවෘත කරන්න. {oto}',
    coklu: 'ඔබ ඉටු කළ සලාත් බලා සලකුණු කිරීමට යෙදුම විවෘත කරන්න.',
    otoSor: 'ඔබ සලකුණු නොකළහොත්, අතපසු සලාත් ලේඛනයේදී මෙම දිනය ගැන විමසනු ඇත.',
    otoEkle: 'ඔබ සලකුණු නොකළහොත්, සලාත් දිනය අවසන් වූ විට ඒවා අතපසු සලාත් ලේඛනයට එක් වේ.',
  },
  gunSonu: {
    baslik: 'අද සම්පූර්ණ නැත · අඛණ්ඩතාව',
    tekBaslik: '{gun} · {vakit} සලකුණු කර නැත',
    govde: 'ඉටු කළා නම් සලකුණු කරන්න. අවසන් වේලාව: ලුහර් ආරම්භය.',
  },
  geceSorusu: { baslik: 'ඔබ ඉෂා ඉටු කළාද?' },
};
