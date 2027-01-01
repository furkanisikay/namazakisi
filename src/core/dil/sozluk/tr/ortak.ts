/** Birden çok ekranın paylaştığı metinler. */
export const ortak = {
  devamEdin: 'Devam edin',
  vazgecin: 'Vazgeçin',
  kapatin: 'Kapatın',
  ayarlariAcin: 'Ayarları açın',
  simdilikGecin: 'Şimdilik geçin',
  tekrarDeneyin: 'Tekrar deneyin',
  evet: 'Evet',
  hayir: 'Hayır',
  ayrintilariAcar: 'Ayrıntıları açar',
  /** Telefonun izin penceresinden önceki kart (`components/izin`): iş, tek cümle. */
  izin: {
    devam: 'Devam',
    kart: {
      bildirim: { baslik: 'Vakit girince haberiniz olsun', cumle: 'Vakit girince ve çıkmadan önce bildirim göndeririz.' },
      konum: { baslik: 'Vakitler bulunduğunuz yere göre', cumle: 'Vakitleri ve kıbleyi bulmak için konumunuz kullanılır.' },
      // `cami` ve `yol` aynı izni ister: Google, uygulama kapalıyken konumu kullanan BÜTÜN işlerin aynı ekranda yazmasını ister.
      cami: {
        baslik: 'Camiye girince telefonunuz sussun',
        cumle: 'Camiye girdiğinizi ve şehir değiştirdiğinizi anlamak için konumunuz uygulama kapalıyken de kullanılır.',
      },
      yol: {
        baslik: 'Yolda vakitler sizinle değişsin',
        cumle: 'Camiye girdiğinizi ve şehir değiştirdiğinizi anlamak için konumunuz uygulama kapalıyken de kullanılır.',
      },
      dnd: { baslik: 'Namazda telefonunuz sussun', cumle: 'Sessize alıp namazdan sonra geri açmak için Rahatsız Etmeyin erişimi gerekir.' },
      kible: { baslik: 'Kıbleyi etrafınızda görün', cumle: 'Kamerayı gezdirince Kâbe işareti belirir. Görüntü kaydedilmez.' },
      qr: { baslik: 'Ekrandaki kodu okutun', cumle: 'Kamera yalnız kodu okumak için açılır.' },
      yerelAg: { baslik: 'Cihazınıza bağlanalım', cumle: 'Telefonunuz aynı Wi‑Fi’deki cihazınıza bağlanır.' },
      takvim: { baslik: 'Toplantınız namazın üstüne gelmesin', cumle: 'Takviminize bakar, vakti kaplayan işi önceden haber veririz.' },
      takvimEkle: { baslik: 'Vakitleri takvime ekleyin', cumle: 'Seçtiğiniz vakitler takviminize eklenir. Kendi etkinliklerinize dokunulmaz.' },
      alarm: { baslik: 'Uyandırma tam vaktinde çalsın', cumle: 'Alarm izni kapalıyken uyandırma geç gelebilir.' },
      tamEkran: { baslik: 'Alarm kilit ekranında da görünsün', cumle: 'Telefon kilitliyken ekranı açıp alarmı gösterir.' },
      sayac: { baslik: 'Kalan süre hep gözünüzün önünde', cumle: 'Sayaç durum çubuğunda canlı ilerler.' },
    },
    /** Ayar sayfasında dokunulacak satırın adı (telefonun kendi yazısı). `…Ios` iPhone'daki adı. */
    ayar: {
      bildirim: 'Bildirimlere izin ver',
      kullanirken: 'Uygulamayı kullanırken izin ver',
      herZaman: 'Her zaman izin ver',
      dnd: 'Rahatsız Etmeyin’e izin ver',
      takvim: 'İzin ver',
      izinler: 'İzinler',
      takvimIos: 'Tam Erişim',
      alarm: 'Alarm kurmaya izin ver',
      alarmIos: 'Alarmlar',
      tamEkran: 'Tam ekran bildirime izin ver',
      sayac: 'Canlı bildirimlere izin ver',
    },
  },
  /** Uygulamanın adı; her dilde aynı (marka). */
  marka: 'Namaz Akışı',
} as const;
