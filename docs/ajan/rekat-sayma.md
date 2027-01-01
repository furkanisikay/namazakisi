# Rekât sayma

Telefon cepte ya da saat bilekte: her rekâtta sayı kadar titreşim, namaz bitince kapanır, farz tamamsa vakit "Kıldım" olur.

## Harita
- Karar çekirdeği üç dilde aynıdır: `android/ortak/rekat/{RekatSayaci,RekatOturumu,RekatPlani}.kt` (telefon + Wear, iki Gradle kökü de derler) ↔ `modules/expo-siri-kisayollari/ios/RekatSayaci.swift` (iPhone + Apple Watch). İkisi de `android/ortak-test/resources/rekat-ornekleri.json` hareket kayıtlarında **aynı** sonucu vermeli. Nöbetçiler: `RekatSayaciTest.kt`, `test-rekat/main.swift` (CI `swift-cekirdek`).
- Uçlar: telefon `rekat/RekatTelefon.kt`, saat `saat/rekat/SaatRekat.kt`, iPhone `RekatTelefon.swift`, Apple Watch `targets/saat/RekatEkrani.swift`.
- Plan JS'te üretilir (`core/rekat/rekatPlani.ts`: seçimler, hazır metinler, izleme pencereleri), native'e yazılır; sayma JS uyurken de sürer. Saat aynı planı kendi yüküyle alır (`wearYuku.rekat`, gevşek alan: bozuksa yalnız sayma kapanır). Yeni metin plan `m` haritasına girer, native'e dize yazılmaz.
- Konum/vakit değişince `rekatPlaniniTazele` (`KonumDegisikligiServisi`, `App.tsx`, `ArkaplanGorevServisi` erken dönüşlerden önce).

## Sayma kuralları
- Ölçülen, iki durgun an arasındaki **yükseklik farkıdır** (dikey ivmenin çift integrali), telefonun açısı değil: cepte açı her pantolonda farklıdır. Açı yalnız iki secdeyi ve son oturuşu ayırmaya yarar.
- Bitiş: son oturuşun ilk oturuşa göre uzunluğu + kalkış, ya da telefonun cepten çıkması. **Sabit süreli "fazla rekât" eşiği KOYMA:** hızlı kılanda yanlış uyarı verdi.
- Eksik ya da fazla sayılan namaz ASLA kendiliğinden işaretlenmez, sorulur: iki telefonda sayfanın sahne kartı (`yuk().soru`), saatte ana ekran katmanı (`SaatRekat.soru`, `Katman.Rekat`), Android'de ve saatte ayrıca sessiz bildirim. Soru kalıcı yazılır (`RekatDeposu.soru`, iOS `rekat_soru`, üç saatte eskir): bellekte tutulursa süreç ölünce bildirime dokunan kişi hiçbir şey bulamaz. Vakit başka yerden işaretlenirse soru kalkar.
- Sayılıp işaretlenen vakit yarım saat boyunca sayfada duasıyla görünür (`yuk().kabul`, iki platformda da native bellekte): telefonu cepten çıkaran kişi sonucu bildirim aramadan görsün.
- Varsayılan yalnız farzdır; bu seçimde sünnetini de kılan kişinin ilk namazı farz sanılır → "Sünnetler de sayılsın" anahtarı.
- Sünnetler de sayılıyorken gelinen rekâtın yanında hangi namaz olduğu yazar (`sayimMetni`: Farz, Sünnet; farz dışında üç rekâtlı tek namaz vitirdir, vacip olduğu için "Sünnet" denmez).
- Seferî (farz 2 rekât) yalnız kişi yolculuktayken okunur ve görünür.
- **Ham hareket yazılmaz, gönderilmez, loglanmaz.** Kalıcı tek iz, Kıldım izindeki başlangıç anıdır (`kildimIzi`, kaynak `rekat-telefon` / `rekat-saat`).

## Ekran ve ayarlar
- İki sayfada `edges` alt boşluğu içermez, boşluk kaydırma içeriğindedir: alt menü güvenli alanı zaten taşır, ikisi birlikte içeriği menünün üstünde düz çizgiyle keser.
- İki kat: ilk ekran (kaydırmasız: sahne + düğme, "Ne zaman titresin?", üç satır) hemen değiştirip çıkana, `RekatAyrinti` vakit vakit düzenleyene. İlk ekrana yeni seçim ekleme; vakte özgü ya da seyrek olan ayrıntıya gider.
- **Vakitte yalnız dokunulan alan yazılır** (`vakitler[v]`), gerisi ilk ekranı izler; dokunulan alan ilk ekranla eşitlenirse `vakitAyariniDegistir` siler. İlk ekran değişince silme: titreşimi deneyip geri dönen kişi vakte özel seçimini kaybeder. "Ayrı" rozeti ve "İkindi hariç" `vakitFarki`'ndan gelir, kaydın varlığından değil. Okuyan her yer `etkinVakitAyari` kullanır, ham alanı okumaz.
- `sor`: tam sayım da işaretlenmez, sorulur (`soru.tam`); bu soruda "eksik olabilir" denmez.
- Sayım sürerken alttaki seçimler kilitlidir: cepteki dokunuş ayar değiştirmesin.

### Sahne
- `components/rekat/RekatSahnesi.tsx`; kareler 3B rehberin kişisinden (hareketin 146-194. kareleri, `assets/rekat/kalkis.webp` 7×7) ve ayakta duruştan (`durus.webp`). Örnek girişte ve titreşim seçilince bir kez oynar; çizgi sayısı ve süresi telefonun titreşimiyle aynıdır (`desen`: fazla rekâtta üç uzun). Kare sayfası açıkken ~16 MB tutar, yalnız örnek oynarken bağlıdır.
- Gerçek sayımda kişi ayakta durur: sayaç duruşu ekrana iletmez, uydurma hareket gösterme.
- Hareket kaydı CC BY 4.0'dır; atfı Hakkında sayfasındadır, kaldırma (nöbetçi `HakkindaSayfasi.test.tsx`).

## Kendiliğinden başlama
- Alışkanlık koçla ortaktır (`core/koc/aliskanlik.ts`), penceresi `core/rekat/aliskanlik.ts`tedir: vakit başına son 14 günde ≥5 kayıt ve orta %60'ın yayılımı ≤20 dk ise pencere açılır; yoksa kendiliğinden açılmaz (tahmin yok). Kişi vakti elle açarsa seçtiği dakikanın çevresinde açılır (`VARSAYILAN_OTO_DK`). Pencere 24-40 dk'dır, cuma öğlesinde ve özel günde kurulmaz.
- Android'de her an yalnız sıradaki pencerenin TAM alarmı kuruludur (arka planda ön plan servisi başlatma hakkı yalnız ondadır). Telefonda pencere yakınlık algılayıcısıyla (cepte mi) beklenir; namaza durulmadan 50 Hz ölçüm açılmaz.
- **Bekletmeliden canlıya geçişte ölçümü kapatıp açma:** canlı dinleyici önce açılır, eskisi kuyruğu boşalınca kapanır, çakışan örnek zaman damgasıyla atılır (`RekatOlcer.kipSec`, `OrnekEslestirici`). Kalkışa denk gelen 0,3-1,5 sn'lik boşluk ilk rekâtı yutuyor, farz sünnete karışıyordu.
- Açılmış pencerenin kaydı (`son_acilan`) cihaz saati geri alınınca ileride kalabilir; `RekatDeposu.sonAcilan` onu siler, yoksa sonraki pencereler sessizce atlanırdı.
- iPhone arka planda kendiliğinden başlatamaz: aynı pencereye bildirim kurulur (en çok 3; `rekat_hatirlat_…`), dokununca sayfa açılıp sayma başlar. Sayfanın `basla` parametresi yalnız boolean `true` ile çalışır (dış bağlantı dizedir, sayma başlatamaz).

## Camide
Yalnız Android (Camideyim iPhone'da yok). "Kendiliğinden başlasın"ın iki seçimi vardır, ikisi birlikte de açılabilir: `alisilan` ve `cami` (`BaslamaSecimi`). Yerin kendi kararı (`YerKaydi.rekat`, Camilerim'deki anahtar) genel seçimden önce gelir; dokunulmayan yer genel seçimi izler.
- **Bağlantı `CamiRekati.kanca`'dır** (uygulama `RekatCamide` ile doldurur, modül uygulamayı import etmez). Camiye giren hangi yoldan girerse girsin (geofence, hassas algılama, "Evet") `CamiDurumu.giris/bitir`den geçer; başka yere bağlama.
- Girişte saymaz, **bekler**; servis 1 sn sonraya kurulan tam alarmla açılır (arka planda ön plan servisi açma hakkı yalnız ondadır).
- **İşaret namaz bitince değil ÇIKIŞTA verilir** (`RekatDeposu.camiSonuc`, diskte; süreç ölse de kalır): yalnız farz seçiliyken önce kılınan sünnet farz sanılıp vakti namazdan önce işaretlerdi. Bu yüzden ilk tam sayımdan sonra bir kez daha beklenir (akşam hariç), yarım kalanda en çok üç kez. Tam sayım yarımı ezer. Eksikse "kıldınız mı?" sorusu sayıyla gelir; ayrı ikinci soru açma.
- **Camide tek bildirim vardır:** "Camidesiniz" aynı zamanda servisin ön plan bildirimidir. Sayı yazmaz, saymayı kapatınca yerinde kalır. "Saymayı kapat" o vakti kapatır, yeniden girilse de başlamaz.
- Camiyi tanımak dakikalar sürer, kişi namaza durmuş olabilir: izlemenin ilk 90 saniyesinde yere inildiyse o namazda susulur (`RekatOturumu.baslamisOlabilir`), çünkü kaçıncı rekât olduğu bilinemez. Telefon izleme başladıktan sonra cebe konduysa bu kural işlemez. Yalnız Kotlin'dedir.
- Cumada farzdan önce 4 rekât sünnet beklenir; yolcu imama uyduğu için plan `i` ile tam rekâtı taşır (`camideBolumler`).
- Saat seçili olsa da camide telefon sayar; o vakitte saatin kendi penceresi varsa telefon beklemez.
- Nöbetçiler: `RekatPlaniTest`, `RekatSayaciTest`, `BaslamaSecimi.test.tsx`. Uçtan uca: `akis_filtresi='^46-camide'`. Gerçek telefonda pil, cemaatte kılınan namazda sayı ve Rahatsız Etmeyin açıkken titreşim ÖLÇÜLMEDİ.

## Telefon ve saat aynı anda saymaz
Son başlayan sayar, öbürü sessizce bırakır ve "Kıldım" yazmaz. Yalnız **anlık** ileti kullanılır (Android `MessageClient` `/namazakisi/rekat/basladi|bitti`, Apple `sendMessage`): kuyruklu teslim bayat gelip sonraki sayımı durdururdu.

## Android
- Uygulamanın TEK ön plan servisi (`health` türü + `HIGH_SAMPLING_RATE_SENSORS`). Kilitliyken kesintisiz ölçümün başka izinli yolu yok. Play, ön plan servisi beyanı verilmeden bu izni taşıyan paketi API'den İÇ TESTE bile almaz (403 `You must let us know whether your app uses any Foreground Service permissions`; telefon ve saat paketi aynı) → beyan verilmeden master'a birleşirse bütün sürümlerin Play yüklemesi durur. Beyanın API'si yoktur: form Uygulama içeriği'nde elle doldurulur ve yeni ön plan türünü ancak o paket iç testte YAYINLANINCA gösterir (taslak yetmez; taslak API'den kabul edilir, konsolda "Save and publish" ile yayınlanır). Videosu `docs/app-store/play-beyan/rekat-sayma.mp4`.
- Başlatma: sayfa, hızlı ayar kutusu (`RekatKutusuServisi`), alışkanlık penceresi. Bildirimde yalnız "Durdur" ve soruda "Kıldım".
- Wear OS: "Rekât say" gün ekranında, süren vaktin hemen altındadır (onaylı ana ekran ve kıble düğmesi değişmez); dokununca ana ekrana döner, sayım ve soru orada ayrı katmandır. Kendiliğinden bekleyen izleme ekranı kaplamaz.

## iPhone
- iOS kilitli/arka plandaki uygulamaya hareket ölçümü vermez → uygulama önde kalır, yakınlık algılayıcısı cepte ekranı karartır. Kilitlenirse sayma DURUR ve bildirimle söylenir (sessiz eksik sayım yok).
- Başlatma: sayfa, Kontrol Merkezi/Eylem düğmesi (`RekatKontrolu.swift` → `RekatSayIntent`, ekran isteği `rekat`), hatırlatma.

### iOS denemesi (`NAMAZ_IOS_REKAT_DENEME=1`, varsayılan KAPALI)
`plugins/withRekatDenemesi.js`. Yalnız TestFlight; mağazaya sahip onayı olmadan konmaz (antrenman oturumunu ibadet için kullanmak 2.5.1 reddi riski taşır).
- iPhone kilitliyken sayma (`KilitliDeneme`, iOS 26 `HKWorkoutSession`). Kilitliyken ölçümün kesintisiz geldiği cihazda DOĞRULANMADI. `workout-processing` iPhone hedefine EKLENMEZ (yükleme reddi).
- Apple Watch sayfası (`workout-processing` + HealthKit). Mindfulness oturumu kullanılamaz: watchOS uygulama başına tek uzatılmış oturum türü verir, bizimki `alarm`.
- Sağlık'a kayıt yazılmaz, okunmaz.

## Ekran kareleri ve uçtan uca deneme
Kayıtlı namaz hareketi algılayıcının yerine oynatılır; kareyle birlikte sayma, titreşim ve "Kıldım" da denenir.
- Android telefon: `akis_filtresi='^39-rekat'` (yarım namaz sorusu, tam akşam, uygulama kapalıyken alışılan saatte kendiliğinden). Wear OS: `tur=saat`, `11-rekat*`. İkisi de `scripts/rekat-emulator-besle.js` ile beslenir.
- iPhone: `tur=ozellik`, `ozellik_bolum=rekat`; simülatörde algılayıcı olmadığı için kaydı `RekatTelefon.swift` (yalnız simülatör derlemesinde) okur.

## Ölçüm
Bilgisayarda, iki kişinin hareket kaydından türetilen benzetimle: dar cep 900/900, bol 884/900, çok bol 837/900; bitiş ve sünnete geçiş 359, 337, 284 (360 namazda); bilek 1439/1440 sayma, 1439/1440 bitiş. Algılayıcı hatası (ölçek, sapma, gürültü, düşen örnek) eklenince baştan sona doğru sayılan namaz: bilek 711/720, iki kat hatada 677/720; dar cep 355/360 ve 353/360. Çekirdek aynı veride ayarlandı, sayılar iyimserdir; değişiklikten sonra hatasız VE hatalı ölçüm birlikte koşulur (yalnız temiz veriyle ayarlanan bilek 602/720'ye düşüyordu). **Gerçek telefon, saat ve pil ölçülmedi.**
