# 3B namaz rehberi

Ne zaman okunur: `NamazRehberiSayfasi`, `assets/rehber/`, `scripts/rehber/` ya da rehberin sesli anlatımına dokunuyorsan.

## Kararlar
- **Yalnız Türkçe arayüzde görünür** (`core/rehber/namazRehberi.ts > namazRehberiVarMi`): dinî metinler sayfanın içinde ve Türkçedir. Ana ekran bağlantısı, Ayarlar satırı, ayar araması ve "Neler Yeni" öğesi aynı kapıdan geçer. Çevrilirse adlar sözlüğe taşınır.
- **Dinî içerik kaynaklıdır:** Diyanet İlmihali ("Namazın sünnetleri", "Namazın kılınışı"). İlmihalde yazmayan üç ayrıntı sayfadaki "Kaynaklar ve notlar"da açıkça yazar; bir duruşu ya da cümleyi değiştirmeden önce ilmihale bak.
- **Arapça okunuş cihaz sesiyle OKUTULMAZ** (telaffuz yanlış çıkar); anlatım yalnız ne yapılacağını söyler.
- Lisans ve atıf: `assets/rehber/LICENSE.md` (hareket kaydı CC BY 4.0, atıf zorunlu).

## Yapı
- Görünen her şey tek sayfadır: kaynak `scripts/rehber/kaynak/` → `npm ci --prefix scripts/rehber && npm run paketle --prefix scripts/rehber` → `assets/rehber/sayfa.html`. **`sayfa.html`'i elle düzenleme; kaynağı değiştirince yeniden paketle.** Nöbetçi: `namazRehberi.test.ts` (kaynağın özeti sayfada yazar).
- Figür ve oda verisi `assets/rehber/*.bin`: kendini `window.V3B[ad]`'a yazan klasik betik. Neden: `file://` sayfasında `fetch` ve ES modülü çalışmaz, `<script>` çalışır. Bu dosyaları üreten araçlar depoda değildir.
- WebView `@expo/dom-webview`'dir (Expo ağacında zaten vardı). `useExpoModulesBridge` AÇMA: sayfaya bütün native modülleri verir.
- **İkinci figür yüklenirken çizim durur** (`uygulama.js > dur`): kare döngüsü sürerken yavaş ekran kartında betik yüklemesi hiç sıra alamıyor, figür değişmiyordu.
- Ekran odakta değilken ya da uygulama arkadayken `gorunur(false)`: kare çizilmez, oynatma ve ses durur. WebView yine mount kalır (sekmeye dönüş ucuz).
- Sistem sayfanın sürecini kapatırsa (bellek) WebView yeni `key` ile kurulur; üçüncüde hata ekranı.
- Kısa ekran (≤620 dp) için ayrı yerleşim var; sekme çubuğu bu sayfada gizlenir.

## Köprü sözleşmesi
| Yön | Ad | İçerik |
|---|---|---|
| uygulama → sayfa (açılış) | `injectedJavaScriptObject` | `{ veri, tema, saklanan }` |
| uygulama → sayfa | `window.rehber` | `gorunur(bool)` · `tema({...})` · `sozBitti(no, sonuc)` · `kapat()` (bilgi penceresi) |
| sayfa → uygulama | `postMessage` | `acildi` · `hazir` (açılış süreleri, günlüğe yazılır) · `sakla` · `soyle` · `sus` · `oyna` · `bilgi` · `kaynak` (tipler `RehberMesaji`) |

Kaynak bağlantısının adresi sayfadan alınmaz, ekranda sabittir. Android'de WebView deposu kapalı → tercihleri uygulama saklar (`NAMAZ_REHBERI_TERCIHI`, yedeklenmez).
- **Geri dönüş açılan yere:** ana ekran bağlantısı `anaEkrandan` parametresiyle açar; sayfa Ayarlar yığınında yaşadığı için kapanınca sekmeyi kendisi ana ekrana çevirir.

## Sesli anlatım
- `RehberAnlatimServisi` → Android `RehberAnlatici.kt` (`rehberAnlat`/`rehberSus`), iOS `ExpoMuhafizAnonsModule` (`anlat`/`anlatimiSustur`). Söz **bitince** çözülür: `bitti | sustu | ses-yok | hata`; baştan sona oynatmada sonraki duruşa o zaman geçilir.
- **`AnonsKonusucu` burada kullanılmaz:** alarm sesinden konuşur, 14 sn'de kesilir, durdurulamaz. Rehber medya sesinden konuşur, çalan müziği kısar.
- Android 11+ paket görünürlüğü için `TTS_SERVICE` `<queries>` beyanı modülün manifestindedir.

## Deneme
- Tarayıcıda: `sayfa.html`'i `file://` ile aç, `window.ReactNativeWebView`'i (`injectedObjectJson`, `postMessage`) sahtele. Emülatör: `scripts/maestro/ozellik/29-namaz-rehberi.yaml`.
- Emülatör ekran kartını yazılımla taklit eder; hız yalnız gerçek telefonda ölçülür.
- **Gerçek cihazda ve iPhone'da DOĞRULANMADI:** hız, ısınma, ses geçişleri.
