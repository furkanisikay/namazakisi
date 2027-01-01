---
title: Gizlilik Politikası — Namaz Akışı
---

# Gizlilik Politikası — Namaz Akışı

**Son güncelleme:** 1 Ocak 2027

Namaz Akışı, hiçbir kişisel verinizi toplamaz, saklamaz veya üçüncü taraflarla
paylaşmaz. Uygulamayı kullanmak için hesap açmanız gerekmez.

## Kısaca

- Verileriniz **yalnızca telefonunuzda** tutulur (iPhone'unuzu yedeklerseniz kendi yedeğinizde, yeni Android telefonunuza aktarırsanız orada, isteğe bağlı cihazlar arası eşitlemeyi açarsanız şifreli olarak kendi bulut hesabınızda da durur).
- Reklam, izleme (tracking) ve analitik **yoktur**.
- Uygulama namaz vakitlerini **internetsiz** hesaplar.
- Kaynak kodları herkese açıktır; bu politikada yazanları kodda doğrulayabilirsiniz:
  <https://github.com/furkanisikay/namazakisi>

## Uygulamanın eriştiği bilgiler

### Konum

Namaz vakitleri bulunduğunuz yerin enlem ve boylamından hesaplanır. Konumunuz:

- yalnızca bu hesap için kullanılır,
- telefonunuzun içinde saklanır ve **geliştiriciye ulaşmaz**; bizim bir sunucumuz yoktur,
- bulunduğunuz yerin adı (ilçe ve şehir) uygulamayla gelen haritadan **telefonunuzun
  içinde** bulunur; bunun için internet kullanılmaz. (Güncellenmemiş eski sürümler bu
  adı telefonun konum hizmetinden alır: Android'de Google, iPhone'da Apple. Uygulamayı
  güncellediğinizde bu adım kalkar.)
- Wear OS saat uygulamasını kullanıyorsanız, saatteki kıble pusulası için
  **yaklaşık** konumunuz (yaklaşık 11 km hassasiyetle yuvarlanmış enlem ve boylam)
  telefonunuzdan **yalnızca kendi saatinize**, Google'ın Wear OS veri eşitlemesiyle
  aktarılır (cihazlar Bluetooth ile bağlı değilken bu eşitleme Google'ın altyapısı
  üzerinden geçebilir); geliştiriciye ulaşmaz, saat konum izni istemez ve bu bilgi
  saatten de hiçbir yere gönderilmez,
- Apple Watch uygulamasını kullanıyorsanız, saatinize konumunuz **gönderilmez**;
  yalnızca hesaplanmış vakit saatleri, kıldığınız vakitler ve konumunuzun adı
  (ilçe/şehir) Apple'ın iPhone ile Apple Watch arasındaki eşitlemesiyle **yalnızca
  kendi saatinize** gider ve geliştiriciye ulaşmaz,
- Camideyim'i kullanıyorsanız, camide olduğunuz bilgisi (caminin adı, durumun bitiş
  saati ve "Camide misiniz?" sorusu) ile Namaz modunun bitiş saati de aynı yolla
  **yalnızca kendi saatinize** gider; saatten verdiğiniz cevap ("Burası cami değil")
  yalnız telefonunuza döner. Bu bilgiler de geliştiriciye ulaşmaz,
- Android Auto'yu kullanıyorsanız, araç ekranındaki yakındaki camiler listesi
  telefonunuzun son bilinen konumundan **telefonunuzun içinde** hesaplanır (cami verisi
  uygulamayla birlikte gelir, internet gerekmez); aracınızın ekranına yalnızca vakit
  bilgisi, cami adları, mesafeleri ve harita için cami konumları gider. Bir camiye
  dokunup yol tarifi isterseniz o caminin konumu aracınızda seçili navigasyon
  uygulamasına (ör. Google Haritalar) iletilir; oradan sonrası o uygulamanın gizlilik
  koşullarına tabidir. Uygulama araçta konum izni istemez,
- dilerseniz hiç verilmeyebilir: konumu kapatıp şehrinizi elle seçebilirsiniz.

Konum izni vermezseniz uygulama çalışmaya devam eder.

### Takvim

Takvim izni yalnızca aşağıdaki iki özellikten birini siz açtığınızda istenir:

- **Namaz vakitlerini takvime ekleme:** izin yalnızca uygulamanın kendi namaz
  etkinliklerini oluşturmak ve silmek için kullanılır.
- **Takvim çakışması uyarısı** (varsayılan kapalı): açarken ekranda ayrıca
  onayınız alınır. Takviminizdeki etkinliklerin başlangıç ve bitiş saatleri,
  "tüm gün" ve "meşgul" bilgisi bir namaz vaktiyle çakışıp çakışmadığını
  anlamak için **yalnızca telefonunuzda** okunur. Etkinlik adı, siz ayrıca
  açmadıkça bildirimde kullanılmaz. Adı göstermeyi açarsanız ad, bildirimin bir
  parçası olarak kilit ekranında ve bildirimleri aynalayan saat, bileklik ya da
  benzeri uygulamalarda da görünebilir; bu uygulamaların bildirimleri nasıl
  işlediği kendi gizlilik koşullarına bağlıdır. Uyarıyı sesli anons ya da
  gerçek alarm olarak duymayı seçerseniz anons yalnızca vakti söyler ("Takviminizdeki
  bir etkinlik öğle vaktine denk geliyor") ve alarm ekranı yalnızca vakti ve
  saatleri gösterir: etkinlik adı, ayar açık olsa bile, sesli anonsa ve alarm
  ekranına **hiçbir zaman** girmez. Anons sesi telefonunuzda üretilir.

Her iki durumda da takvim bilgileriniz **saklanmaz, yedeğe girmez ve hiçbir
yere gönderilmez**; uygulama bu bilgileri toplamaz ve kimseyle paylaşmaz.

### Bildirimler

Namaz vakti hatırlatmaları telefonunuzda oluşturulur ve telefonunuzda gösterilir.
Uzaktan bildirim (push) gönderilmez; bunun için bir sunucu ya da cihaz kimliği
kullanılmaz.

### Hareket ve pusula sensörleri

Kıble pusulası (telefonda ve Wear OS saatte), yönü göstermek için cihazın pusula
ve hareket sensörlerini kullanır. Bu veri anlık olarak ekranda kullanılır, kaydedilmez.

Rekât sayma (telefonda ve Wear OS saatte), kıyam, rükû ve secdeyi ayırt etmek için
hareket sensörünü kullanır. Siz başlattığınızda, isteğe bağlı kendiliğinden başlama
açıksa alıştığınız namaz saatinde çalışır; çalıştığı sürece bildirimi durur ve namaz
bitince kapanır. Ölçümler cihazınızın belleğinde işlenip silinir. Kayıtta yalnız namazın
başlangıç saati kalır.

### Kamera

Kıble ekranının isteğe bağlı **Kamera** görünümü, Kâbe yönünü kamera görüntüsünün
üzerinde gösterir. Kamera izni yalnızca bu görünümü açtığınızda istenir. Görüntü
yalnızca ekranda gösterilir; fotoğraf ya da video **kaydedilmez**, telefonunuzdan
çıkmaz ve hiçbir yere gönderilmez. İzni vermezseniz kıble pusulası kamerasız çalışır.

Aynı izin, **Televizyonda gösterin** sayfasında televizyonunuzun ekranındaki kare kodu
okumak için de kullanılır. Kod telefonunuzun içinde çözülür; görüntü kaydedilmez ve hiçbir
yere gönderilmez.

### Televizyona konum aktarma (isteğe bağlı)

Evdeki Android TV'de vakitleri sizin konumunuza göre göstermek için telefonunuzun
konumunu (koordinat ve "Kadıköy, İstanbul" gibi yer adı) **evinizin Wi-Fi ağı içinde,
doğrudan televizyona** gönderebilirsiniz. Bu aktarım yalnızca siz televizyondaki kodu
okuttuğunuzda yapılır; arada sunucu yoktur, hesap açılmaz, veri internete çıkmaz.
Televizyon uygulaması yalnızca eşleştirme ekranı açıkken ve yalnızca evinizin yerel
ağında dinler, her seferinde yeni bir tek kullanımlık anahtar kullanır. Wi-Fi
kullanmak istemezseniz televizyona 7 haneli bir kodu kumandayla girebilirsiniz; bu yolda
hiçbir ağ kullanılmaz. iPhone ilk aktarımda "yerel ağ" izni sorar.

### Hutbede telefon hatırlatması (yalnız Android)

Camideyim açıksa ve cuma günü camideyseniz, hutbe sırasında telefonun elinizde kullanılıp
kullanılmadığına bakılır: ekran açık mı, telefon cepte mi, kıpırdıyor mu. Hangi uygulamayı
kullandığınız ve ekranda ne olduğu **okunmaz**; bu bilgiler saklanmaz, telefonunuzdan çıkmaz.

## İnternet kullanımı

Uygulama namaz vakitleri için internete **ihtiyaç duymaz**. İnternet yalnızca şu
durumlarda ve yalnızca bilgi **indirmek** için kullanılır:

1. **Güncelleme kontrolü (yalnız Android):** Yeni sürüm olup olmadığı sorulur.
   iOS'ta güncellemeler App Store üzerinden gelir; uygulama böyle bir istek yapmaz.
2. **Cami haritası:** Camideyim'deki haritayı açtığınızda harita görselleri, açık
   kaynaklı harita hizmeti OpenFreeMap'ten (`tiles.openfreemap.org`) indirilir. Her
   harita uygulamasında olduğu gibi ekranda baktığınız bölgenin görselleri istenir.
   Harita ayarlı konumunuzda açıldığı için hizmet, hangi mahalleye bakıldığını
   görebilir. Tam konumunuz, adınız ve cami bilgileriniz gönderilmez. Haritayı
   açmazsanız bu indirme de olmaz.
3. **Kur'an kaydı:** Namaz rehberinde "Sesli" açıkken okunan âyetlerin hafız kaydı
   `cdn.islamic.network` adresinden bir kez indirilir, sonra telefonunuzdan çalar.
   İstekte yalnızca kaydın numarası yer alır; size ait hiçbir bilgi gönderilmez.
   Sesli okumayı açmazsanız bu indirme de olmaz.
4. **Cuma hutbesi:** Diyanet İşleri Başkanlığı'nın haftalık hutbesi `cdn.jsdelivr.net`
   adresinden haftada bir indirilir, sonra internetsiz okunur. "Dinleyin" düğmesine basarsanız
   ses dosyası Diyanet'in sitesinden (`dinhizmetleri.diyanet.gov.tr`) iner. İki istekte de size
   ait hiçbir bilgi gönderilmez. Hutbeyi kapatırsanız bu indirmeler olmaz.

## Verilerinizin saklanması

Namaz kayıtlarınız, kaza defteriniz, seriniz, rozetleriniz ve tüm ayarlarınız
telefonunuzun kendi depolama alanında tutulur. Uygulamayı silmeniz bu verileri de
siler.

**iPhone yedeği:** iPhone'unuzu iCloud'a ya da bilgisayarınıza yedekliyorsanız
uygulamadaki kayıtlarınız ve ayarlarınız da (seçtiğiniz konum dahil) bu yedeğe
girer; telefon değiştirince geri gelirler. Yedek sizin Apple hesabınızda ya da
bilgisayarınızda durur, geliştirici göremez. İstemiyorsanız iPhone'unuzun iCloud
yedekleme ayarlarından Namaz Akışı'nı kapatabilirsiniz.

**Yeni Android telefona geçiş:** Yeni telefonunuzu kurarken "verileri aktar" adımını
seçerseniz uygulamadaki kayıtlarınız ve ayarlarınız da (seçtiğiniz konum dahil) eski
telefonunuzdan yenisine geçer. Aktarımı telefonunuz yapar; uygulamanın verileri
Android'in bulut yedeğine girmez.

**Yedekleme:** Verilerinizi bir yedek dosyasına aktarıp başka bir cihaza
taşıyabilirsiniz. Bu dosya siz nereye kaydederseniz oraya gider; uygulama onu
hiçbir yere yüklemez. Dosya bozulmaya karşı korunur ancak parola içermez ve
herkesin okuyabileceği bir anahtarla kodlanır; dosyayı ele geçiren biri içeriğini
okuyabilir. Bu yüzden onu yalnız güvendiğiniz bir yerde saklayın.

## Cihazlar arası eşitleme (isteğe bağlı)

Bu özellik **varsayılan olarak kapalıdır** ve yalnızca uygulamanın o sürümünde bir
eşitleme hizmeti etkinse görünür. Siz açarsanız:

- Namaz kayıtlarınız, kaza defteriniz, rozetleriniz ve bonus puanınız **sizin kendi**
  bulut hesabınıza (Android'de Google Drive'ın uygulamaya özel gizli klasörü
  `appDataFolder`, iPhone'da iCloud) yazılır. Bizim bir sunucumuz yoktur; veriler
  bize hiç gelmez.
- Veriler telefonunuzdan çıkmadan önce **yalnızca sizin bildiğiniz bir parolayla**
  şifrelenir (uçtan uca şifreleme). Ne biz ne de bulut hizmeti içeriği okuyabilir.
- Ayarlarınız ve **konumunuz eşitlenmez**; her cihazda ayrı kalır.
- Google Drive'da uygulama yalnızca kendi gizli klasörüne erişir (`drive.appdata`
  izni); diğer dosyalarınızı göremez. Google hesabınız telefonunuzdaki Google Play
  hizmetlerinin onay ekranıyla bağlanır; uygulama Google parolanızı görmez ve izni
  Google hesap ayarlarınızdan istediğiniz an geri alabilirsiniz.
- Parolanız yalnızca o cihazın güvenli anahtar deposunda tutulur ve yedeklere girmez.
  Parolanızı unutursanız buluttaki veri **kurtarılamaz**; cihazlarınızdaki kayıtlar
  yerinde kalır.
- Eşitlemeyi istediğiniz an kapatabilir, buluttaki eşitleme verisini de
  silebilirsiniz.

## Sorun bildirme

**Yardım > Bize yazın** sayfasından istek ya da sorun iletebilirsiniz. Bu tümüyle
isteğe bağlıdır ve şöyle çalışır:

- Gönderilecek her parça **önce ekranda size gösterilir**; istemediğinizi çıkarırsınız.
- Mektupta yazdıklarınız, uygulama sürümü ve telefonunuzun modeli bulunur. Sorun
  bildirirken teknik kayıt da eklenir. **Namaz, kaza ve puan kayıtlarınız yer almaz.**
- Konumunuz teknik kayıtta gizlenir. Şehriniz yalnızca vakit sorunu bildirirken ve siz
  eklerseniz yazılır.
- Mektup, telefonunuzun kendi e-posta uygulamasıyla gider. Otomatik gönderim yoktur.
- Mektubunuzu isteğinizi karşılamak ve size cevap yazmak için kullanırız. İstek ya da
  sorunun özeti; adınız, e-posta adresiniz ve teknik kaydınız çıkarılarak GitHub'daki
  iş listemize yazılır.
- GitHub'da yazmayı seçerseniz orada yazdığınızı herkes görür.

Uygulama kendiliğinden kapanırsa nedeni **yalnızca telefonunuzda** tutulur (son beş
kayıt). Sonraki açılışta iletmek isteyip istemediğiniz sorulur; siz göndermedikçe
telefonunuzdan çıkmaz.

## Çocuklar

Uygulama her yaştan kullanıcıya uygundur ve kimseden kişisel bilgi toplamadığı
için çocuklardan da veri toplamaz.

## Değişiklikler

Bu politika değişirse bu sayfadaki "Son güncelleme" tarihi yenilenir. Değişiklik
geçmişi, kaynak kodlarıyla birlikte herkese açık olarak izlenebilir.

## İletişim

Soru ve talepleriniz için: **support@furkanisikay.com**

Hata bildirimi ve öneri için:
<https://github.com/furkanisikay/namazakisi/issues>
