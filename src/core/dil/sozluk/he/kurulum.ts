import type { Sozluk } from '../tr';

export const kurulum: Sozluk['kurulum'] = {
  konum: {
    soru: 'זמני התפילה וכיוון הקיבלה מחושבים לפי המיקום שלכם.',
    gizlilik: 'המיקום שלכם לא נשלח לשרתים שלנו ולא משותף עם צדדים שלישיים.',
    izinYok: 'לא ניתנה הרשאת מיקום.',
    izinKapali: 'הרשאת המיקום כבויה. אפשר להפעיל אותה בהגדרות או לבחור עיר.',
    bulunamadi: 'לא הצלחנו לאתר את המיקום שלכם. בחרו את העיר שלכם.',
    izinOkunamadi: 'לא הצלחנו לקרוא את הרשאת המיקום. בחרו את העיר שלכם.',
    bulunduguYer: 'המיקום שלכם',
    sehirBaslik: 'בחירת העיר',
    sehirArayin: 'חיפוש עיר',
    turkiye: 'טורקיה',
    baskaUlke: 'מדינה אחרת',
    yontemNotu: 'אפשר לשנות את שיטת החישוב מאוחר יותר בהגדרות › זמני תפילה › שיטת חישוב.',
    yontem: 'שיטת חישוב: {yontem}',
  },
  seccade: {
    serin: 'פרשו את שטיח התפילה',
    kible: 'הקיבלה, כשהטלפון פונה דרומה',
  },
  haber: {
    soru: 'נודיע לכם כשזמן תפילה מגיע ולפני שהוא מסתיים.',
    verin: 'אישור התראות',
    simdiDegil: 'דילוג בינתיים',
    vermeyecegiz: 'התראות כבויות',
  },
  duzey: {
    dinleyin: 'האזנה',
  },
  dugme: {
    konumBulunuyor: 'מאתרים מיקום',
    konumumuBulun: 'איתור המיקום שלי',
    sehrimiKendimSecerim: 'אבחר עיר בעצמי',
  },
  kayitHatasi: 'לא ניתן היה לשמור את ההגדרות. נסו שוב.',
};
