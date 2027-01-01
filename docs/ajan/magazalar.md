# Öbür mağazalar ve Google hizmeti olmayan telefonlar

Ne zaman okunur: Huawei AppGallery, Samsung Galaxy Store gibi Google Play dışı bir mağazaya gönderirken; konum, bölge izleme ya da `play-services-*` kullanan native koda dokunurken.

## Tek paket
- **Öbür mağazalara GitHub Release APK'sı gider (yayın anahtarıyla imzalı).** GitHub, Huawei, Samsung ve Xiaomi kurulumları aynı imzayı taşır, aralarında güncellenir. Google Play kendi anahtarıyla yeniden imzalar: Play ile öbürleri arasında geçen kişi uygulamayı kaldırıp kurar, önce yedek almalıdır.
- **Öbür mağazadan kurulanda uygulama APK önermez:** `PlayStoreGuncellemeModulu.DIGER_MAGAZALAR` → `baska_magaza` → `GuncellemeServisi` kaynak listesi boş, Hakkında'da güncelleme satırı yok, "Mağazada değerlendirin" `market://` ile o mağazayı açar. AppGallery kuralı 3.12 mağaza dışı güncellemeyi yasaklar. Yeni mağazaya çıkarken yükleyici paket adını listeye ekle. Nöbetçi: `GuncellemeServisi.test.ts`.

## Google hizmeti yoksa
- **Tek ayrım "Google hizmeti yok" (`SERVICE_MISSING`/`DISABLED`/`INVALID`)**; eski ya da güncellenen Play Hizmetleri eski yolda kalır. Google'lı telefonda davranış değişmez. HMS kitaplığı eklenmez: tescilli bağımlılıktır, sistemin `LocationManager`'ı bütün Google'sız telefonlarda çalışır.
- **expo-location yaması** (`patches/`, `SystemLocation.kt`): tek ölçüm, son konum ve şehir takibi bölgesi `LocationManager`'dan. Sistem bölgesi dışarıdayken kurulursa çıkış bildirmez; yama son konuma bakıp olayı kendisi üretir. Yamanın APK'ya girmesi için paket `buildFromSource` listesinde olmalı ([expo-sdk-ve-bagimliliklar](expo-sdk-ve-bagimliliklar.md)).
- **Camideyim** geofence yerine `CamiYoklayici` + saf `YoklamaKarari`: yalnız vakit penceresinde, uzaklığa göre 3–15 dakikada bir tek alarmla ölçer, sonucu geofence olaylarıyla aynı yollara verir. `addProximityAlert` burada kullanılmaz: Android 12+ arka planda yarım saatte bir bakar, camiye girişi kaçırır. Nöbetçi: `YoklamaKarariTest`. Şehir takibi cami listesini yenileyince içinde olunan cami listeden düşebilir; bilinen ama listede olmayan yer çıkış sayılır.
- Kendiliğinden gizlenenler: Google Drive eşitleme, Wear OS saat bağlantısı. Harita (MapLibre) ve TV eşleştirme Google'a bağlı değildir.
- **Deneme:** `android-ekran-goruntuleri.yml` `tur: googlesuz` (AOSP `default` imajı): kurulumda konum, uygulama kapalıyken şehir değişimi, camiye giriş ve çıkış. Yeni bir `play-services-*` kullanımı eklenince yeniden koşulur. Gerçek Huawei telefonda doğrulanmadı.

## Mağaza şartları
- **Huawei AppGallery:** kişi hesabı açılır; kimlik + banka belgesi, ad Latin harfleriyle. Gizlilik adresi, yaş anketi ve arka plan konumunun gerekçesi istenir. Kurallar: https://developer.huawei.com/consumer/en/doc/50140
- **Huawei gönderimi:** `huawei-magaza.yml` sürümün GitHub APK'sını ve notunu taslağa yazar; `incelemeye` işaretlenirse incelemeye de gider. Elle başlar: her birleştirme sürüm kestiği için kendiliğinden gönderim bağlanmaz. Gizli değerler `HUAWEI_CLIENT_ID`, `HUAWEI_CLIENT_SECRET`, `HUAWEI_APP_ID` (kayıttan sonra, AppGallery Connect API istemcisinden). Uygulama kaydını ve ilk gönderimi API yapamaz. Gerçek hesapla denenmedi. Nöbetçi: `huaweiGonder.test.ts`.
- **Samsung Galaxy Store:** ücretsiz uygulama için de ticari satıcı statüsü ister; kişiye verilip verilmediği belgelerde çelişkili.
- **Amazon Appstore** telefonlarda kapandı (Ağustos 2025), yalnız Fire TV ve tablet. **RuStore** ve **vivo** kişi kabul etmiyor. **F-Droid** `play-services-*` içeren paketi almaz, ayrı derleme çeşidi gerekir. **IzzyOnDroid** boyut sınırı (~30 MB) yüzünden uygun değil.
