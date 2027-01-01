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
    onceki: 'Önceki',
    sonraki: 'Sonraki',
    /** Başlık tarihi: "Cumartesi, 24 Ekim". */
    tarih: '{gunAdi}, {gun} {ay}',
    /** Önceki günler listesi: "22 Eki". */
    kisaTarih: '{gun} {ay}',
    metniPaylasin: 'Metni paylaşın',
    paylasilamadi: 'Paylaşım bu cihazda açılamadı.',
    gorselPaylasin: 'Görsel paylaşın',
    /** Paylaşım görselindeki küçük logo (anahtar). */
    logoGoster: 'Namaz Akışı logosu',
    arapcaSigmiyor: 'Arapçası bu görsele sığmıyor.',
    hikayeNotu: 'Instagram, WhatsApp ve Facebook hikâyelerine tam oturur.',
    dun: 'Dün',
    mealYok: 'Bu dilde meal henüz yok; Arapça metin gösteriliyor.',
    tanzilBaglanti: 'Arapça metin: Tanzil Projesi (tanzil.net)',
  },
  /** Ayetin değişme sıklığı (`core/icerik/gununAyeti.ts`); saatler `sure.saat`, vakitler `cami.herVakitBaslik`. */
  siklik: {
    gunluk: 'Günde bir',
    iosNot:
      'Widget kendiliğinden değişir. Duvar kâğıdı da gün içinde değişsin isterseniz Kestirmeler\'e istediğiniz saatlerde ek otomasyonlar ekleyebilirsiniz.',
  },
  /** Ayetin yanında bilgi (`core/icerik/gununBilgisi.ts`): seçim adları, soru kalıbı, widget ve ana sayfa. */
  bilgi: {
    baslik: 'Bunu biliyor muydunuz?',
    /** `{soz}` = namazda söylenen ("Semiallâhü limen hamideh"). */
    neDemek: '“{soz}” ne demek?',
    cevap: 'Cevabı görün',
    ayet: 'Ayet',
    bilgi: 'Bilgi',
    ikisi: 'İkisi',
    sirayla: 'Sırayla',
  },
  ayar: {
    widgetEkleyin: 'Ana ekrana widget ekleyin',
    widgetEkleyinAciklama: 'Ana ekranda boş bir yere uzun basın, Widget’lar, Namaz Akışı, Günün ayeti',
    widgetEkleyinAciklamaIos: 'Ana ekranda boş bir yere uzun basın, Düzenle, Widget ekle, Namaz Akışı',
    widgetEkleDugme: 'Ana ekrana ekleyin',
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
  /** Duvar kâğıdı görünümü: ayet ekranı ve düzenleyici. */
  duvar: {
    duzenleyin: 'Görünümü düzenleyin',
    uygulayin: 'Uygulayın',
    kaydedildi: 'Görünüm kaydedildi',
    sekmeler: { yazi: 'Yazı', sus: 'Süs' },
    foto: 'Fotoğraf',
    vakteUysun: 'Vakte uysun',
    vakteUysunAciklama: 'Zemin gün içinde o anki vaktin göğüne geçer.',
    vakteUysunAndroid: 'Her vakit girdiğinde yeniden çizilir.',
    vakteUysunIos:
      'Gök gün içinde de değişsin isterseniz gün doğumu ve gün batımına birer otomasyon daha ekleyin.',
    fotografiniz: 'Fotoğrafınız',
    fotoIpucu: 'Kaydırıp iki parmakla yaklaştırın',
    degistirin: 'Değiştirin',
    karartma: 'Karartma',
    bulaniklik: 'Bulanıklık',
    okunurluk: 'Okunurluk',
    okunurlukAciklama: 'Yazı rengi ve karartma fotoğrafa göre ayarlanır.',
    fotoKaydedilemedi: 'Fotoğraf kaydedilemedi. Başka bir fotoğraf deneyin.',
    fotoAktarilamadi: 'Fotoğraf Kestirmeler görseline aktarılamadı. Uygulamayı güncelledikten sonra fotoğrafı yeniden seçin.',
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
      adimIos: 'Duvar kâğıdının ayarlanması için kestirmeyi bir kez çalıştırın.',
      adimGoruntu: 'Bildirimleri temizleyin, telefonu kilitleyin ve kilit ekranının ekran görüntüsünü alın.',
      adimSecin: 'Uygulamaya dönün ve bu görüntüyü seçin.',
      goruntuSecin: 'Görüntüyü seçin',
      sonuc: {
        tamam: 'Saat alanı ölçüldü; kesikli alan güncellendi.',
        uyusmadi:
          'Bu görüntü son uygulanan duvar kâğıdıyla eşleşmedi. Duvar kâğıdını uyguladıktan sonra alınmış bir kilit ekranı görüntüsü seçin.',
        bulunamadi: 'Görüntüde saat bulunamadı; kenarları elle ayarlayabilirsiniz.',
        referansYokAndroid: 'Önce ayarlardan duvar kâğıdını açıp uygulayın; ölçüm son uygulanan görselle yapılır.',
        referansYokIos: 'Önce Kestirmeler ile duvar kâğıdını bir kez uygulayın.',
        okunamadi: 'Görüntü okunamadı. Kilit ekranının tam ekran görüntüsünü seçin.',
      },
    },
  },
  /** "Günün ayeti" ekranı: ayet duvar kâğıdının üstünde okunur, her şey alttaki paneldedir. */
  ekran: {
    /** Okuma künyesi: "İsrâ suresi, 30. ayet". Türkçe dışında `kisaKunye` ile aynı biçim ("Quran 17:30"). */
    uzunKunye: '{sure} suresi, {ref}. ayet',
    vakteUyar: 'Vakte uyar',
    kilitte: 'Kilit ekranında da dursun',
    herGunImsakta: 'Her gün imsakta yenilenir',
    yenilenir: 'Kendiliğinden yenilenir',
    birKezKurulur: 'Kestirmeler ile bir kez kurulur',
    digerleri: 'Widget ve diğerleri',
    siklikBaslik: 'Ne gelsin, ne zaman gelsin',
    saatBasi: 'Saat başı',
    /** `{sure}` = `sure.saat` ("3 saat"). */
    arayla: '{sure} arayla',
    /** `{an}` = "İmsak 06:48" ya da "18:00". */
    siradaki: 'Sıradaki: {an}',
    seyrek: 'Seyrek',
    sik: 'Sık',
    paylasBaslik: 'Ayeti paylaşın',
    hikayede: 'Hikâyede paylaşın',
    baskaArkaPlan: 'Başka arka plan seçin',
    degisti: 'Duvar kâğıdınız değişti',
    durdu: 'Duvar kâğıdı artık yenilenmeyecek',
    surukleyin: 'Yazıyı sürükleyin',
    tumAyarlar: 'Tüm ayarlar',
    kurun: 'Kilit ekranına kurun',
    nasilDuracak: 'Nasıl duracak',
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
  /** iPhone: uygulama duvar kâğıdını kendisi değiştiremez, Kestirmeler otomasyonu değiştirir. */
  ios: {
    /** Uygulamanın Kestirmeler'deki işlem adı (lproj ile aynı; nöbetçi `kestirmeAdlari.test.ts`). */
    eylemAdi: 'Günün ayeti görseli',
    adim1: 'İmsaktan sonraki bir saati seçin (örneğin 07:30)',
    adim2: 'Bu iki işlemi sırayla ekleyin',
    adim3: 'Duvar kâğıdı işlemindeki oka dokunun, bu seçeneği kapatıp onaylayın',
    kisayollariAcin: "Kestirmeler'i açın",
    gorseliKaydedin: 'Bugünün görselini kaydedin',
  },
} as const;
