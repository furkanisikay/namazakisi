/** İlk kurulum (`screens/KurulumSihirbaziSayfasi`): iki soru, serilen seccade. */
export const kurulum = {
  konum: {
    soru: 'Kıbleniz ne tarafta, vakitleriniz kaçta?',
    gizlilik: 'Konumunuz sunucularımıza gönderilmez, üçüncü taraflarla paylaşılmaz.',
    izinYok: 'Konum izni verilmedi.',
    izinKapali: 'Konum izni kapalı. Ayarlardan açabilir ya da şehir seçebilirsiniz.',
    bulunamadi: 'Konumunuz bulunamadı. Şehrinizi seçin.',
    izinOkunamadi: 'Konum izni okunamadı. Şehrinizi seçin.',
    bulunduguYer: 'Bulunduğunuz yer',
    sehirBaslik: 'Şehrinizi seçin',
    sehirArayin: 'Şehir arayın',
    turkiye: 'Türkiye',
    baskaUlke: 'Başka bir ülke',
    yontemNotu: "Hesap yöntemini sonra Ayarlar › Namaz vakitleri › Hesap yöntemi'nden değiştirebilirsiniz.",
    yontem: 'Hesap yöntemi: {yontem}',
  },
  seccade: {
    serin: 'Seccadenizi serin',
    /** Pusula yokken (şehir listeden seçildiyse, sensör yoksa) çizimin neye göre olduğunu söyler. */
    kible: 'Telefonunuzu güneye çevirince kıble bu yönde',
  },
  haber: {
    soru: 'Vakit girince ve çıkmadan önce haber verelim mi?',
    verin: 'Haber verin',
    simdiDegil: 'Şimdi değil',
    vermeyecegiz: 'Haber vermeyeceğiz.',
  },
  duzey: {
    dinleyin: 'Dinleyin',
  },
  dugme: {
    konumBulunuyor: 'Konum bulunuyor',
    konumumuBulun: 'Konumumu bulun',
    sehrimiKendimSecerim: 'Şehrimi kendim seçeceğim',
  },
  kayitHatasi: 'Ayarlar kaydedilemedi. Tekrar deneyin.',
} as const;
