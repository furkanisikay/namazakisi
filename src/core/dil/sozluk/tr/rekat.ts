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
  /** Yalnız iPhone: sayma başlarken not, durunca bildirim. */
  kilit: 'Ekranı kilitlemeyin, cebinizde kendiliğinden kararır. Uygulamadan çıkınca sayma durur',
  oto: 'Alıştığınız saatte kendiliğinden başlasın',
  /** iPhone kendiliğinden başlatamaz. */
  otoIos: 'Alıştığınız saatte hatırlatsın',
  otoYok: 'Birkaç gün namazdan sonra “{kildim}”a dokunun, saatinizi öğrenince başlar',
  yanilinca: 'Yalnız fazla rekâtta titresin',
  sunnet: 'Sünnetleri de kılıyorum',
  gizlilik: 'Hareketleriniz kaydedilmez, telefonunuzdan çıkmaz. Sayaç yanılabilir',
  algilayiciYok: 'Bu telefonda sayma için gereken algılayıcı yok',
};
