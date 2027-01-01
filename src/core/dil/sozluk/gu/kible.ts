import type { Sozluk } from '../tr';

/** Yön harfleri: ઉ (ઉત્તર), પૂ (પૂર્વ), દ (દક્ષિણ), પ (પશ્ચિમ). */
export const kible: Sozluk['kible'] = {
  baslik: 'કિબ્લા',
  yon: {
    hizali: 'તમે કિબ્લા તરફ છો',
    arkada: 'કિબ્લા તમારી પાછળ છે, પાછળ ફરો',
    sagda: 'કિબ્લા તમારી જમણી બાજુ {derece}° પર છે',
    solda: 'કિબ્લા તમારી ડાબી બાજુ {derece}° પર છે',
  },
  harf: { kuzey: 'ઉ', dogu: 'પૂ', guney: 'દ', bati: 'પ' },
  sekme: {
    pusula: 'હોકાયંત્ર',
    pusulaErisim: 'હોકાયંત્ર મોડ',
    pusulaAciklama: 'કાબાનું નિશાન ઉપરના ખાંચા પર આવે, ત્યારે તમે કિબ્લા તરફ છો.',
    kamera: 'કૅમેરા',
    kameraErisim: 'કૅમેરા મોડ',
    kameraAciklama: 'ફોન સીધો ઊભો પકડો; કાબાનું નિશાન કિબ્લાની દિશામાં દેખાય છે.',
  },
  sayfa: {
    baslatiliyor: 'હોકાયંત્ર શરૂ થાય છે…',
    izinKapali: 'લોકેશનની પરવાનગી બંધ છે; દિશા શોધવા તમારું લોકેશન જરૂરી છે.',
  },
  hata: {
    izinGerekli: 'કિબ્લાની દિશા શોધવા લોકેશનની પરવાનગી જરૂરી છે.',
    konumServisi: 'લોકેશન સેવા મળતી નથી. તમારા ડિવાઇસનાં લોકેશન સેટિંગ તપાસો.',
    baslatilamadi: 'કિબ્લા સેવા શરૂ થઈ શકી નહીં.',
  },
  pusula: {
    ufuk: 'ક્ષિતિજ',
    konumAliniyor: 'તમારું લોકેશન મેળવાય છે…',
    hazirlaniyor: 'હોકાયંત્ર તૈયાર થાય છે…',
    kuzeydenAci: 'કિબ્લા ઉત્તરથી {derece}° પર છે',
    kabeUzakta: 'કાબા {mesafe} દૂર છે',
    kuzeydenSaatYonu: 'ઉત્તરથી ઘડિયાળની દિશામાં',
    kuzeyden: 'ઉત્તરથી {derece}°',
    kabeUzaktaKuzeyden: 'કાબા {mesafe} દૂર, ઉત્તરથી {derece}°',
    pusulaErisim: 'કિબ્લા હોકાયંત્ર. {cumle}',
    pusulaYok: 'આ ડિવાઇસમાં હોકાયંત્ર નથી; અમે ઉત્તરની સાપેક્ષ દિશા બતાવીએ છીએ.',
    kayiyorsa: 'દિશા ખસતી હોય, તો ફોનને હવામાં 8ના આકારમાં ફેરવો.',
    kamerayla: 'કૅમેરાથી જુઓ',
  },
  kamera: {
    pusulayiKullanin: 'હોકાયંત્ર વાપરો',
    kullanilamiyorBaslik: 'આ ફોન પર કૅમેરા દૃશ્ય ઉપલબ્ધ નથી',
    kullanilamiyorMetin:
      'ફોન સીધો ઊભો પકડતાં તેના સેન્સર ભરોસાપાત્ર દિશા આપતા નથી. હોકાયંત્ર હજુ પણ દિશા બરાબર બતાવે છે.',
    izinBaslik: 'તમારા કૅમેરાથી કિબ્લા જુઓ',
    izinMetin:
      'ફોન સીધો ઊભો પકડીને આસપાસ જુઓ; કાબાનું નિશાન કિબ્લાની દિશામાં દેખાય છે. આ માટે કૅમેરાની પરવાનગી જરૂરી છે; છબી રેકોર્ડ થતી નથી અને તમારા ફોનની બહાર ક્યારેય જતી નથી.',
    kamerayiAcin: 'કૅમેરા ચાલુ કરો',
    acilamadiBaslik: 'કૅમેરા ખૂલી શક્યો નહીં',
    acilamadiMetin: 'કૅમેરા અત્યારે ઉપલબ્ધ નથી. તમે હોકાયંત્રથી કિબ્લા શોધી શકો છો.',
    hesaplaniyor: 'દિશા શોધાય છે…',
    dikTutun: 'ફોન સીધો ઊભો પકડો',
  },
  kalibrasyon: {
    tesekkurErisim: 'આભાર, હવે દિશા વધુ ચોક્કસ છે',
    tesekkur: 'આભાર, હવે દિશા વધુ ચોક્કસ છે ✓',
    baslik: 'હોકાયંત્ર કૅલિબ્રેટ કરો',
    sallayin: 'ફોનને હવામાં 8ના આકારમાં ફેરવો.',
    metal: 'ધાતુની વસ્તુઓ અને મૅગ્નેટવાળાં કવરથી દૂર રહો.',
    dogruluk: 'ચોકસાઈ',
    simdiDegil: 'હમણાં નહીં',
  },
};
