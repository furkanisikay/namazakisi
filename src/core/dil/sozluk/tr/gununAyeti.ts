/**
 * Günün ayeti: widget, sayfa, ayar, duvar kâğıdı. Metinler W6 tasarım tuvalinden (sahip onaylı).
 * Büyük harfli başlıklar sabit yazılır (`toUpperCase` YASAK).
 */
export const gununAyeti = {
  baslik: 'Günün ayeti',
  /** Widget ve duvar kâğıdı üst etiketi. */
  etiket: 'GÜNÜN AYETİ',
  /** Kısa künye: "İnşirâh 94:6" (Türkçede `{sure}` sûre adı, diğer dillerde `kuran`). */
  kisaKunye: '{sure} {ref}',
  kuran: "Kur'an",
  /** Meal kaynağı: "Rowwad, QuranEnc 1.0.4". */
  mealKaynagi: '{yayimci}, QuranEnc {surum}',
  /** Sayfadaki tam künye. */
  sayfaKunye: "Kur'an {ref} · Meal: {yayimci}, QuranEnc {surum} · Arapça metin: Tanzil Projesi",
  /** Duvar kâğıdında Arapça açıkken künye eki. */
  arapcaKaynagi: 'Arapça: Tanzil',
  sigmiyor: 'Bugünün ayeti bu boyuta sığmıyor. Okumak için dokunun.',
  acin: 'Açın',
  sayfa: {
    /** Başlık tarihi: "Cumartesi, 24 Ekim". */
    tarih: '{gunAdi}, {gun} {ay}',
    /** Önceki günler listesi: "22 Eki". */
    kisaTarih: '{gun} {ay}',
    metniPaylasin: 'Metni paylaşın',
    paylasilamadi: 'Paylaşım bu cihazda açılamadı.',
    gorselPaylasin: 'Görsel paylaşın',
    /** Paylaşım görselindeki küçük logo (anahtar). */
    logoGoster: 'Namaz Akışı logosu',
    hikayeNotu: 'Instagram, WhatsApp ve Facebook hikâyelerine tam oturur.',
    widgetVeDuvar: 'Widget ve duvar kâğıdı',
    widgetVeDuvarAciklama: 'Ana ekrana ekleyin, kilit ekranında görün',
    oncekiGunler: 'Önceki günler',
    dun: 'Dün',
    kaynakNotu: "Mealler QuranEnc'ten değiştirilmeden alınır ve yeni sürüm çıktıkça güncellenir.",
    mealYok: 'Bu dilde meal henüz yok; Arapça metin gösteriliyor.',
    tanzilBaglanti: 'Arapça metin: Tanzil Projesi (tanzil.net)',
  },
  /** Ayetin değişme sıklığı (`core/icerik/gununAyeti.ts`); saatler `sure.saat`, vakitler `cami.herVakitBaslik`. */
  siklik: {
    baslik: 'Ayet ne sıklıkta değişsin',
    gunluk: 'Günde bir',
    oncekiler: 'Önceki ayetler',
    iosNot:
      'Widget kendiliğinden değişir. Duvar kâğıdı da gün içinde değişsin isterseniz Kısayollar\'a istediğiniz saatlerde ek otomasyonlar ekleyebilirsiniz.',
  },
  ayar: {
    widgetBolum: 'Widget',
    widgetEkleyin: 'Ana ekrana widget ekleyin',
    widgetEkleyinAciklama: 'Ana ekranda boş bir yere uzun basın, Widget’lar, Namaz Akışı, Günün ayeti',
    widgetEkleyinAciklamaIos: 'Ana ekranda boş bir yere uzun basın, Düzenle, Widget ekle, Namaz Akışı',
    widgetEkleDugme: 'Ana ekrana ekleyin',
    duvarBolum: 'Duvar kâğıdı',
    duvarAnahtar: 'Kendiliğinden değişsin',
    duvarAcikOzet: 'Açık · her gün imsakta yenilenir',
    duvarKapaliOzet: 'Kapalı',
    yer: 'Nerede',
    yerler: { kilit: 'Kilit ekranı', ana: 'Ana ekran', ikisi: 'İkisi' },
    zemin: 'Zemin',
    zeminler: { gece: 'Gece', kagit: 'Kâğıt', palet: 'Palet' },
    arapca: 'Arapça metni de gösterin',
    arapcaNot: 'Bazı âlimler, ekranında ayet görünen telefonla lavaboya girilmemesini tavsiye eder.',
    kapatNotu: 'Kapatırsanız son görsel ekranda kalır; önceki duvar kâğıdınızı galeriden kendiniz seçersiniz.',
    kullanilamiyor: 'Kullanılamıyor',
    engelli: 'Bu cihazda duvar kâğıdını değiştirme izni kapalı (iş ya da okul yönetimi). Ayarı bu yüzden açamıyorsunuz.',
    yazilamadi: 'Bugünün görseli yerleştirilemedi. Uygulamayı açtığınızda yeniden denenir.',
    yerlestirildi: 'Duvar kâğıdı yerleştirildi',
    onizlemeErisim: 'Bugünün duvar kâğıdı önizlemesi',
  },
  /** Duvar kâğıdı görünümü: ayar kartı, hazır görünümler ve düzenleyici (taslak 2). */
  duvar: {
    kartAciklama: 'Her gün imsakta yeni ayet.',
    kartVakteUyar: 'Zemin gün boyu vakte uyar.',
    duzenleyin: 'Görünümü düzenleyin',
    hazirBaslik: 'Hazır görünümler',
    hazirAciklama: 'Bir dokunuşla başlayın, sonra düzenleyin.',
    uygulayin: 'Uygulayın',
    kaydedildi: 'Görünüm kaydedildi',
    sekmeler: { yazi: 'Yazı', sus: 'Süs' },
    foto: 'Fotoğraf',
    vakteUysun: 'Vakte uysun',
    vakteUysunAciklama: 'Zemin gün içinde o anki vaktin göğüne geçer.',
    vakteUysunAndroid: 'Her vakit girdiğinde yeniden çizilir.',
    vakteUysunIos:
      '"Vakte uysun" açıksa Kısayollar\'a gün doğumu ve gün batımı gibi saatlerde ek otomasyonlar ekleyebilirsiniz; zemin gün içinde değişir.',
    fotografiniz: 'Fotoğrafınız',
    fotoIpucu: 'Kaydırıp iki parmakla yaklaştırın',
    degistirin: 'Değiştirin',
    karartma: 'Karartma',
    bulaniklik: 'Bulanıklık',
    okunurluk: 'Okunurluk',
    okunurlukAciklama: 'Yazı rengi ve karartma fotoğrafa göre ayarlanır.',
    fotoKaydedilemedi: 'Fotoğraf kaydedilemedi. Başka bir fotoğraf deneyin.',
    fotoAktarilamadi: 'Fotoğraf Kısayollar görseline aktarılamadı. Uygulamayı güncelledikten sonra fotoğrafı yeniden seçin.',
    yaziTipleri: { klasik: 'Klasik', zarif: 'Zarif', sade: 'Sade' },
    boyut: 'Boyut',
    hiza: 'Hizalama',
    hizalar: { bas: 'Başa hizalayın', orta: 'Ortalayın', son: 'Sona hizalayın' },
    susler: { mihrap: 'Mihrap', yildiz: 'Yıldız', girih: 'Girih', yok: 'Yok' },
    belirginlik: 'Belirginlik',
    saat: 'Saat',
    yaziErisim: 'Ayet yazısı. Taşımak için sürükleyin, boyutunu iki parmakla değiştirin.',
    duzenlenenEkran: 'Düzenlenen ekran',
    /** Düzenleyici > Yazı: kilit ekranında saatin kapladığı alan (ölçüm ya da elle ayar). */
    saatAlani: {
      baslik: 'Kilit ekranındaki saat',
      tahmini: 'Tahmini konum',
      olculdu: 'Bu telefonda ölçüldü',
      elleAyarlandi: 'Elle ayarlandı',
      olcun: 'Kilit ekranımı ölçün',
      elle: 'Elle ayarlayın',
      varsayilan: 'Varsayılana dönün',
      ipucu: 'Kesikli alanın kenarlarını saatinize göre sürükleyin.',
      ustKenar: 'Saat alanının üst kenarı',
      altKenar: 'Saat alanının alt kenarı',
      olcumBaslik: 'Saatin yerini ölçün',
      olcumAciklama: 'Saatin yeri kilit ekranınızın görüntüsünden bulunur. Görüntü saklanmaz.',
      adimAndroid: 'Duvar kâğıdını açın ve "Uygulayın" ile uygulayın.',
      adimIos: 'Duvar kâğıdının ayarlanması için kısayolu bir kez çalıştırın.',
      adimGoruntu: 'Bildirimleri temizleyin, telefonu kilitleyin ve kilit ekranının ekran görüntüsünü alın.',
      adimSecin: 'Uygulamaya dönün ve bu görüntüyü seçin.',
      goruntuSecin: 'Görüntüyü seçin',
      sonuc: {
        tamam: 'Saat alanı ölçüldü; kesikli alan güncellendi.',
        uyusmadi:
          'Bu görüntü son uygulanan duvar kâğıdıyla eşleşmedi. Duvar kâğıdını uyguladıktan sonra alınmış bir kilit ekranı görüntüsü seçin.',
        bulunamadi: 'Görüntüde saat bulunamadı; kenarları elle ayarlayabilirsiniz.',
        referansYokAndroid: 'Önce ayarlardan duvar kâğıdını açıp uygulayın; ölçüm son uygulanan görselle yapılır.',
        referansYokIos: 'Önce Kısayollar ile duvar kâğıdını bir kez uygulayın.',
        okunamadi: 'Görüntü okunamadı. Kilit ekranının tam ekran görüntüsünü seçin.',
      },
    },
  },
  /** Duvar kâğıdı anları (`core/icerik/duvarAnlari.ts`). `namazda` ve `camide` kilit ekranındaki durum yazısıdır ("sen"). */
  an: {
    namazda: 'Namazdasın',
    camide: 'Camidesin',
    baslik: 'Özel anlar',
    durumYazisi: 'Durum yazısı',
  },
  onay: {
    baslik: 'Duvar kâğıdınız değişecek',
    metin:
      'Her gün imsakta kilit ekranınıza günün ayeti gelir. Şu anki duvar kâğıdınızı uygulama saklayamaz: kapatırsanız onu galeriden kendiniz seçersiniz.',
    acin: 'Açın',
  },
  ios: {
    aciklama:
      "iPhone'da uygulamalar duvar kâğıdını kendisi değiştiremez. Kısayollar uygulaması bunu her sabah sizin yerinize yapabilir; kurulumu bir kez yaparsınız.",
    ucAdim: 'Üç adım',
    adim1:
      'Kısayollar uygulamasında yeni bir kısayol oluşturun. Önce "Günün ayeti görseli" eylemini, ardından duvar kâğıdı fotoğrafını ayarlayan eylemi ekleyin ("Duvar kâğıdı" diye aratın).',
    kisayollariAcin: "Kısayollar'ı açın",
    adim2: "Kısayollar'da Otomasyon sekmesinde yeni bir Günün Saati otomasyonu açın ve imsaktan sonraki bir saat seçin (örneğin 07:30).",
    adim3: "Hemen Çalıştır'ı seçin ve eklediğiniz kısayolu bağlayın.",
    elle: 'Ya da elle',
    gorseliKaydedin: 'Bugünün görselini kaydedin',
    kaydetIpucu: "Açılan paylaşım menüsünden görseli Fotoğraflar'a kaydedebilirsiniz.",
    not: 'Otomasyon seçtiğiniz sabit saatte çalışır, imsak saatini izleyemez; imsaktan önce çalışırsa dünün ayetini koyar.',
  },
} as const;
