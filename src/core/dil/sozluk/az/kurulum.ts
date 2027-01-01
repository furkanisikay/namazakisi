import type { Sozluk } from '../tr';

export const kurulum: Sozluk['kurulum'] = {
  konum: {
    soru: 'Namaz vaxtları və qiblə istiqaməti məkanınıza görə hesablanır.',
    gizlilik: 'Məkanınız serverlərimizə göndərilmir, üçüncü tərəflərlə paylaşılmır.',
    izinYok: 'Məkan icazəsi verilmədi.',
    izinKapali: 'Məkan icazəsi bağlıdır. Parametrlərdən aça və ya şəhər seçə bilərsiniz.',
    bulunamadi: 'Məkanınız tapılmadı. Şəhərinizi seçin.',
    izinOkunamadi: 'Məkan icazəsi oxunmadı. Şəhərinizi seçin.',
    bulunduguYer: 'Olduğunuz yer',
    sehirBaslik: 'Şəhərinizi seçin',
    sehirArayin: 'Şəhər axtarın',
    turkiye: 'Türkiyə',
    baskaUlke: 'Başqa ölkə',
    yontemNotu: 'Hesablama üsulunu sonra Parametrlər › Namaz vaxtları › Hesablama üsulu bölməsindən dəyişə bilərsiniz.',
    yontem: 'Hesablama üsulu: {yontem}',
  },
  seccade: {
    serin: 'Canamazınızı sərin',
    kible: 'Qiblə, telefonunuz cənuba baxanda',
  },
  haber: {
    soru: 'Vaxt daxil olanda və çıxmazdan əvvəl xəbər verək.',
    verin: 'Bildirişlərə icazə verin',
    simdiDegil: 'Hələlik keçin',
    vermeyecegiz: 'Bildirişlər bağlıdır',
  },
  duzey: {
    dinleyin: 'Qulaq asın',
  },
  dugme: {
    konumBulunuyor: 'Məkan müəyyən edilir',
    konumumuBulun: 'Məkanımı tapın',
    sehrimiKendimSecerim: 'Şəhərimi özüm seçəcəyəm',
  },
  kayitHatasi: 'Parametrlər yadda saxlanılmadı. Yenidən cəhd edin.',
};
