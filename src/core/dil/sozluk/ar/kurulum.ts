import type { Sozluk } from '../tr';

export const kurulum: Sozluk['kurulum'] = {
  konum: {
    soru: 'تُحسب مواقيت الصلاة واتجاه القبلة وفق موقعك.',
    gizlilik: 'لا يُرسل موقعك إلى خوادمنا ولا يُشارك مع أطراف ثالثة.',
    izinYok: 'لم يُمنح إذن الموقع.',
    izinKapali: 'إذن الموقع معطّل. يمكن تفعيله من الإعدادات أو اختيار مدينة.',
    bulunamadi: 'تعذّر تحديد موقعك. يُرجى اختيار مدينتك.',
    izinOkunamadi: 'تعذّرت قراءة إذن الموقع. يُرجى اختيار مدينتك.',
    bulunduguYer: 'موقعك',
    sehirBaslik: 'اختيار المدينة',
    sehirArayin: 'البحث عن مدينة',
    turkiye: 'تركيا',
    baskaUlke: 'بلد آخر',
    yontemNotu: 'يمكن تغيير طريقة الحساب لاحقًا من الإعدادات › مواقيت الصلاة › طريقة الحساب.',
    yontem: 'طريقة الحساب: {yontem}',
  },
  seccade: {
    serin: 'افرش سجادتك',
    kible: 'القبلة، والهاتف موجّه نحو الجنوب',
  },
  haber: {
    soru: 'إشعار عند دخول وقت الصلاة وقبل خروجه.',
    verin: 'السماح بالإشعارات',
    simdiDegil: 'تخطٍّ الآن',
    vermeyecegiz: 'الإشعارات معطّلة',
  },
  duzey: {
    dinleyin: 'استماع',
  },
  dugme: {
    konumBulunuyor: 'جارٍ تحديد الموقع',
    konumumuBulun: 'تحديد موقعي',
    sehrimiKendimSecerim: 'اختيار المدينة يدويًا',
  },
  kayitHatasi: 'تعذّر حفظ الإعدادات. يُرجى إعادة المحاولة.',
};
