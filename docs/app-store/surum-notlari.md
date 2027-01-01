# Sürüm notları ("Yenilikler")

Mağazadaki "Bu sürümdeki yenilikler" metninin **tek doğru kaynağı**. Play'e
`gh workflow run play-magaza.yml -f mod=uretime-al -f surum=X.Y.Z` bu dosyadaki
`#### X.Y.Z` bloğunu yazar; saat (Wear OS) sürümü iç testteyse `#### X.Y.Z (saat)` bloğuyla
aynı edit'te `wear:production`'a alınır. Mağazaya elle yazılan not repoda iz bırakmaz ve bir
sonraki sürümde üslup kayar.

**Kurallar**
- Play sınırı **500 karakter** (betik aşımı reddeder).
- Not, **üretimdeki önceki sürümden** bu yana kullanıcının fark edeceği her şeyi
  kapsar; ara sürümler (iç test) kullanıcıya hiç ulaşmadığı için atlanmaz.
- Yalnız o platformda görünen değişiklikler. iOS'a özgü düzeltmeler Play notuna,
  Android'e özgü özellikler (widget, akıllı konum takibi) App Store notuna girmez.
- Araç, CI ve belge değişiklikleri girmez.
- Tireyle başlayan kısa maddeler, kibar "siz" dili. Em/en tire yok, "X değil Y"
  kalıbı yok, dolgu zarf yok.

## Google Play

Dil başına not: Türkçe `#### X.Y.Z`, İngilizce `#### X.Y.Z [en-US]` (saat için `#### X.Y.Z (saat) [en-US]`). İngilizce not, varsayılan kayıt dili İngilizce olduğundan kendi notu olmayan dillerde gösterilir; yazılmazsa betik yalnız Türkçeyi gönderir.

#### 0.104.0

Üretimdeki önceki sürüm 0.73.0 (0.102.0 Google incelemesindeyken yerini buna bırakır); not 0.74.0 ile 0.104.0 arasını kapsar.

Play kodu: 1798809940,1798810578

```
- Sık kaçan vakit için yol önerir: sabah alarmı, sesli okuma.
- Namaz rehberi: bütün namazlar sesli ve üç boyutlu.
- Haftanın cuma hutbesi telefonunuzda, internetsiz okunur.
- Oruç günlerinizi seçin, sizi sahura kaldıralım.
- İşaretlemeyi unuttuğunuz vakti ertesi gün öğleye kadar işaretleyin.
- Cemaatle kıldıysanız "Kıldım"ı basılı tutun.
- Kaza Defteri kazaların biteceği günü gösterir.
- Günün ayeti ve kısa bilgiler için üç widget.
- İlk kurulum kısaldı.
- Televizyon ekranları yenilendi.
```

#### 0.104.0 [en-US]

```
- Often miss a prayer? Get a suggestion, such as a Fajr alarm.
- Prayer guide: every prayer in 3D with audio.
- Read the weekly Friday sermon offline.
- Pick your fasting days and we wake you for suhoor.
- Forgot to mark a prayer? You have until Dhuhr the next day.
- Prayed in congregation? Hold "I've prayed".
- The Qada log shows the day you will finish.
- Three widgets for the verse of the day and short facts.
- Shorter first setup.
- The TV app has a new look.
```

#### 0.104.0 (saat)

Play kodu: 1798809939

```
- Saat ekranları yeni tasarımıyla geldi.
- Hatırlatma, uyandırma, kıble ve "Kıldım" düzeltildi.
```

#### 0.104.0 (saat) [en-US]

```
- New design for the watch screens.
- Fixes for reminders, wake-up, qibla and "I've prayed".
```

#### 0.102.0

Üretimdeki önceki sürüm 0.73.0; not 0.74.0 ile 0.102.0 arasını kapsar. iPhone'a özgü bildirimler girmez. Alt kattaki mescidi tanıma (0.102.0), dünya kutuları (0.93.0) ve Bize yazın sınıra sığmadığı için girmedi.

Play kodu: 1798768385,1798769006

```
- Sık kaçan vakit için yol önerir: sabah alarmı, sesli okuma.
- Namaz rehberi: bütün namazlar sesli ve üç boyutlu.
- Haftanın cuma hutbesi telefonunuzda, internetsiz okunur.
- Oruç günlerinizi seçin, sizi sahura kaldıralım.
- İşaretlemeyi unuttuğunuz vakti ertesi gün öğleye kadar işaretleyin.
- Cemaatle kıldıysanız "Kıldım"ı basılı tutun.
- Kaza Defteri kazaların biteceği günü gösterir.
- Günün ayeti ve kısa bilgiler için üç widget.
- Televizyon ekranları yenilendi.
```

#### 0.102.0 [en-US]

```
- Often miss a prayer? Get a suggestion, such as a Fajr alarm.
- Prayer guide: every prayer in 3D with audio.
- Read the weekly Friday sermon offline.
- Pick your fasting days and we wake you for suhoor.
- Forgot to mark a prayer? You have until Dhuhr the next day.
- Prayed in congregation? Hold "I've prayed".
- The Qada log shows the day you will finish.
- Three widgets for the verse of the day and short facts.
- The TV app has a new look.
```

#### 0.102.0 (saat)

Play kodu: 1798768384

```
- Saat ekranları yeni tasarımıyla geldi.
- Hatırlatma, uyandırma, kıble ve "Kıldım" düzeltildi.
```

#### 0.102.0 (saat) [en-US]

```
- New design for the watch screens.
- Fixes for reminders, wake-up, qibla and "I've prayed".
```

#### 0.95.0

Üretimdeki önceki sürüm 0.73.0; not 0.74.0 ile 0.95.0 arasını kapsar. iPhone'a özgü geri sayımlar girmez. Saat uygulamasının kodu bu arada değişmedi. Bayram, teravih, teşrik (0.82.0) ve geçmiş aylar (0.75.0) sınıra sığmadığı için girmedi.

Play kodu: 1798581698,1798582346

```
- Sık kaçan vakit için yol önerir: sabah alarmı, sesli okuma.
- Namaz rehberi: bütün namazlar sesli ve üç boyutlu.
- Ana ekrana yeni kutular: vakit dünyada nerede, size ne kadar var.
- Bildirimler vaktin gökyüzüyle gelir.
- Oruç günlerinizi seçin, sizi sahura kaldıralım.
- İşaretlemeyi unuttuğunuz vakti ertesi gün öğleye kadar işaretleyin.
- Cemaatle kıldıysanız "Kıldım"ı basılı tutun.
- Kaza Defteri kazaların biteceği günü gösterir.
- Günün ayetini kendi fotoğrafınızla paylaşın.
```

#### 0.95.0 [en-US]

```
- Often miss a prayer? Get a suggestion, such as a Fajr alarm.
- Prayer guide: every prayer in 3D with audio.
- New home screen widgets: where in the world the prayer time is now.
- Notifications with the sky of each prayer.
- Pick your fasting days and we wake you for suhoor.
- Forgot to mark a prayer? You have until Dhuhr the next day.
- Prayed in congregation? Hold "I've prayed".
- The Qada log shows the day you will finish.
- Share the verse of the day with your own photo.
```

#### 0.95.0 (saat)

Play kodu: 1798581697

```
- Telefon uygulamasıyla aynı sürüme geçti.
```

#### 0.95.0 (saat) [en-US]

```
- Now on the same version as the phone app.
```

#### 0.72.1

Üretimdeki önceki sürüm 0.70.1; not 0.71.0 ile 0.72.1 arasını kapsar. iPhone bildirim sesi iOS'a özgü olduğu için girmedi.

```
- Uygulama artık 78 dilde; dilinizi Ayarlar'dan seçin. Arapça, Urduca, Farsça gibi diller sağdan sola gösterilir.
- Dünyanın her yerinde doğru vakit: ülkenize göre hesap yöntemi ve dünya şehirleri.
- Günün ayeti: her gün değişen ayet ve meali ana ekranda widget, isterseniz kilit ekranında duvar kâğıdı.
- Duvar kâğıdını siz düzenleyin: vakte göre gökyüzü, kendi fotoğrafınız, yazı tipi ve süs.
- Telefon, tablet ve TV arasında daha güvenilir eşitleme.
- Güvenlik ve kararlılık iyileştirmeleri.
```

#### 0.72.1 [en-US]

```
- The app now speaks 78 languages, including right-to-left ones like Arabic, Urdu and Persian.
- Accurate prayer times worldwide, with your country's calculation method.
- Verse of the day: a daily verse and its translation as a home screen widget or lock screen wallpaper.
- Design your wallpaper: a sky that follows prayer times, your own photo, font and ornament.
- More reliable sync between phone, tablet and TV.
- Security and stability improvements.
```

#### 0.72.1 (saat)

```
- Saat uygulaması artık 78 dilde.
- Uzun dillerde başlıklar ekrana sığacak şekilde küçülür.
- Kararlılık iyileştirmeleri.
```

#### 0.72.1 (saat) [en-US]

```
- The watch app now speaks 78 languages.
- In longer languages, headings shrink to fit the screen.
- Stability improvements.
```

#### 0.70.1

Üretimdeki önceki sürüm 0.45.0 (telefon, TV ve saat); not 0.46.0 ile 0.70.1 arasını kapsar. TV paketi telefon sürümünün içindedir, aynı notu taşır. Android Auto Play'de açık olmadığı için girmedi; iOS'a özgü düzeltmeler girmez.

```
- "Kıldım" dediğinizde dua; cuma, kandil, bayram ve Ramazan'da günün selamı.
- Hatırlatmalar sadeleşti: vakit başına Hafif, Normal ya da Yoğun; gece sessiz saatler. "Ertele" kaldırıldı.
- Kıble: gecikmesiz pusula, 3B kadran ve kamerada yere çizilen Kâbe yolu.
- Bildirim sesi olarak kendi ses dosyanızı seçin.
- Tablet ve katlanabilir ekranlar için geniş düzen.
- Telefon ile tablet arasında "Kıldım" eşitlemesi; TV'ye kare kodla konum gönderin.
- Pil ve veri tasarrufuna uyumlu eşitleme.
```

#### 0.70.1 (saat)

Wear OS kanalı (`wear:production`) için; `uretime-al` aynı edit'te yazar.

```
- Kalan süre saat ve dakikayla yazılıyor; yeni Bugün kutucuğu.
- Kıble pusulası yumuşak dönüyor ve yönü bir bakışta söylüyor.
- Tesbihat yuvarlak ve kare ekranlarda taşmıyor; taç ters çevrilince sayım geri alınır.
- Sessiz uyandırmada yalnız "Kıldım" ve "Kapat" var.
- "Kıldım" dediğinizde dua.
```

#### 0.45.0

Üretimdeki önceki sürüm 0.30.1 (0.42.0 incelemedeyken yerine geçti); not 0.31.0 ile 0.45.0 arasını kapsar.

```
- Daha sade tasarım: Bugün, Kıble, Kaza, İlerleme ve Ayarlar sekmeleri; 5 adımlı kurulum.
- Tüm hatırlatmalar tek sayfada: cuma, camiye gitme, yatış, toplantı, nafile. Sesli okuma metnini siz yazın.
- Namazda sessiz: camide ve namaz vakitlerinde telefonunuz sessize alınır.
- Wear OS saat uygulaması ve Android TV vakit panosu.
- Kaza Defteri yenilendi. Cihazlar arası şifreli eşitleme (Google Drive).
- Widget ve hızlı ayardan tek dokunuşla "Kıldım".
```

#### 0.42.0

Üretimdeki önceki sürüm 0.30.1; not 0.31.0 ile 0.42.0 arasını kapsar.

```
- Wear OS saat uygulaması: vakitler, kalan süre, kıble ve tesbihat bileğinizde. Android TV için vakit panosu.
- Cuma, camiye gitme, yatış ve toplantı hatırlatmaları. Sesli okuma metnini siz yazın.
- Nafile namaz vakitleri ve isteğe bağlı gerçek alarm.
- Camideyim: camide telefonunuz sessize alınır.
- Kaza Defteri yenilendi.
- Widget ve hızlı ayardan tek dokunuşla "Kıldım".
- Hatırlatmaları özel günlerde durdurun.
- Sade görünüm.
```

#### 0.30.1

Üretimdeki önceki sürüm 0.28.2; not 0.28.3 ile 0.30.1 arasını kapsar.

```
- Ana ekranda her vaktin giriş saati yazıyor; kıldığınız vakitler bir zincirle birbirine bağlanıyor.
- Seyahatte ilçeniz ya da şehriniz değişince sessiz bir bildirim gelir. Konum Ayarları'ndan kapatabilirsiniz.
- Ekran okuyucu düğmelerin adını ve durumunu okuyor.
- Hata ekranı ve bazı düğmeler daha okunaklı.
- Paylaştığınız hata kayıtlarında konumunuz gizleniyor.
- Yazım ve metin hataları giderildi.
```

#### 0.28.2

Üretimdeki önceki sürüm 0.24.0; not 0.25.0 ile 0.28.2 arasını kapsar.

```
- Hatırlatmalar vakit girer girmez de başlayabilir; zaman şeridi uyarı saatlerini gösterir.
- Hatırlatmalara titreşim ekleyebilirsiniz.
- Uzun vakitlerde ilk uyarıyı daha erken kurabilirsiniz.
- Cuma hatırlatmasını tekrarlatabilirsiniz.
- Seri günü ertesi imsakta biter; namaz eksikse bitmeden geri sayım bildirimi gelir.
- 7 günü aşan bir seri koparsa 2 günde kurtarabilirsiniz.
- Konumunuzu tek dokunuşla yenileyebilirsiniz.
- Çift sesli anons, seri ve tarih yazımı hataları giderildi.
```

#### 0.24.0

Kayıt için (üretimdeki not, mağazadan okundu).

```
- Namaz Muhafızı artık sesli anons yapıyor: vakit çıkmadan önce kalan süreyi söylüyor.
- Her vakit için ayrı ayar: bildirim, sesli anons, ikisi ya da kapalı. Sesi siz seçin.
- Cuma hatırlatması: vakit girmeden önce uyarır.
- Şifreli yedekleme ve yeni cihaza aktarım.
- Seri sekmesi: her gün bir yıldız, beş ışın beş vakit.
- Ayarlarda arama ve kurulum sağlığı.
- Konum takibi pil dostu oldu, kalıcı bildirim yok.
- Kullanılmayan izinler kaldırıldı.
- Puan ve bildirim hataları giderildi.
```

## App Store

Öteki dillerin notu `docs/app-store/app-store-kayitlari/<dil>.json > whatsNew` alanındadır (o sürüm için yazılır; `scripts/app-store-surum.js diller` yazar).

#### 0.104.0

Yayındaki önceki sürüm 0.73.0; not 0.74.0 ile 0.104.0 arasını kapsar (0.87.0 ve 0.95.0 kullanıcıya ulaşmadı). Android'e özgü kat algılama ve hutbede telefon hatırlatması girmez. Cuma hutbesi öteki dillerin notunda yok.

```
- Bir vakti sık kaçırıyorsanız işinize yarayacak bir özellik önerir: sabah için alarm, duyulmayan hatırlatma için sesli okuma.
- Namaz rehberi: bütün namazları niyetten selama üç boyutlu figürle, sesli olarak izleyin.
- Bildirimler vaktin gökyüzüyle gelir, "Kıldım"a bildirimden basabilirsiniz.
- Camiden çıkınca "Kıldınız mı?" diye sorar.
- Haftanın cuma hutbesi internetsiz okunur.
- Oruç günlerinizi seçin, sizi sahura kaldıralım.
- İşaretlemeyi unuttuğunuz vakti ertesi gün öğleye kadar işaretleyebilirsiniz, seriniz bozulmaz.
- Cemaatle kıldıysanız düğmeyi basılı tutun.
- Kaza Defteri kazalarınızın biteceği günü gösterir.
- Ana ekrana yeni kutular: vakit dünyada nerede, günün ayeti ve kısa bilgiler.
- Apple Watch ekranları yenilendi.
- Eski sürümde aldığınız yedek dosyası bu sürümde açılmaz. Güncelledikten sonra yeni bir yedek alın.
```

#### 0.95.0

Yayındaki önceki sürüm 0.87.0; not 0.88.0 ile 0.95.0 arasını kapsar. iPhone'da duvar kâğıdı Kısayollar ile değiştiği için yeni sahneler girmedi. Öteki dillerin notu en büyük dört yeniliği anlatır.

```
- Bir vakti sık kaçırıyorsanız işinize yarayacak bir özellik önerir: sabah için alarm, duyulmayan hatırlatma için sesli okuma. Haftada en çok bir kez sorar.
- Kaza Defteri, kazalarınızın biteceği günü ve günde biraz fazla kılmanın ne kazandırdığını gösterir.
- Ana ekran için yeni kutular: vaktin dünyada nereye ulaştığını ve size ne kadar kaldığını görün.
- Başka şehre gittiğinizde sıradaki vaktin evinizdekinden ne kadar farklı olduğunu söyler, sahurda teheccüdü hatırlatır.
- Günün ayeti ne sıklıkta değişsin, siz seçin; ayeti kendi fotoğrafınızla hikâyede paylaşın.
- Namaz rehberinde tesbihatı da izleyin: figür tesbihle ya da parmaklarıyla sayar.
```

#### 0.87.0

Yayındaki önceki sürüm 0.73.0; not 0.74.0 ile 0.87.0 arasını kapsar. Android'e özgü Now Bar, Camideyim ve hareketli bildirimler girmez.

```
- Bildirimler yenilendi: yanında vaktin gökyüzü durur. Basılı tutunca kart açılır, asıl haber büyük yazılır.
- Namaz rehberi: bütün namazları niyetten selama üç boyutlu figürle, sesli olarak izleyin.
- Oruç günlerinizi seçin, sizi sahura kaldıralım; iftara kalan süre kilit ekranında görünsün.
- Bayram namazı, teravih ve teşrik tekbiri günü gelince ana ekranda.
- Cemaatle kıldıysanız düğmeyi basılı tutun, öyle işaretlensin.
- İşaretlemeyi unuttuğunuz vakti ertesi gün öğle girene kadar işaretleyebilirsiniz; seriniz bozulmaz.
- Çok sayıda hatırlatma açıkken en yakın olanların gelmemesi düzeltildi.
```

#### 0.72.1

Yayındaki önceki sürüm 0.70.1; not 0.71.0 ile 0.72.1 arasını kapsar. Android'e özgü Google Drive girmez; iPhone'da duvar kâğıdı Kısayollar ile yapılır.

```
- Uygulama artık 78 dilde; dilinizi Ayarlar'dan seçin. Arapça, Urduca, Farsça gibi diller sağdan sola gösterilir.
- Dünyanın her yerinde doğru vakit: ülkenize göre hesap yöntemi ve dünya şehirleri.
- Günün ayeti: her gün değişen ayet ve meali ana ekran ve kilit ekranı widget'ında. Kısayollar ile kilit ekranınızın duvar kâğıdı da yapabilirsiniz.
- Hatırlatma sesini uygulamanın seslerinden seçin ya da kendi ses dosyanızı ekleyin.
- Güvenlik ve kararlılık iyileştirmeleri.
```

#### 0.70.1

Yayındaki önceki sürüm 0.41.1 (0.53.1 arka plan ses kipi yüzünden reddedildi, 0.70.1 bunu giderir, kullanıcıya ulaşmadı); not ikisinin arasındaki her şeyi kapsar. Kaynak: `YeniOzellikler.ts` iOS duyuruları ve CHANGELOG. iCloud eşitlemesi iOS'ta duyurulmadığı için girmedi; Android'e özgü özellikler (kendi ses dosyası, Google Drive eşitlemesi, Wear OS, widget dışı Android yüzeyleri) girmez.

```
- Yeni sade tasarım: Bugün, Kıble, Kaza, İlerleme ve Ayarlar sekmeleri, 5 adımlı kurulum.
- Namazı işaretlediğinizde düğme "Allah kabul etsin" der; sabah ve yatsıda kısa bir selam görürsünüz.
- Ana ekran ve kilit ekranı widget'ları; şu anki vaktin geri sayımı canlı etkinlik olarak kilit ekranında.
- Kontrol Merkezi ve Kısayollar'dan "Kıldım" diyebilirsiniz.
- Apple Watch uygulaması: kalan süre, günün vakitleri, "Kıldım", kıble, tesbihat ve bilekte sessiz uyandırma.
- Camide sessiz: Namaz odağını bir kez kurun; camiye varınca iPhone sessize geçer, ayrılınca eski hâline döner.
- Kıble: kamerada yere çizilen yol sizi Kâbe yönüne götürür.
- iPad desteği; telefonunuzla tabletiniz ev Wi-Fi ağında birbirine "Kıldım" bilgisini iletir.
- Evdeki Android TV'ye konumunuzu kare kodla gönderin, vakitler büyük ekranda görünsün.
```

#### 0.53.1

Yayındaki önceki sürüm 0.41.1. Bu build'de iPhone widget'ları, canlı etkinlik ve Apple Watch ilk kez açık. iCloud eşitlemesi kapalı olduğu için nota girmedi; Android'e özgü özellikler (Camideyim, Namaz modu, otomasyon) girmez.

```
- Yeni sade tasarım: Bugün, Kıble, Kaza, İlerleme ve Ayarlar sekmeleri, 5 adımlı kurulum.
- Ana ekranda "Kıldım" düğmesi dokununca "Kılındı"ya dönüşür; yanlış işaretlediyseniz aynı yerden geri alırsınız.
- Ana ekran ve kilit ekranı widget'ları; şu anki vaktin geri sayımı canlı etkinlik olarak kilit ekranında.
- Apple Watch uygulaması: vakitler, kalan süre, "Kıldım", tesbihat sayacı ve kadran komplikasyonları.
- Kıble: gecikmeden açılan pusula, kamerayla Kâbe yönünü gösteren görünüm ve telefonu dikleştirince yatan 3B kadran.
- Hatırlatmalar sadeleşti: özetler simgelerle, adımlar zaman çizelgesi gibi, her adımda "Telefonunuz böyle uyaracak" önizlemesi.
- Daha az bildirim: hazır düzeyler vakit başına 1, 3 ya da 5 uyarı; isterseniz her vakit için ayrı seçebilirsiniz.
- Gece sessiz saatler: gece uyarı gelmez, yatsı hatırlatması sessizlikten önce gelir.
- Gün tamamlandıysa gün sonu hatırlatması gelmez.
- Hatırlatmalardaki "Ertele" düğmesi kaldırıldı; vakit geçmeden kılmanız için hatırlatmalar sırayla gelir.
```

#### 0.41.1

Yayındaki önceki sürüm 0.30.1. Ana ekran widget'ı, canlı etkinlik ve Apple Watch
bu build'de kapalı (bayrak arkasında) olduğu için nota girmedi; Android'e özgü
özellikler (Camideyim, Namaz modu, otomasyon, widget) de girmez. Gerçek alarm
yalnız iOS 26 ve sonrasında çalıştığı için öyle yazıldı.

```
- Her vakit için kendi hatırlatma akışınızı kurabilirsiniz: 1 ile 6 arası hatırlatma, her biri için bildirim ya da sesli anons.
- iOS 26 ve sonrasında seçtiğiniz hatırlatma adımı gerçek bir alarm olarak çalabilir.
- Cuma namazı, camiye zamanında yetişme ve yatmadan önce hatırlatma eklendi.
- Takviminizdeki bir toplantı vaktin sonuna denk gelirse önceden haber veriyoruz. Takviminiz yalnız telefonunuzda okunur.
- Kuşluk, evvâbîn ve teheccüd vakitleri ana ekranda; dilerseniz hatırlatma da alırsınız.
- Tüm hatırlatmalar aynı düzenle tek ekranda.
- Sade görünüm: yalnız şu anki vakit, kalan süre ve büyük bir "Kıldım" düğmesi.
- Siri'ye sıradaki namazı sorabilir, kıldığınız vakti sesinizle işaretleyebilir, Odak'ta hatırlatmaları sessize alabilirsiniz.
- Kaza defteri her eklemeyi ve kılınanı ayrı satır olarak saklar; kaza borcunuz varsa her farzdan sonra bir kaza önerilir.
- Özel gün modunda hatırlatmalar da durur.
- Yolculukta ikamet yerinizden yaklaşık 90 km uzaklaşınca bilgi kartı görünür.
- Bildirim sınırına yaklaştığınızda sizi önceden uyarıyoruz.
```

#### 0.30.1

Yayındaki önceki sürüm 0.28.2 (ilk App Store sürümü). Konum değişikliği bildirimi Android'e özgü olduğu için yok.

```
- Ana ekranda her vaktin giriş saati yazıyor; kıldığınız vakitler bir zincirle birbirine bağlanıyor.
- "Konumunuz güncellendi" gibi kısa mesajlar iPhone'da da görünüyor.
- VoiceOver düğmelerin adını ve durumunu okuyor.
- Hata ekranı ve bazı düğmeler daha okunaklı.
- Paylaştığınız hata kayıtlarında konumunuz gizleniyor.
- Yazım ve metin hataları giderildi.
```
