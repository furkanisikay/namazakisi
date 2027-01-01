/** @type {import("jest").Config} **/
module.exports = {
  preset: "@react-native/jest-preset",
  testEnvironment: "node",
  // Tam-sayfa RN render testleri (KazaDefteri/DebugLogs vb.) gerçek timer + waitFor
  // kullanır; CPU yükü altında veya Jules'un zayıf VM'inde varsayılan 5000ms'i aşıp
  // flaky "timeout" verirler (test BOZUK değil, yalnız yavaş). Bütçeyi gerçek render
  // maliyetine göre genişlet — boştayken tüm suite ~30sn, sınır yalnız üst-bant içindir.
  testTimeout: 30000,
  transform: {
    "^.+\\.(js|jsx|ts|tsx)$": "babel-jest",
  },
  setupFiles: ["<rootDir>/jest.setup.js"],
  // waitFor/findBy süresini (asyncUtilTimeout) burada genişletiyoruz; @testing-library
  // import'u expect gerektirdiği için setupFiles'ta DEĞİL, env kurulduktan SONRA olmalı.
  setupFilesAfterEnv: ["<rootDir>/jest.setup.after-env.js"],
  // Coverage ayarlari
  collectCoverageFrom: [
    "src/**/*.ts",
    "src/**/*.tsx",
    "!src/**/*.d.ts",
    "!src/**/__tests__/**",
    "!src/**/index.ts",
  ],
  // Test dosyalari .test.ts ve .test.tsx uzantili olsun
  testMatch: ["**/__tests__/**/*.test.ts", "**/__tests__/**/*.test.tsx"],
  // Paralel ajanlarin git worktree'leri (.claude/worktrees) ikinci bir repo kopyasidir:
  // taranirsa testler iki kez kosar ve haste "duplicate module" cakismasi verir.
  testPathIgnorePatterns: ["/node_modules/", "<rootDir>/.claude/"],
  modulePathIgnorePatterns: ["<rootDir>/.claude/"],
  moduleNameMapper: {
    // Haste varsayılan platformu iOS'tur: eşleme olmasa jest `*.ios.ts` şifrelemesini (Apple
    // köprüsü) yüklerdi. iPhone dosyaları `sifrePariteleri.test.ts`'te açıkça yüklenir.
    "^(.*/sifre/(aesGcm|eskiKutu|paroladanAnahtar))$": "$1.ts",
    "^expo-notifications$": "<rootDir>/__mocks__/expo-notifications.js",
    "^expo-location$": "<rootDir>/__mocks__/expo-location.js",
    // Kamera (kıble kamera görünümü) native köprüdür.
    "^expo-camera$": "<rootDir>/__mocks__/expo-camera.js",
    // expo-audio native EventEmitter'a dokunur → import eden suite hiç çalışmadan
    // patlar (AGENTS.md requireNativeModule tuzağı). Global mock ile ses çalan
    // servisi DOLAYLI yükleyen testler de ayakta kalır.
    "^expo-audio$": "<rootDir>/__mocks__/expo-audio.js",
    "^expo-keep-awake$": "<rootDir>/__mocks__/expo-keep-awake.js",
    // Haptik (Kıldım onay dokusu) native köprüdür; `core/feedback`'i dolaylı yükleyen ekranlar için.
    "^expo-haptics$": "<rootDir>/__mocks__/expo-haptics.js",
    // Muhafiz anons koprusu de native tarafa dokunur (AVSpeechSynthesizer).
    // Global mock, `IosMuhafizTeslimcisi`'ni DOLAYLI yukleyen suite'leri ayakta
    // tutar; varsayilani "Turkce ses yok" oldugu icin hicbir test istemeden
    // sentez yoluna girmez.
    "expo-muhafiz-anons/src$": "<rootDir>/__mocks__/expo-muhafiz-anons.js",
    // Siri / Kısayollar / Odak köprüsü (iOS native). Varsayılan: modül yok.
    "expo-siri-kisayollari/src$": "<rootDir>/__mocks__/expo-siri-kisayollari.js",
    // iOS 26 AlarmKit köprüsü (gerçek alarm, issue #74). Varsayılan: modül yok.
    "expo-muhafiz-alarmkit/src$": "<rootDir>/__mocks__/expo-muhafiz-alarmkit.js",
    // Camideyim + Namaz modu köprüsü (Android native). Varsayılan: modül yok.
    "expo-cami-geofence/src$": "<rootDir>/__mocks__/expo-cami-geofence.js",
    // Katlanabilir postür köprüsü (WindowManager, Android). Varsayılan: modül yok → "düz".
    "expo-katlanma-posturu/src$": "<rootDir>/__mocks__/expo-katlanma-posturu.js",
    // Android TV eşleştirmesi (QR tarayıcı + yerel ağ gönderimi, Android). Varsayılan: modül yok.
    "expo-tv-esleme/src$": "<rootDir>/__mocks__/expo-tv-esleme.js",
    // Sistem koşulları (güç/veri tasarrufu, ağ, şarj; Android + iOS). Varsayılan: modül yok.
    "expo-sistem-durumu/src$": "<rootDir>/__mocks__/expo-sistem-durumu.js",
    // Cihazlar arası eşitleme (issue #288): iCloud köprüsü (iOS native, varsayılan YOK),
    // güvenli depo ve tarayıcı oturumu (native köprüler) — bellek-içi/iptal eden mock'lar.
    "expo-icloud-esitleme/src$": "<rootDir>/__mocks__/expo-icloud-esitleme.js",
    // Google Drive yetkisi (Authorization API, Android native). Varsayılan: modül yok.
    "expo-google-yetki/src$": "<rootDir>/__mocks__/expo-google-yetki.js",
    "^expo-secure-store$": "<rootDir>/__mocks__/expo-secure-store.js",
    // expo-web-browser kodda artık kullanılmıyor (Drive yetkisi yerleşik Authorization API);
    // paket kaldırılana dek mock eşlemesi zararsız kalır.
    "^expo-web-browser$": "<rootDir>/__mocks__/expo-web-browser.js",
    // Camideyim haritası (MapLibre) Fabric native bileşenleri; jest'te yok.
    "^@maplibre/maplibre-react-native$": "<rootDir>/__mocks__/maplibre-react-native.js",
    // transform override'ı RN preset'inin varlık dönüştürücüsünü devre dışı
    // bıraktığı için ham mp3 require'ı SyntaxError verir.
    "\\.(mp3|wav|m4a|ogg)$": "<rootDir>/__mocks__/sesDosyasiMock.js",
    // Cami verisi (`assets/camiler/tr.bin`) iPhone'da varlık olarak require edilir.
    "\\.bin$": "<rootDir>/__mocks__/sesDosyasiMock.js",
    // Aynı sebeple görsel varlıklar (harita cami ikonu `require('...png')`).
    "\\.(png|jpg|jpeg)$": "<rootDir>/__mocks__/sesDosyasiMock.js",
    // Paketlenen yazı tipleri (günün ayeti Arapça satırı, `useFonts`).
    "\\.(ttf|otf)$": "<rootDir>/__mocks__/sesDosyasiMock.js",
  },
  // Expo modullerini transform et
  transformIgnorePatterns: [
    "node_modules/(?!((jest-)?react-native|@react-native(-community)?)|expo(nent)?|expo-.*|@expo(nent)?/.*|@expo-google-fonts/.*|react-navigation|@react-navigation/.*|@unimodules/.*|unimodules|sentry-expo|native-base|react-native-svg|adhan|@expo/vector-icons|expo-modules-core)"
  ],
  // CI özeti coverage/coverage-summary.json'u okur (Task 2); text+lcov korunur.
  coverageReporters: ["text", "lcov", "json-summary"],
  // Klasör-bazlı ratchet (mühendislik toleranslı). Kritik iş mantığı (domain) ve veri
  // katmanı YÜKSEKTE kilitli → erozyonları engellenir, yukarı ratchet'lenmeli. Geri kalan
  // (presentation/UI, core, navigation) tolere edilebilir global tabanla korunur — UI
  // render testine zorlamadan, ama eklenen store-slice/hook kazanımı erimeyecek kadar.
  // Mevcut (2026-06-25): domain ~94/87, data ~92/64, global toplam L64/B45; global bucket
  // (domain+data düşülmüş = presentation+core+nav) ~L42/B27. Tabanlar achieved'in birkaç
  // puan altı; coverage yükseldikçe yukarı çekin.
  // NOT: glob anahtarı (**/*.ts) eşiği HER DOSYAYA ayrı uygular; AGGREGATE (klasör toplamı)
  // istediğimiz için DİZİN-YOLU anahtarı kullanılır. Dizin-yolu eşleşen dosyaları global'den
  // düşer, eşik klasör toplamına uygulanır.
  coverageThreshold: {
    global: { statements: 38, branches: 24, functions: 32, lines: 38 },
    "./src/domain/": { statements: 88, branches: 78, functions: 85, lines: 88 },
    "./src/data/": { statements: 78, branches: 53, functions: 80, lines: 78 },
  },
  coverageDirectory: "coverage",
  moduleFileExtensions: ['ts', 'tsx', 'js', 'jsx', 'json', 'node'],
};
