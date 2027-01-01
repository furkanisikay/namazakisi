// Hazir saat kadrani (Watch Face Push "varsayilan kadran"): KODSUZ paket. Uygulamanin icine
// `default_watchface.apk` olarak girer (app/build.gradle.kts > KadranTask); Wear OS 6+ onu
// uygulama kurulurken kadran secicisine ekler. Kurallar: docs/ajan/wear-tv.md > "Hazır kadran".
plugins {
    alias(libs.plugins.android.application)
}

android {
    namespace = "com.furkanisikay.namazakisi.watchfacepush.kadran"
    compileSdk = 36

    defaultConfig {
        // Sistem sarti: <uygulama paketi>.watchfacepush.<ad>
        applicationId = "com.furkanisikay.namazakisi.watchfacepush.kadran"
        minSdk = 33
        targetSdk = 36
        versionCode = 1
        versionName = "1.0"
    }

    signingConfigs {
        // Gizli DEGIL ve olmasi gerekmez: paketi yalniz uygulamamiz, dogrulama belirteciyle kurar.
        // SABIT olmali: kadran guncellemesi ayni imzayi ister.
        getByName("debug") {
            storeFile = rootProject.file("../android/app/debug.keystore")
            storePassword = "android"
            keyAlias = "androiddebugkey"
            keyPassword = "android"
        }
    }

    buildTypes {
        release {
            signingConfig = signingConfigs.getByName("debug")
            // Bos classes.dex'i atar: dogrulayici pakette kod gorurse reddeder.
            isMinifyEnabled = true
            // Pakete commit ozeti girmesin: ayni kadran ayni belirteci uretsin.
            vcsInfo.include = false
        }
    }
}
