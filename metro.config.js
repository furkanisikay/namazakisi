const path = require("path");
const { getDefaultConfig } = require("expo/metro-config");
const { withNativeWind } = require("nativewind/metro");

const config = getDefaultConfig(__dirname);

// Cami verisi (`assets/camiler/tr.bin`) iPhone'da JS'ten okunur ("Namazda sessiz"
// rehberi). Metro `bin`'i varsayılan olarak varlık saymaz; require yalnız
// `camiVeriDosyasi.ios.ts`'te olduğu için dosya Android paketine GİRMEZ.
config.resolver.assetExts = [...config.resolver.assetExts, "bin"];

// Tarayıcıda çalışmayan native paketlerin karşılıkları (docs/ajan/web.md). Telefon paketi bunları görmez.
const WEB_DIZINI = path.join(__dirname, "src", "web");
const WEB_KARSILIKLARI = {
  "expo-notifications": "bildirimler.ts",
  "expo-secure-store": "guvenliDepo.ts",
  "expo-file-system": "dosyalar.ts",
  "expo-file-system/legacy": "dosyalar.ts",
  "expo-sharing": "paylasim.ts",
  "@expo/dom-webview": "gomuluSayfa.tsx",
  "react-native-pager-view": "gunSayfalari.tsx",
  "@react-native-community/datetimepicker": "tarihSecici.tsx",
  "lottie-react-native": "bos.tsx",
  "@maplibre/maplibre-react-native": "bos.tsx",
};
config.resolver.resolveRequest = (baglam, modul, platform) =>
  platform === "web" && WEB_KARSILIKLARI[modul] && !baglam.originModulePath.startsWith(WEB_DIZINI)
    ? { type: "sourceFile", filePath: path.join(WEB_DIZINI, WEB_KARSILIKLARI[modul]) }
    : baglam.resolveRequest(baglam, modul, platform);

module.exports = withNativeWind(config, { input: "./global.css" });
