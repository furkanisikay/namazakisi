import type { Sozluk } from '../tr';

export const sayac: Sozluk['sayac'] = {
  vakit: {
    kanal: 'عدّاد الوقت',
    kanalAciklama: 'إشعار عدّ تنازلي قبل خروج وقت الصلاة',
    baslik: '⏱️ صلاة {ad}',
    govde: 'وقت {ad} يوشك أن يخرج!',
  },
  canli: {
    vakitGovde: 'المتبقي على خروج وقت {ad}',
    cumaBaslik: '🕌 صلاة الجمعة',
    cumaGovde: 'المتبقي على وقت الظهر (الخطبة)',
    nafileGovde: 'المتبقي على انتهاء وقت {ad}',
  },
  kart: {
    kalan: 'بقي {kalan}',
    cikis: 'ينتهي وقت {ad} عند {saat}',
    giris: 'يدخل وقت {ad} عند {saat}',
    sahur: 'ينتهي السحور عند {saat}',
    seri: 'ينتهي يوم السلسلة عند {saat}',
  },
  iftar: {
    kanal: 'عدّاد الإفطار',
    kanalAciklama: 'إشعار عدّ تنازلي حتى وقت الإفطار',
    baslik: '🌙 عدّاد الإفطار',
    govde: 'لا إفطار قبل سماع الأذان.',
    girdiBaslik: '🌙 حان وقت الإفطار',
    girdiGovde: 'إفطار مبارك.',
    girdiUzun: 'إفطار مبارك.\n\n⚠️ لا إفطار قبل سماع الأذان. لا تنسونا من صالح الدعاء.',
  },
  sahur: {
    kanal: 'عدّاد السحور',
    kanalAciklama: 'إشعار عدّ تنازلي حتى نهاية السحور (الفجر)',
    baslik: '🌙 عدّاد السحور',
    govde: 'الأكل والشرب ما زالا ممكنين؛ الإمساك يقترب.',
    girdiBaslik: '🌙 انتهى وقت السحور',
    girdiGovde: 'حان وقت النية.',
    girdiUzun: 'دخل وقت الفجر؛ تذكير بالنية.\n\n⚠️ يمكن الآن أداء صلاة الفجر. لا تنسونا من صالح الدعاء.',
  },
  seri: {
    kanal: 'عدّاد السلسلة',
    kanalAciklama: 'عدّ تنازلي لنهاية يوم السلسلة',
    baslik: '🔥 السلسلة مهددة',
    govde: 'صلوات اليوم لم تكتمل؛ والسلسلة على وشك الانقطاع.',
    girdiBaslik: '🔥 انتهى يوم السلسلة',
    girdiGovde: 'بدأ يوم جديد.',
  },
};
