import type { Sozluk } from '../tr';

/** Kadran harfleri: उत्तर उ · पूर्व पू · दक्षिण द · पश्चिम प. Pusula = कम्पास. */
export const kible: Sozluk['kible'] = {
  baslik: 'क़िबला',
  yon: {
    hizali: 'आप क़िबला रुख़ हैं',
    arkada: 'क़िबला आपके पीछे है, पीछे मुड़ें',
    sagda: 'क़िबला आपकी दाईं तरफ़ {derece}° पर है',
    solda: 'क़िबला आपकी बाईं तरफ़ {derece}° पर है',
  },
  harf: { kuzey: 'उ', dogu: 'पू', guney: 'द', bati: 'प' },
  sekme: {
    pusula: 'कम्पास',
    pusulaErisim: 'कम्पास मोड',
    pusulaAciklama: 'जब काबा का निशान ऊपर वाले निशान तक पहुंचे, तो आप क़िबला रुख़ हैं।',
    kamera: 'कैमरा',
    kameraErisim: 'कैमरा मोड',
    kameraAciklama: 'फ़ोन को सीधा खड़ा रखें; काबा का निशान क़िबले की दिशा में दिखेगा।',
  },
  sayfa: {
    baslatiliyor: 'कम्पास शुरू हो रहा है…',
    izinKapali: 'लोकेशन की अनुमति बंद है; दिशा जानने के लिए आपकी लोकेशन ज़रूरी है।',
  },
  hata: {
    izinGerekli: 'क़िबले की दिशा जानने के लिए लोकेशन की अनुमति ज़रूरी है।',
    konumServisi: 'लोकेशन सेवाओं तक पहुंच नहीं हो सकी। अपने डिवाइस की लोकेशन सेटिंग जाँचें।',
    baslatilamadi: 'क़िबला सेवा शुरू नहीं हो सकी।',
  },
  pusula: {
    ufuk: 'क्षितिज',
    konumAliniyor: 'आपकी लोकेशन ली जा रही है…',
    hazirlaniyor: 'कम्पास तैयार हो रहा है…',
    kuzeydenAci: 'क़िबला उत्तर से {derece}° पर है',
    kabeUzakta: 'काबा {mesafe} दूर है',
    kuzeydenSaatYonu: 'उत्तर से घड़ी की दिशा में',
    kuzeyden: 'उत्तर से {derece}°',
    kabeUzaktaKuzeyden: 'काबा {mesafe} दूर है, उत्तर से {derece}°',
    pusulaErisim: 'क़िबला कम्पास। {cumle}',
    pusulaYok: 'इस डिवाइस में कम्पास नहीं है; दिशा उत्तर के हिसाब से दिखाई जा रही है।',
    kayiyorsa: 'अगर दिशा खिसक रही हो, तो फ़ोन को हवा में 8 की शक्ल में घुमाएं।',
    kamerayla: 'कैमरे से देखें',
  },
  kamera: {
    pusulayiKullanin: 'कम्पास इस्तेमाल करें',
    kullanilamiyorBaslik: 'इस फ़ोन पर कैमरा व्यू उपलब्ध नहीं है',
    kullanilamiyorMetin:
      'सीधा पकड़ने पर आपके फ़ोन के सेंसर भरोसेमंद दिशा नहीं देते। कम्पास दिशा सही दिखाता रहेगा।',
    izinBaslik: 'क़िबला कैमरे से देखें',
    izinMetin:
      'फ़ोन सीधा पकड़कर आस-पास देखें, तो काबा का निशान क़िबले की दिशा में दिखेगा। इसके लिए कैमरे की अनुमति ज़रूरी है; तस्वीर सेव नहीं होती और आपके फ़ोन से बाहर नहीं जाती।',
    kamerayiAcin: 'कैमरा खोलें',
    acilamadiBaslik: 'कैमरा नहीं खुल सका',
    acilamadiMetin: 'कैमरा अभी उपलब्ध नहीं है। कम्पास से क़िबले की दिशा जानी जा सकती है।',
    hesaplaniyor: 'दिशा निकाली जा रही है…',
    dikTutun: 'अपना फ़ोन सीधा खड़ा रखें',
  },
  kalibrasyon: {
    tesekkurErisim: 'शुक्रिया, अब दिशा ज़्यादा सही है',
    tesekkur: 'शुक्रिया, अब दिशा ज़्यादा सही है ✓',
    baslik: 'कम्पास कैलिब्रेट करें',
    sallayin: 'फ़ोन को हवा में 8 की शक्ल में घुमाएं।',
    metal: 'धातु की चीज़ों और चुंबक वाले कवर से दूर रहें।',
    dogruluk: 'सटीकता',
    simdiDegil: 'अभी नहीं',
  },
};
