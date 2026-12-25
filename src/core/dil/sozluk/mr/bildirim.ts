import { cogul } from '../../tipler';
import type { Sozluk } from '../tr';

export const bildirim: Sozluk['bildirim'] = {
  eylem: { kildim: '✅ नमाज पढली', kazayaEkle: 'कजामध्ये जोडा', inceleyin: 'तपासा' },
  kanal: {
    genel: 'सामान्य सूचना',
    muhafiz: 'नमाज रक्षक',
    muhafizAciklama: 'नमाजच्या वेळेची आठवण',
    acil: 'नमाजची तातडीची आठवण',
    acilAciklama: 'नमाजची वेळ संपत आली आहे - तातडीच्या आठवणी',
    vakit: 'नमाजच्या वेळा',
    vakitAciklama: 'नमाजची वेळ सुरू झाल्यावर पाठवलेल्या आठवणी',
    muhafizSes: 'नमाज रक्षक · {ses}',
    acilSes: 'तातडीची आठवण · {ses}',
    acilSesAciklama: 'नमाजची वेळ संपत आली आहे — तातडीच्या आठवणी',
    titresimli: '{kanal} · कंपनासह',
    alarm: 'नमाजचा अलार्म',
    alarmSes: 'नमाजचा अलार्म · {ses}',
    uygulamaSesi: 'ॲपचा आवाज',
    seciliSes: 'तुम्ही निवडलेला आवाज',
  },
  cuma: {
    baslik: 'जुमा · {sure} बाकी · नमाज जवळ आली',
    govdeIlk: 'जोहरला {sure} बाकी. तयारी करा आणि मशिदीकडे निघा.',
    govde: 'जोहरला {sure} बाकी. मशिदीकडे निघा.',
  },
  camiye: {
    hazirlanBaslik: '{ad} · अजानला {dk} मि · मशिदीसाठी तयारी करा',
    hazirlanGovde: 'मशिदीत {ad} मिळण्यासाठी तयारी करा; {sonra} मिनिटांनी निघा — अजान {dk} मिनिटांनी.',
    yolaCikBaslik: '{ad} · अजानला {dk} मि · मशिदीकडे निघा',
    yolaCikGovde: '{ad} मिळण्यासाठी मशिदीकडे निघा — अजान {dk} मिनिटांनी.',
  },
  takvim: {
    etkinlikTek: '“{ad}”',
    etkinlikCoklu: cogul({ one: 'तुमच्या कॅलेंडरमधील {n} कार्यक्रम', other: 'तुमच्या कॅलेंडरमधील सलग {n} कार्यक्रम' }),
    etkinlikBir: 'तुमच्या कॅलेंडरमधील एक कार्यक्रम',
    sonAnIkindi: 'असरसाठी शेवटची योग्य वेळ {saat} आहे (त्यानंतर मकरूह)',
    sonAnVakit: '{kucuk} ची वेळ {saat} ला संपते',
    onceBaslik: '{ad} · {saat} ला कार्यक्रम · आधी नमाज अदा करा',
    onceGovde: '{etkinlik} {aralik} चालेल; {sonAn}. कार्यक्रम सुरू होण्यापूर्वी {kucuk} ची नमाज अदा करा.',
    kaplarBaslik: '{ad} · एका कार्यक्रमात नमाजची वेळ जाते',
    kaplarGovde:
      '{etkinlik} {aralik} चालेल आणि {kucuk} ची वेळ ({giris}–{son}) त्यात जाते. थोडा विराम घेऊन {kucuk} ची नमाज अदा करण्याचे आत्ताच नियोजन करा.',
  },
  yatis: {
    yatsiBaslik: '{ad} · झोपण्यापूर्वी नमाज अदा करा 🌙',
    yatsiGovde: '{ad} ची वेळ अजून सुरू आहे; झोपण्यापूर्वी नमाजसाठी उभे राहा.',
    ozet: 'आज {kilinan}/5 · {liste} ची नोंद नाही',
    tekOto: 'नमाज अदा केली असल्यास नोंद करा. {oto}',
    tekKaza: 'नमाज अदा केली असल्यास नोंद करा; करता आली नसल्यास ती कजा नोंदवहीत जोडा.',
    tekSuruyor: 'नमाज अदा केली असल्यास नोंद करा. नमाजची वेळ अजून सुरू आहे.',
    cokluOto: 'अदा केलेल्या नमाज तपासून नोंदवण्यासाठी ॲप उघडा. {oto}',
    coklu: 'अदा केलेल्या नमाज तपासून नोंदवण्यासाठी ॲप उघडा.',
    otoSor: 'नोंद न केल्यास कजा नोंदवहीत तुम्हाला या दिवसाबद्दल विचारले जाईल.',
    otoEkle: 'नोंद न केल्यास नमाजचा दिवस संपल्यावर त्या कजामध्ये जोडल्या जातील.',
  },
  gunSonu: {
    baslik: 'आजचा दिवस पूर्ण नाही · मालिका',
    tekBaslik: '{gun} · {vakit} ची नोंद नाही',
    govde: 'नमाज अदा केली असल्यास नोंद करा. शेवटची वेळ: जोहर सुरू होईपर्यंत.',
  },
  geceSorusu: { baslik: 'इशा अदा केली का?' },
};
