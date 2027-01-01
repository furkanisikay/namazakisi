import groovy.json.JsonSlurper
import java.io.ByteArrayOutputStream
import javax.inject.Inject

plugins {
    alias(libs.plugins.android.application)
    alias(libs.plugins.kotlin.android)
    alias(libs.plugins.kotlin.compose)
}

/**
 * Surum adi TELEFONLA birlikte yurur: kaynak `app.json > expo.version` (CI release
 * betigi onu yazar; build.gradle ondan turetilir).
 *
 * versionCode: Play'e giden telefon AAB'sinin kodu build aninda atanan
 * `date +%s` zaman damgasidir (expo-build.yml) — android/app/build.gradle'daki
 * sayi DEGIL. Saat AAB'si ayni uygulama kaydinda BENZERSIZ kod ister → kendi
 * hattinda `-PwearVersionCode=$(date +%s)` verilir (ayni konvansiyon, monoton).
 * Yerelde/PR'da varsayilan 1.
 */
val telefonSurumu: String = run {
    val dosya = rootProject.file("../app.json")
    if (!dosya.exists()) return@run "0.0.0"
    @Suppress("UNCHECKED_CAST")
    val expo = (JsonSlurper().parse(dosya) as Map<String, Any?>)["expo"] as Map<String, Any?>
    expo["version"] as String
}

android {
    namespace = "com.furkanisikay.namazakisi.saat"
    compileSdk = 36

    defaultConfig {
        // Data Layer eslesmesi icin telefonla AYNI applicationId ve AYNI imza sart.
        applicationId = "com.furkanisikay.namazakisi"
        minSdk = 30
        targetSdk = 36
        versionCode = (project.findProperty("wearVersionCode") as String?)?.toInt() ?: 1
        versionName = telefonSurumu
    }

    signingConfigs {
        // Play YUKLEME anahtari = telefonla AYNI (Play App Signing ayni kaydin tum form
        // faktorlerinde ayni yukleme anahtarini ister). Kaynak EAS kimlik bilgileri.
        val yuklemeDosyasi = project.findProperty("yuklemeKeystore") as String?
        if (yuklemeDosyasi != null) {
            create("yukleme") {
                storeFile = file(yuklemeDosyasi)
                storeType = (project.findProperty("yuklemeKeystoreTuru") as String?) ?: "jks"
                storePassword = project.findProperty("yuklemeKeystoreParolasi") as String?
                keyAlias = project.findProperty("yuklemeAnahtarAdi") as String?
                keyPassword = project.findProperty("yuklemeAnahtarParolasi") as String?
            }
        }
        // Debug: telefonun debug anahtariyla AYNI → emulator ciftinde Data Layer calisir.
        getByName("debug") {
            storeFile = rootProject.file("../android/app/debug.keystore")
            storePassword = "android"
            keyAlias = "androiddebugkey"
            keyPassword = "android"
        }
    }

    val yuklemeImzasi = signingConfigs.findByName("yukleme")

    buildTypes {
        release {
            // Yukleme imzasi yalniz Play hattinda verilir (expo-build.yml > saat_tv):
            // anahtar EAS'te, CI onu ORG_GRADLE_PROJECT_yukleme* ozellikleriyle verir.
            // Ozellik yoksa (yerel/PR) bundleRelease IMZASIZ paket uretir, hata vermez.
            if (yuklemeImzasi != null) signingConfig = yuklemeImzasi
            isMinifyEnabled = false
            proguardFiles(getDefaultProguardFile("proguard-android-optimize.txt"), "proguard-rules.pro")
        }
    }
    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    buildFeatures {
        compose = true
        // BuildConfig.DEBUG: ekran görüntüsü hattının saniye döngüsünü dondurma ekstrası
        // yalnız debug derlemede okunur (AnaAktivite) — release davranışı değişmez.
        buildConfig = true
    }
    // Telefonla ortak saf Kotlin (rekat sayaci) ve ortak fikstur: tek dosya, iki uygulama.
    sourceSets {
        getByName("main").java.srcDir("../../android/ortak")
        getByName("test").resources.srcDir("../../android/ortak-test/resources")
        getByName("test").java.srcDir("../../android/ortak-test/java")
    }
    testOptions {
        unitTests.isReturnDefaultValues = true
    }
}

kotlin {
    compilerOptions {
        jvmTarget.set(org.jetbrains.kotlin.gradle.dsl.JvmTarget.JVM_17)
    }
}

/**
 * Hazir kadran: `:kadran` paketini Google'in dogrulayicisindan gecirir, pakete
 * `assets/default_watchface.apk` + `@string/default_wf_token` olarak koyar. Belirtec APK'nin
 * ozetine bagli → ikisi AYNI gorevde uretilir. Dogrulama duserse derleme de duser.
 */
abstract class KadranTask @Inject constructor(private val calistirici: ExecOperations) : DefaultTask() {
    @get:InputFile @get:PathSensitive(PathSensitivity.NONE)
    abstract val apk: RegularFileProperty
    @get:Classpath
    abstract val dogrulayici: ConfigurableFileCollection
    @get:Input
    abstract val uygulama: Property<String>
    @get:OutputDirectory
    abstract val varliklar: DirectoryProperty
    @get:OutputDirectory
    abstract val kaynaklar: DirectoryProperty

    @TaskAction
    fun uret() {
        val cikti = ByteArrayOutputStream()
        calistirici.javaexec {
            classpath = dogrulayici
            mainClass.set("com.google.android.wearable.watchface.validator.cli.DwfValidation")
            args("--apk_path=${apk.get().asFile}", "--package_name=${uygulama.get()}")
            standardOutput = cikti
            isIgnoreExitValue = true
        }
        val belirtec = Regex("generated token: (\\S+)").find(cikti.toString())?.groupValues?.get(1)
            ?: throw GradleException("Kadran dogrulanamadi:\n$cikti")
        apk.get().asFile.copyTo(varliklar.get().file("default_watchface.apk").asFile, overwrite = true)
        kaynaklar.get().file("values/kadran.xml").asFile.apply { parentFile.mkdirs() }.writeText(
            """<resources><string name="default_wf_token" translatable="false">$belirtec</string></resources>""",
        )
    }
}

val kadranDogrulayici: Configuration by configurations.creating

androidComponents.onVariants { varyant ->
    val gorev = tasks.register<KadranTask>("kadran${varyant.name.replaceFirstChar(Char::uppercase)}") {
        dependsOn(":kadran:assembleRelease")
        apk.set(rootProject.file("kadran/build/outputs/apk/release/kadran-release.apk"))
        dogrulayici.from(kadranDogrulayici)
        uygulama.set("com.furkanisikay.namazakisi")
    }
    varyant.sources.assets?.addGeneratedSourceDirectory(gorev, KadranTask::varliklar)
    varyant.sources.res?.addGeneratedSourceDirectory(gorev, KadranTask::kaynaklar)
}

dependencies {
    kadranDogrulayici(libs.kadran.dogrulayici)
    implementation(libs.wear.compose.material3)
    implementation(libs.wear.compose.foundation)
    implementation(libs.activity.compose)
    implementation(libs.wear.tiles)
    implementation(libs.wear.protolayout)
    implementation(libs.wear.protolayout.expression)
    implementation(libs.complications.data.source.ktx)
    implementation(libs.play.services.wearable)
    implementation(libs.wear.phone.interactions)
    implementation(libs.wear.remote.interactions)
    implementation(libs.wear.ongoing)
    implementation(libs.wear.ambient)
    implementation(libs.concurrent.futures)
    implementation(libs.coroutines.play.services)

    testImplementation(libs.junit)
    // Android'in org.json'u JVM birim testinde stub'dir ("Method not mocked") → gercek uygulama.
    testImplementation(libs.org.json)
}
