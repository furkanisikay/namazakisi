# Veri güvenliği ve kuantum sonrası durum

Uygulamanın veri taşıdığı ve sakladığı her yolun envanteri, bugünkü korunması ve kuantum sonrası (PQ) riski. Yeni bir ağ çağrısı, saklama yeri ya da şifreleme eklerken önce bu tabloya bak, sonra satırını ekle.

## Kurallar
- **Uydurma kripto yazma; yeni algoritma ekleme.** Mevcut ilkeller yeterli: simetrik AES-256-GCM, Android'de eski kayıtlar için XSalsa20-Poly1305 (`tweetnacl`), paroladan anahtar Android'de scrypt (`@noble/hashes`), iPhone'da PBKDF2; rastgelelik yalnız `expo-crypto` CSPRNG. 256 bit simetrik anahtar kuantum sonrası da güvenlidir (Grover etkisi 128 bit güvenliğe iner).
- **iPhone paketine şifreleme kitaplığı GÖMME (sahip kararı 2027-01-01):** orada yalnız Apple'ın sistem şifrelemesi çalışır (`core/sifre/*.ios.ts`: `expo-crypto` → CryptoKit AES-GCM, `expo-icloud-esitleme` → CommonCrypto PBKDF2). Gerekçe: App Store, sistem dışı şifreleme taşıyan uygulamadan Fransa için beyan belgesi ister, sistem şifrelemesinden istemez ([Apple tablosu](https://developer.apple.com/help/app-store-connect/reference/app-information/export-compliance-documentation-for-encryption)). Bu yalnız Apple'ın belge isteğini kaldırır; Fransız yasasındaki beyan yükümlülüğü mağazadan bağımsızdır. Android'deki `tweetnacl`, `@noble/ciphers`, `@noble/hashes/scrypt` yalnız `.ios.ts` kardeşi olan dosyadan import edilir. SHA-256 özeti (`@noble/hashes/sha2`) iki platformda da serbesttir: şifreleme değil. Nöbetçi: `sifrePariteleri.test.ts`.
- **Anahtarı açık anahtarlı değişimle değil, bant dışı dağıt.** Cihaz ağı anahtarı QR'daki geçici sırla, eşitleme anahtarı kullanıcı parolasıyla gelir; bu yüzden "şimdi kaydet, sonra çöz" saldırısına açık bir ECDH/RSA adımı yoktur. İleride açık anahtarlı değişim gerekirse yalnız hibrit (X25519 + ML-KEM-768) kullan, tek başına X25519/ECDH ekleme.
- **Ağdaki gizliliği TLS'e değil, uygulama katmanı şifrelemesine bağla.** Kullanıcıya ait veri (eşitleme, cihaz ağı) TLS kırılsa bile şifreli kalmalı. TLS'in yalnız koruduğu şey, isteğin kendisinden çıkan bilgidir (harita karesinden yaklaşık konum).
- **Yeni sunucu envantere girer:** servis koduna yazılan her `https://` ana bilgisayarı aşağıdaki tabloda geçmeli. Nöbetçi: `veriYollariEnvanteri.test.ts`.
- **Yeni sunucu eklerken PQ desteğini ölç:** `curl "https://api.cloudflare.com/client/v4/radar/post_quantum/tls/support?host=<host>"` → `kexName`. Bulut oturumundaki `openssl s_client` vekil sunucunun TLS'ini gösterir, sonucu yanıltır.

## Envanter (2026-12 ölçümü)
| Yol | Ne taşır | Bugünkü koruma | PQ riski |
|---|---|---|---|
| Cihaz içi depolama (AsyncStorage, `Depolama.ts`) | Kayıtlar, ayarlar, konum | Uygulama sanal alanı; Android bulut ve adb yedeği kurallarla kapalı | Yok (ağdan geçmez) |
| İşaretleme ve hatırlatma izi (`kildimIzi.ts`, `KILDIM_IZI`, `HATIRLATMA_IZI`) | Kıldım'ın anı ve nereden basıldığı, hatırlatmanın bildirim merkezinde durduğu süre; son 90 gün | Uygulama sanal alanı; uygulamanın yedeğine, eşitlemeye ve tanı raporuna GİRMEZ (iPhone'un kendi yedeği ayrı satırda) | Yok (ağdan geçmez) |
| Rekât sayma (hareket algılayıcısı) | Ham ölçüm yalnız bellekte, sayıldığı an atılır; kalıcı tek iz namazın başlangıç anı (`KILDIM_IZI`) | Yazılmaz, gönderilmez | Yok |
| Hassas yerin izi (`HassasDepo.kt`, `namazakisi_cami_hassas`, yalnız Android) | Kişinin tanıttığı yerin çevresindeki Wi-Fi ağlarının özetlenmiş kimliği ve sinyali, son dakikaların hava basıncı | Uygulama sanal alanı; kimlik kuruluma özel tuzla SHA-256 + 6 bayta kısaltma, ağ adı yazılmaz; yedeğe, eşitlemeye ve tanı raporuna GİRMEZ; yer silinince silinir | Yok (ağdan geçmez) |
| Kapanma kaydı (`CokmeKaydiServisi`, `COKME_DEFTERI` + geçici dosya) | Son 5 kapanmanın zamanı, hata metni ve yığını | Uygulama sanal alanı; uygulamanın yedeğine ve eşitlemeye GİRMEZ, yalnız kişi "Bize yazın"dan gönderirse maskeli çıkar | Yok (ağdan geçmez) |
| "Bize yazın" mektubu (kişinin e-posta uygulaması) | Kişinin yazdığı, sürüm, telefon modeli, isterse şehir ve maskeli teknik kayıt | E-posta sağlayıcısının TLS'i; gitmeden önce ekranda okunur, parça parça çıkarılır | E-posta sağlayıcısına bağlı |
| Güvenli depo (`expo-secure-store`) | Eşitleme anahtarı, Drive belirteci | Keystore / Keychain; tarayıcıda IndexedDB + dışarı çıkmayan AES-GCM anahtarı | Yok |
| iPhone'un kendi yedeği (iCloud/Finder) | AsyncStorage'ın tamamı: kayıtlar, ayarlar, konum, işaretleme izi (güvenli depo anahtarları girmez) | Apple hesabının yedek şifrelemesi; sahip kararıyla açık (`app.json > RCTAsyncStorageExcludeFromBackup: false`, kitaplık varsayılanı dışlar): başka kurtarma yolu yok. Nöbetçi: `iosYedekKapsami.test.ts` | Apple'a bağlı |
| Yeni Android telefona geçiş (telefonun aktarım adımı) | AsyncStorage: kayıtlar, ayarlar, konum (cihaz kimliği ve ağ anahtarları girmez) | İki telefon arasında işletim sisteminin aktarımı; kullanıcı başlatır. Nöbetçi: `androidVeriTasima.test.ts` | Google'a/üreticiye bağlı |
| Yerel yedek dosyası (`yedekSifreleme.ts`) | Ayarlar (konum dahil), kayıtlar | AES-256-GCM, ama anahtar kaynak kodda herkese açık: dosyayı alan herkes açar | PQ değil, bugünkü sorun (bkz. Açık işler) |
| Cihazlar arası eşitleme (Drive `appDataFolder`, iCloud) | Kayıtlar, ayarlar | Uçtan uca; Android scrypt + secretbox, iPhone PBKDF2 + AES-256-GCM | Yok: TLS kırılsa da şifreli metin görünür |
| Cihaz ağı (telefon → TV, telefon ↔ tablet) | Durum, konum | AES-256-GCM, anahtar QR'la bant dışı | Yok |
| Wear OS / Apple Watch | Vakitler, "Kıldım" | Wear OS Data Layer: Bluetooth yoksa Google bulutu üzerinden, Google'a göre uçtan uca şifreli; Apple Watch: WatchConnectivity | Platformun elinde, uygulama müdahale edemez |
| Harita (`tiles.openfreemap.org`) | Bakılan bölgenin kareleri = yaklaşık konum | TLS | Sunucu X25519MLKEM768 destekliyor; iOS 26+ ve Android (paketli Conscrypt) PQ |
| Bulunulan yerin adı, il/ilçe listesi (`yerBilgisi.ts`) | Hiçbir şey: ad telefonun içindeki sınır verisinden bulunur | Ağ yok; nöbetçi `yerBilgisi.test.ts` (`reverseGeocodeAsync` Google'a/Apple'a gönderir, EKLEME) | Yok |
| Google oturum ve Drive (`oauth2.googleapis.com`, tarayıcıda `accounts.google.com` betiği, `www.googleapis.com`) | Belirteç, şifreli eşitleme verisi | TLS + uçtan uca | Sunucu destekliyor; içerik zaten şifreli |
| Hafız kaydı (`cdn.islamic.network`, namaz rehberi) | Yalnız dinlenen âyetin numarası | TLS | Sunucu yalnız X25519 (2026-12-24); taşınan veri herkese açık, risk yok |
| Cuma hutbesi metni (`cdn.jsdelivr.net`, `HutbeServisi.ts`) | Yalnız dil dosyasının adı (`tr.json` / `en.json`) | TLS | Sunucu destekliyor; veri herkese açık |
| Hutbenin sesi (`dinhizmetleri.diyanet.gov.tr`, yalnız "Dinleyin"e basınca) | Yalnız ses dosyasının adı | TLS | Sunucu yalnız X25519 (2026-12-30); veri herkese açık, risk yok |
| Güncelleme denetimi (`api.github.com`) | Yalnız depo adı (herkese açık) | TLS | Sunucu yalnız X25519; taşınan veri herkese açık, risk yok |
| Güncelleme indirme (`github.com` → `release-assets.githubusercontent.com`) | Herkese açık APK | TLS + Android imza denetimi | Yönlendirme yalnız X25519, dosya sunucusu PQ; veri herkese açık |
| CI gizli anahtarları, APK/IPA imzası | İmza anahtarları | GitHub şifreli sırları, platform imza şemaları | İmza "sonra çöz" tehdidine girmez; Android/Apple PQ imza şeması sunmuyor |

## İstemci tarafı TLS
- **iOS 26 ve sonrası:** `URLSession` X25519MLKEM768'i kendiliğinden önerir (Apple, "Prepare your network for quantum-secure encryption in TLS"); uygulamada iş yok.
- **Android:** platform Conscrypt'te PQ varsayılanı bir aconfig bayrağının arkasında, AOSP'de açık değil (2026-12). Bu yüzden uygulama paketli `org.conscrypt:conscrypt-android` (≥ 2.7.0, Apache-2.0; `Platform.pqcDefaultEnabled` statik olarak `true`) taşır ve `KuantumSonrasiTls.kur` onu RN `OkHttpClientProvider`'a ve MapLibre `HttpRequestUtil`'e (yansıma: kütüphane `implementation` bağımlılığı, derleme yolunda görünmez) verir. Açılışta yalnız iki kanca takılır, Conscrypt ilk istemci istenince kurulur (alarm/widget için uyanan süreç ağ kullanmaz). MapLibre'de kanca `ModuleProvider.createHttpRequest`'tir: her istek oradan geçer, yani ilk istek de korunur; istemciyi `Application.onCreate`'te verme, `HttpRequestImpl` `MapLibre.getInstance`'tan önce yüklenirse sınıf süreç boyunca bozulur. Maliyet Play'de cihaz başına ~2,8 MB.
- **Yeni bir OkHttp istemcisi kuran kütüphane eklenirse** (ya da MapLibre `transformRequest` kullanılırsa, `MLRNTransformRequestModule` kendi istemcisini kurar) o istemci platform TLS'ine döner: aynı fabrikayı ona da ver.
- **Sistem geneline `Security.insertProviderAt(Conscrypt…)` KOYMA:** Keystore anahtarlarıyla şifre sağlayıcı seçimini değiştirir (`expo-secure-store`); fabrika yalnız OkHttp istemcilerine verilir. Conscrypt kurulamazsa platform TLS'ine düşülür (bağlantı kopmasın).

## Açık işler
- Yerel yedek dosyası paylaşıldığında (WhatsApp, e-posta) içindeki konum ve kayıtlar herkesçe açılabilir: isteğe bağlı parola (eşitlemedeki scrypt zarfının aynısı) tasarım onayı bekliyor.
