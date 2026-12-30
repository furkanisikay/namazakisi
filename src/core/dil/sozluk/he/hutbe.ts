import type { Sozluk } from '../tr';

export const hutbe: Sozluk['hutbe'] = {
  baslik: 'חוטבת ג\'ומעה',
  kaynak: 'משפטים מתוך הדרשה עצמה. מקור: דיאנת',
  hazir: 'מוכן ללא אינטרנט',
  gelmedi: 'הדרשה של השבוע עוד לא הגיעה',
  yerini: 'הצגה בטקסט',
  tamami: 'הטקסט המלא, {sure}',
  inmedi: 'ההורדה נכשלה. יש לבדוק את החיבור לאינטרנט.',
  soru: 'שאלת השבוע',
  hatirlat: 'תזכורת באמצע השבוע',
  hatirlatilacak: 'תזכורת ביום רביעי',
  oncekiler: 'שבועות קודמים',
  gonderin: 'שליחה לבני הבית',
  kaynagiAcin: 'פתיחה באתר דיאנת',
  ilk: {
    baslik: 'לדרשה הראשונה נדרש אינטרנט פעם אחת',
    aciklama: 'יורד טקסט קצר, ואחר כך אפשר לקרוא ללא אינטרנט.',
  },
  okunuyor: {
    baslik: 'ייתכן שהדרשה מתקיימת עכשיו',
    aciklama: 'עכשיו זמן להקשיב. הטקסט יחכה כאן אחר כך.',
    yineDe: 'לקרוא בכל זאת',
  },
  ayar: {
    ozet: 'הנושא מופיע בתזכורת',
    dil: 'שפת הדרשה',
    telefon: 'הנחת הטלפון בזמן הדרשה',
    telefonOzeti: 'רק במסגד, אם הטלפון נשאר ביד',
  },
  bildirim: {
    konu: 'היום בדרשה: {konu}',
    telefonBaslik: 'להניח את הטלפון ולהקשיב לדרשה',
    telefonGovde: 'יש להקשיב לדרשה כאילו נמצאים בתפילה.',
  },
};
