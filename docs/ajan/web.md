# Web sürümü (bilgisayar tarayıcısı)

Telefonun kodu react-native-web ile tarayıcıda açılır. Yayında değil; `npm run web` ile çalışır, `npx expo export --platform web` ile dosyaya çıkar.

- **Native paketin tarayıcı karşılığı `src/web/`'dedir**, yönlendirme `metro.config.js > WEB_KARSILIKLARI`. Ekranlara `Platform.OS === 'web'` serpiştirme: yeni bir native paket tarayıcıda patlarsa karşılığını buraya ekle. Telefon paketine bu dizin girmez.
- **Bildirim yalnız sayfa açıkken gelir** (`bildirimler.ts`): tarayıcıda sunucusuz zamanlı bildirim yoktur. Plan localStorage'da durur ve sayfa yenilenince geri kurulur. `setTimeout` 2^31 ms'den uzununu hemen çalıştırır → parça parça beklenir. Kapalıyken hatırlatma kurulan bir masaüstü uygulaması ister.
- **3B rehber iframe'de açılır** (`gomuluSayfa.tsx`): sayfanın CSP'si betikleri `file:`'dan alır, sitenin adresine çevrilir ve köprü hemen ardına eklenir. `sayfa.html`'in CSP satırı değişirse web sürümü sessizce açılmaz. Veri dosyaları (`.bin`) betik olarak yüklendiği için sunucu onlara `X-Content-Type-Options: nosniff` göndermemeli.
- Gün sayfaları (`gunSayfalari.tsx`) yalnız seçili günü gösterir, sol/sağ ok tuşuyla gezilir. Kıble pusulasız bilgisayarda kendiliğinden kuzeye göre yön gösterir.
- `tailwind.config.js > darkMode: "class"` şart: `media` iken tema seçimi tarayıcıda hata atar.
- Tarayıcıda henüz çalışmayanlar: güvenli depo (`expo-secure-store`; cihazlar arası eşitleme parolası ve Cihazlarım buna bağlı), tarih seçici penceresi, arka plan görevi, dosya sistemi, yerel harita, Lottie kutlaması.

Nöbetçi: `src/web/__tests__/web.test.tsx`.
