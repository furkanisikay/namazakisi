# Web sürümü (bilgisayar tarayıcısı)

Telefonun kodu react-native-web ile tarayıcıda açılır. Yayında değil; `npm run web` ile çalışır, `npx expo export --platform web` ile dosyaya çıkar.

- **Native paketin tarayıcı karşılığı `src/web/`'dedir**, yönlendirme `metro.config.js > WEB_KARSILIKLARI`. Ekranlara `Platform.OS === 'web'` serpiştirme: yeni bir native paket tarayıcıda patlarsa karşılığını buraya ekle. Telefon paketine bu dizin girmez.
- **Bildirim yalnız sayfa açıkken gelir** (`bildirimler.ts`): tarayıcıda sunucusuz zamanlı bildirim yoktur. Plan localStorage'da durur ve sayfa yenilenince geri kurulur. `setTimeout` 2^31 ms'den uzununu hemen çalıştırır → parça parça beklenir. Kapalıyken hatırlatma kurulan bir masaüstü uygulaması ister.
- **3B rehber iframe'de açılır** (`gomuluSayfa.tsx`): sayfanın CSP'si betikleri `file:`'dan alır, sitenin adresine çevrilir ve köprü hemen ardına eklenir. `sayfa.html`'in CSP satırı değişirse web sürümü sessizce açılmaz. Veri dosyaları (`.bin`) betik olarak yüklendiği için sunucu onlara `X-Content-Type-Options: nosniff` göndermemeli.
- Gün sayfaları (`gunSayfalari.tsx`) yalnız seçili günü gösterir, sol/sağ ok tuşuyla gezilir. Kıble pusulasız bilgisayarda kendiliğinden kuzeye göre yön gösterir.
- Uygulama adresi ekrana göre değiştirir (`/ana` gibi): sunucu bilinmeyen her yola `index.html` döndürmeli, yoksa sayfayı yenileyen 404 görür.
- `tailwind.config.js > darkMode: "class"` şart: `media` iken tema seçimi tarayıcıda hata atar.
- **Eşitleme telefonunkiyle aynı koddur** (Android zarfı, aynı Drive dosyası); tarayıcıya özgü yalnız iki parça var: güvenli depo (`guvenliDepo.ts`, IndexedDB + dışarı çıkmayan anahtar) ve yetki (`modules/expo-google-yetki/src/index.web.ts`, Google Identity Services). Telefonla AYNI Cloud projesindeki (`namazak`) "Web application" istemcisinin kimliği derlemede `EXPO_PUBLIC_GOOGLE_WEB_ISTEMCI` ile verilir, yoksa eşitleme sunulmaz; sitenin adresi o istemcinin "Authorized JavaScript origins" listesinde olmalı. Uygulama klasörünün iki istemci arasında ortak olduğu gerçek hesapla DOĞRULANMADI, akış taklit Google ve Drive ile iki tarayıcı arasında denendi. iPhone kaydı iCloud'da olduğu için tarayıcıya gelmez.
- **Drive izni tarayıcıda yaklaşık bir saat yaşar** ve yalnız dokunuşla yenilenir (Google açılır penceresi kullanıcı hareketi ister): süre dolunca eşitleme sayfası "Yeniden bağlanın" der.
- Tarayıcıda henüz çalışmayanlar: arka plan görevi, dosya sistemi, yerel harita, Lottie kutlaması.

Nöbetçi: `src/web/__tests__/web.test.tsx`.
