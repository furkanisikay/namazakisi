/**
 * Rekât sayma. "{n}. rekât", "{n} rekât", "Yolculuk namazı" rehber sözlüğünden gelir.
 * `{kildim}` = `vakit.eylem.kildim` (düğmenin kendi adı).
 */
export const rekat = {
  baslik: 'Rekât sayma',
  ozet: 'Telefon cebinizdeyken her rekâtta, o rekâtın sayısı kadar titrer',
  /** Düğme, kısayol kutusu ve bildirim başlığı: kısa. */
  say: 'Rekât say',
  /** Bitirir; rehberdeki “Durdur” çoğu dilde “duraklat” demektir. */
  durdur: 'Durdur',
  cebe: 'Telefonu cebinize koyup namaza durun',
  bekliyor: 'Namaza durmanız bekleniyor',
  sor: 'Eksik ya da fazla sayılmış olabilir. Namazınız tamamsa “{kildim}”a dokunun',
  /** Kişi her namazda sorulmasını istedi; sayım tamdır. */
  sorTamam: 'Namazınız bittiyse “{kildim}”a dokunun',
  /** Yalnız iPhone: sayma başlarken not, durunca bildirim. */
  kilit: 'Ekranı kilitlemeyin, cebinizde kendiliğinden kararır. Uygulamadan çıkınca sayma durur',
  oto: 'Kendiliğinden başlasın',
  /** iPhone kendiliğinden başlatamaz. */
  otoIos: 'Alıştığınız saatte hatırlatsın',
  otoYok: 'Birkaç gün namazdan sonra “{kildim}”a dokunun, saatinizi öğrenince başlar',
  sunnet: 'Sünnetler de sayılsın',
  zaman: 'Ne zaman titresin?',
  her: 'Her rekâtta',
  fazla: 'Yalnız fazla rekâtta',
  fazlaOzet: 'Fazla rekâta kalkarsanız uyarır',
  /** Hareketli örneğin üstünde. */
  ornek: 'Örnek',
  /** `{vakitler}`: virgülle ayrılmış vakit adları. */
  haric: '{vakitler} hariç',
  yalniz: 'Yalnız {vakitler}',
  alisilan: 'Alıştığınız saatte',
  ayrinti: 'Ayrıntılı ayarlar',
  ayrintiOzet: 'Vakitler, titreşim gücü',
  /** Vaktin ilk ekrandan ayrılmış seçimi var; "Ayrı: İkindi". */
  ayri: 'Ayrı',
  kendi: 'Kendiliğinden, {saat}',
  hatirlatir: 'Hatırlatır, {saat}',
  siz: 'Siz başlatırsınız',
  ortak: 'Bütün vakitlerde',
  guc: 'Titreşim gücü',
  orta: 'Orta',
  guclu: 'Güçlü',
  cihaz: 'Hangisi saysın?',
  bitince: 'Namaz bitince',
  kildimOlsun: 'Kılındı olsun',
  sorsun: 'Size sorsun',
  hangi: 'Hangi namazlar sayılsın?',
  hep: '{rekat}, hep sayılır',
  sonra: 'Vakit girdikten sonra',
  ayni: 'Öbür vakitlerle aynı olsun',
  gizlilik: 'Hareketleriniz kaydedilmez, telefonunuzdan çıkmaz. Sayaç yanılabilir',
  algilayiciYok: 'Bu telefonda sayma için gereken algılayıcı yok',
};
