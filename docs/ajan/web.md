# Web sürümü (bilgisayar tarayıcısı)

Telefonun kodu react-native-web ile tarayıcıda açılır. `npm run web` ile çalışır. Yayını: https://namaz.furkanisikay.com (arama motorlarına kapalı, duyurulmadı).

- **Native paketin tarayıcı karşılığı `src/web/`'dedir**, yönlendirme `metro.config.js > WEB_KARSILIKLARI`. Ekranlara `Platform.OS === 'web'` serpiştirme: yeni bir native paket tarayıcıda patlarsa karşılığını buraya ekle. Telefon paketine bu dizin girmez.
- **Bildirim yalnız sayfa açıkken gelir** (`bildirimler.ts`): tarayıcıda sunucusuz zamanlı bildirim yoktur. Plan localStorage'da durur ve sayfa yenilenince geri kurulur. `setTimeout` 2^31 ms'den uzununu hemen çalıştırır → parça parça beklenir. Kapalıyken hatırlatma kurulan bir masaüstü uygulaması ister.
- **3B rehber iframe'de açılır** (`gomuluSayfa.tsx`): sayfanın CSP'si betikleri `file:`'dan alır, sitenin adresine çevrilir ve köprü hemen ardına eklenir. `sayfa.html`'in CSP satırı değişirse web sürümü sessizce açılmaz. Veri dosyaları (`.bin`) betik olarak yüklenir; alan adının tümünde `nosniff` açık olduğundan sunucu onlara `text/javascript` türünü verir.
- Gün sayfaları (`gunSayfalari.tsx`) yalnız seçili günü gösterir, sol/sağ ok tuşuyla gezilir. Kıble pusulasız bilgisayarda kendiliğinden kuzeye göre yön gösterir.
- Uygulama adresi ekrana göre değiştirir (`/ana` gibi): sunucu bilinmeyen her yola `index.html` döndürmeli, yoksa sayfayı yenileyen 404 görür.
- `tailwind.config.js > darkMode: "class"` şart: `media` iken tema seçimi tarayıcıda hata atar.
- **Eşitleme telefonunkiyle aynı koddur** (Android zarfı, aynı Drive dosyası); tarayıcıya özgü yalnız iki parça var: güvenli depo (`guvenliDepo.ts`, IndexedDB + dışarı çıkmayan anahtar) ve yetki (`modules/expo-google-yetki/src/index.web.ts`, Google Identity Services). Telefonla AYNI Cloud projesindeki (`namazak`) "Web application" istemcisinin kimliği derlemede `EXPO_PUBLIC_GOOGLE_WEB_ISTEMCI` ile verilir, yoksa eşitleme sunulmaz; sitenin adresi o istemcinin "Authorized JavaScript origins" listesinde olmalı. Uygulama klasörünün iki istemci arasında ortak olduğu gerçek hesapla DOĞRULANMADI, akış taklit Google ve Drive ile iki tarayıcı arasında denendi. iPhone kaydı iCloud'da olduğu için tarayıcıya gelmez.
- **Drive izni tarayıcıda yaklaşık bir saat yaşar** ve yalnız dokunuşla yenilenir (Google açılır penceresi kullanıcı hareketi ister): süre dolunca eşitleme sayfası "Yeniden bağlanın" der.
- **Dosyalar yalnız bellekte yaşar** (`dosyalar.ts`, `expo-file-system` yerine): yedek paylaşım menüsü yerine bilgisayara iner (`paylasim.ts`), âyet kaydı kendi adresinden çalar. Kalıcı dosya yazan yeni bir özellik sayfa yenilenince kaybeder.
- **Tarayıcı izin ayarını sayfaya açtırmaz**: `Linking.openSettings` tarayıcıda yoktur, `baslangic.ts` yerine nereye basılacağını söyler. Yeni izin düğmesi aynı çağrıyı kullansın.
- Android tarayıcıları `new Notification`'ı reddeder → bildirim `public/bildirim.js` servis çalışanından gösterilir. iPhone'da tarayıcı sayfasına bildirim yoktur.
- Stil ya da betik inmezse sayfa dakikada en çok bir kez kendini yeniler (`public/index.html`).
- Pusula gerektiren kamera kıblesi, titreşim ve rekât sayma tarayıcıda gizlidir.
- Tarayıcıda henüz çalışmayanlar: arka plan görevi, yerel harita, Lottie kutlaması, görsel olarak paylaşma (`react-native-view-shot` tarayıcıda `html2canvas-pro` ister, yeni bağımlılık).
- Bilgisayara "ana telefonunuz mu" sorulmaz; kıble konum izni yoksa seçilen şehirden hesaplanır.

## Yayın

`web/sunucu.js` bir Cloudflare Worker'dır, dosyaları aynı adlı R2 kovasından verir. Worker'ın kendi dosya yüklemesi kullanılmaz: ikinci bir geçici belirteç ister ve belirteci dışarıda ekleyen ajan ortamında 401 alır. Yayın elle yapılır, ana dala birleştirme siteyi yenilemez.

```bash
npx expo export --platform web --output-dir web/dist
NODE_USE_ENV_PROXY=1 CLOUDFLARE_API_TOKEN=… CLOUDFLARE_ACCOUNT_ID=… node web/yayinla.js
```

Nöbetçi: `src/web/__tests__/web.test.tsx`.
