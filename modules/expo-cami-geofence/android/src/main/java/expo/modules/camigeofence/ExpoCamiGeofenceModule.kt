package expo.modules.camigeofence

import android.content.ActivityNotFoundException
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.provider.Settings
import android.util.Log
import expo.modules.camigeofence.cekirdek.AyarEkraniKarari
import expo.modules.camigeofence.cekirdek.AyarHedefi
import expo.modules.camigeofence.cekirdek.CamiSabitleri
import expo.modules.camigeofence.cekirdek.IzlemeKipi
import expo.modules.kotlin.Promise
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import org.json.JSONArray
import org.json.JSONObject

/**
 * Camideyim (#297) + Namaz modu (#277) JS köprüsü. Karar native'dedir; JS ayar
 * okur/yazar, vakit pencerelerini ve mod planını gönderir, günlüğü okur.
 *
 * Tüm çağrılar `AsyncFunction` (modül kuyruğu): SharedPreferences, varlık okuma,
 * binder çağrıları JS thread'ini bloklamasın (AGENTS.md ANR dersi). Karmaşık
 * veriler JSON dizesi olarak taşınır (sözleşme JS tarafında `src/index.ts`).
 */
class ExpoCamiGeofenceModule : Module() {

    private fun ctx(): Context? = appContext.reactContext?.applicationContext

    /**
     * Sistem ekranını açar. Bulunamayan / izin verilmeyen ekran `false` döner
     * (çağıran sıradaki yedeğe geçer). NEW_TASK: Ayarlar kendi görevinde açılsın;
     * orada bir çöküş uygulamanın görevini sürüklemesin.
     */
    private fun ekraniAc(intent: Intent): Boolean {
        intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        return try {
            val aktivite = appContext.currentActivity
            if (aktivite != null) {
                aktivite.startActivity(intent)
            } else {
                val c = ctx() ?: return false
                c.startActivity(intent)
            }
            true
        } catch (_: ActivityNotFoundException) {
            false
        } catch (e: SecurityException) {
            Log.w("CamiGeofence", "Ayar ekrani acilamadi: ${e.message}")
            false
        } catch (e: RuntimeException) {
            Log.w("CamiGeofence", "Ayar ekrani acilamadi: ${e.javaClass.simpleName}")
            false
        }
    }

    private fun hedefNiyeti(c: Context, hedef: AyarHedefi): Intent? = when (hedef) {
        AyarHedefi.DND_UYGULAMA ->
            Intent("android.settings.NOTIFICATION_POLICY_ACCESS_DETAIL_SETTINGS").setData(Uri.fromParts("package", c.packageName, null))
        AyarHedefi.DND_ERISIMI -> Intent(Settings.ACTION_NOTIFICATION_POLICY_ACCESS_SETTINGS)
        AyarHedefi.KURAL_AYARI -> {
            val id = NamazModu.kuralId(c)
            if (id != null && Build.VERSION.SDK_INT >= Build.VERSION_CODES.VANILLA_ICE_CREAM) {
                Intent(Settings.ACTION_AUTOMATIC_ZEN_RULE_SETTINGS).putExtra(Settings.EXTRA_AUTOMATIC_ZEN_RULE_ID, id)
            } else {
                null
            }
        }
        AyarHedefi.MODLAR -> Intent("android.settings.ZEN_MODE_SETTINGS")
        AyarHedefi.UYGULAMA_AYRINTI ->
            Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS).setData(Uri.fromParts("package", c.packageName, null))
    }

    /** Hedefleri sırayla dener; ilk açılanda durur. */
    private fun siraylaAc(c: Context, hedefler: List<AyarHedefi>): Boolean =
        hedefler.any { h -> hedefNiyeti(c, h)?.let { ekraniAc(it) } == true }

    /** Süresi geçmiş camide hâli / mod kaynakları + plan zinciri. Asla fırlatmaz. */
    private fun tutarlilikDenetle(c: Context) {
        try {
            CamiDurumu.yenidenKur(c)
            NamazModuZamanlayici.uygula(c)
        } catch (e: Exception) {
            Log.w("CamiGeofence", "Tutarlilik denetimi yapilamadi: ${e.message}")
        }
    }

    override fun definition() = ModuleDefinition {
        Name("ExpoCamiGeofence")

        Events("onCamiOlayi")

        OnCreate {
            CamiOlaylari.dinleyici = { tur -> sendEvent("onCamiOlayi", mapOf("tur" to tur)) }
            // Force-stop / OEM uyku kısıtı üst süre alarmını silmiş olabilir: uygulama
            // açılır açılmaz süresi geçmiş camide hâli ve Namaz modu kaynakları
            // düşsün (Rahatsız Etmeyin üst süreden uzun açık kalmasın). Disk + binder
            // işi → JS thread'inde değil.
            ctx()?.let { c -> Thread { tutarlilikDenetle(c) }.start() }
        }

        OnDestroy {
            CamiOlaylari.dinleyici = null
        }

        // ------------------------------------------------------------ Camideyim
        AsyncFunction("durumAl") { promise: Promise ->
            val c = ctx()
            if (c == null) {
                promise.resolve("{}")
                return@AsyncFunction
            }
            CamiDurumu.yenidenKur(c)
            val veri = CamiVeriKaynagi.al(c)
            promise.resolve(
                JSONObject()
                    .put("veriVar", veri != null)
                    .put("kayitSayisi", veri?.kayitSayisi ?: 0)
                    .put("veriZamani", veri?.veriZamani ?: 0)
                    .put("izin", CamiIzleyici.izinDurumu(c))
                    .put("izlenenSayisi", CamiDepo.izlenenler(c).size)
                    .put("camide", CamiDepo.camide(c)?.json() ?: JSONObject.NULL)
                    .put("soru", CamiDepo.soru(c)?.json() ?: JSONObject.NULL)
                    .put("sessizBitisMs", CamiDepo.sessizBitisMs(c))
                    .put("namazModu", NamazModu.durumJson(c))
                    .toString()
            )
        }

        /**
         * Muhafız sessizliğinin bittiği an (ms) ya da 0 — muhafız teslimcisi her
         * planlama turunda sorar (camideyken acil kanal kullanılmaz). Hafif:
         * cami verisine dokunmaz.
         */
        AsyncFunction("sessizBitisMs") { promise: Promise ->
            promise.resolve(ctx()?.let { CamiDepo.sessizBitisMs(it).toDouble() } ?: 0.0)
        }

        AsyncFunction("ayarlariAl") { promise: Promise ->
            promise.resolve(ctx()?.let { CamiDepo.ayarlarHam(it).toString() } ?: "{}")
        }

        /** Ayarı yazar, izlemeyi [lat],[lng]'ye göre yeniden kurar (konum yoksa son merkez). */
        AsyncFunction("ayarlariYaz") { json: String, lat: Double?, lng: Double?, promise: Promise ->
            val c = ctx()
            if (c == null) {
                promise.resolve("hata")
                return@AsyncFunction
            }
            val yazilan = try { CamiDepo.ayarlariYaz(c, JSONObject(json)) } catch (_: Exception) { null }
            if (yazilan == null) {
                promise.resolve("hata")
                return@AsyncFunction
            }
            HassasIzleyici.ayarDegisti(c)
            if (!yazilan.getBoolean("aktif")) {
                CamiIzleyici.kaldir(c)
                CamiDurumu.bitir(c, "kapatildi")
                promise.resolve("kapali")
                return@AsyncFunction
            }
            val bitti: (String) -> Unit = { promise.resolve(it) }
            if (lat != null && lng != null) CamiIzleyici.kur(c, lat, lng, IzlemeKipi.KURULUM, bitti)
            else CamiIzleyici.sonMerkezeGoreKur(c, bitti)
        }

        /**
         * Süresi geçmiş camide hâlini ve Namaz modu kaynaklarını düşürür (15 dk'lık
         * görev her turda çağırır — üst süre alarmı OEM kısıtıyla silinse bile
         * Rahatsız Etmeyin üst süreden uzun açık kalmasın).
         */
        AsyncFunction("suresiGecenleriTemizle") { promise: Promise ->
            ctx()?.let { tutarlilikDenetle(it) }
            promise.resolve(null)
        }

        /** Vakit kapısı pencereleri (JS hesaplar: giriş −20/+60, cuma −90/+90). */
        AsyncFunction("pencereleriYaz") { json: String, promise: Promise ->
            ctx()?.let { c -> try { CamiDepo.pencereleriYaz(c, JSONArray(json)); HassasIzleyici.kur(c) } catch (_: Exception) { /* bozuk yok sayılır */ } }
            promise.resolve(null)
        }

        /** Hutbede telefon hatırlatması: ayar, metin ve hutbe pencereleri (yalnız gelen alanlar yazılır). */
        AsyncFunction("hutbeTelefonunuYaz") { json: String, promise: Promise ->
            ctx()?.let { c -> try { HutbeTelefonu.ayariYaz(c, JSONObject(json)) } catch (_: Exception) { /* bozuk yok sayılır */ } }
            promise.resolve(null)
        }

        /**
         * İzlemeyi yeni bir merkeze göre tazele (konum değişimi, 15 dk görevi). Merkez
         * BAYAT sayılır: canlı taze merkezi ezmez, değişiklik yoksa "degismedi".
         */
        AsyncFunction("izlemeyiTazele") { lat: Double, lng: Double, promise: Promise ->
            val c = ctx()
            if (c != null) CamiDurumu.yenidenKur(c)
            if (c == null || !CamiDepo.ayarlar(c).aktif) {
                promise.resolve("kapali")
                return@AsyncFunction
            }
            CamiIzleyici.kur(c, lat, lng, IzlemeKipi.PERIYODIK) { promise.resolve(it) }
        }

        /**
         * Yakındaki camiler (ayar listesi + harita) — en yakın [k], mesafe sıralı.
         * Harita bina sınırını çizebilsin diye poligon da döner ([[enlem, boylam], …]).
         */
        AsyncFunction("yakinCamiler") { lat: Double, lng: Double, k: Int, promise: Promise ->
            val c = ctx()
            val veri = c?.let { CamiVeriKaynagi.al(it) }
            val a = JSONArray()
            veri?.enYakinlar(lat, lng, k.coerceIn(1, 150), CamiSabitleri.ARAMA_AZAMI_M)?.forEach { e ->
                val k_ = e.kayit
                val pol = k_.poligon?.let { p -> JSONArray().apply { p.forEach { put(JSONArray().put(it[0]).put(it[1])) } } }
                a.put(
                    JSONObject().put("id", k_.id).put("ad", k_.ad).put("lat", k_.lat).put("lng", k_.lng)
                        .put("yaricapM", k_.yaricapM).put("poligonVar", k_.poligon != null).put("mesafeM", e.mesafeM)
                        .put("poligon", pol ?: JSONObject.NULL)
                )
            }
            promise.resolve(a.toString())
        }

        /** Uygulama içinden soruyu cevaplar: true = Namaz modunu aç, false = Hayır. */
        AsyncFunction("soruyuCevapla") { evet: Boolean, promise: Promise ->
            ctx()?.let { if (evet) CamiDurumu.soruyuKabulEt(it) else CamiDurumu.soruyuReddet(it) }
            promise.resolve(null)
        }

        // -------------------------------------------------- hassas algılama (kat + oda)
        AsyncFunction("hassasDurumu") { promise: Promise ->
            promise.resolve(ctx()?.let { HassasIzleyici.durumJson(it).toString() } ?: "{}")
        }

        /** "Şu an içindeyim": birkaç saniye ölçer. @return "tamam" | "wifiYok" | "hata" */
        AsyncFunction("hassasTanit") { yerId: String, promise: Promise ->
            val c = ctx()
            if (c == null) promise.resolve("hata") else HassasIzleyici.tanit(c, yerId) { promise.resolve(it) }
        }

        AsyncFunction("hassasUnut") { yerId: String, promise: Promise ->
            ctx()?.let { HassasIzleyici.unut(it, yerId) }
            promise.resolve(null)
        }

        AsyncFunction("hassasHatirlat") { yerId: String, acik: Boolean, promise: Promise ->
            ctx()?.let { HassasIzleyici.hatirlat(it, yerId, acik) }
            promise.resolve(null)
        }

        AsyncFunction("gunlukAl") { promise: Promise ->
            promise.resolve(ctx()?.let { CamiGunluk.tumu(it) } ?: "[]")
        }

        AsyncFunction("gunluguTemizle") { promise: Promise ->
            ctx()?.let { CamiGunluk.temizle(it) }
            promise.resolve(null)
        }

        /** Camide hâlini kullanıcı uygulamadan bitirir. */
        AsyncFunction("camidenCik") { promise: Promise ->
            ctx()?.let { CamiDurumu.bitir(it, "kapatildi") }
            promise.resolve(null)
        }

        AsyncFunction("kildimBekleyenleriAl") { promise: Promise ->
            promise.resolve(ctx()?.let { CamiKildimKuyrugu.tumu(it) } ?: "[]")
        }

        AsyncFunction("kildimTamamlandi") { id: String, promise: Promise ->
            ctx()?.let { CamiKildimKuyrugu.tamamlandi(it, id) }
            promise.resolve(null)
        }

        AsyncFunction("kildimBasarisiz") { id: String, promise: Promise ->
            ctx()?.let { CamiKildimKuyrugu.basarisiz(it, id) }
            promise.resolve(null)
        }

        // ------------------------------------------------------------ Namaz modu
        AsyncFunction("namazModuDurumu") { promise: Promise ->
            promise.resolve(ctx()?.let { NamazModu.durumJson(it).toString() } ?: "{}")
        }

        /** @return "tamam" | "erisimYok" | "hata" */
        AsyncFunction("namazModuAyarlariniYaz") { json: String, promise: Promise ->
            val c = ctx()
            if (c == null) {
                promise.resolve("hata")
                return@AsyncFunction
            }
            val sonuc = try { NamazModu.ayarlariYaz(c, JSONObject(json)) } catch (_: Exception) { "hata" }
            NamazModuZamanlayici.uygula(c)
            promise.resolve(sonuc)
        }

        /** Zamana bağlı pencereler [{bas, son, tur}] — JS hesaplar. */
        AsyncFunction("namazModuPlaniniYaz") { json: String, promise: Promise ->
            ctx()?.let { c -> try { NamazModuZamanlayici.planiYaz(c, JSONArray(json)) } catch (_: Exception) { /* bozuk */ } }
            promise.resolve(null)
        }

        /** "Kıldım" (uygulama içi / bildirim) → bu turun modu kapanır (ayar açıksa). */
        AsyncFunction("namazModuKildim") { promise: Promise ->
            ctx()?.let { c -> if (NamazModu.ayarlar(c).kildimKapat && NamazModu.aktifMi(c)) NamazModu.tumunuKapat(c, kullanici = true) }
            promise.resolve(null)
        }

        AsyncFunction("namazModuAktifTurlari") { promise: Promise ->
            promise.resolve(ctx()?.let { JSONArray(NamazModu.aktifTurlar(it)).toString() } ?: "[]")
        }

        /**
         * Rahatsız Etmeyin erişimi ekranı (izin İSTENMEZ, ekran açılır).
         * @return "zatenVar" (erişim var → yönlendirme YOK) | "acildi" | "acilamadi"
         */
        AsyncFunction("erisimAyariniAc") { promise: Promise ->
            val c = ctx()
            if (c == null) {
                promise.resolve("acilamadi")
                return@AsyncFunction
            }
            val hedefler = AyarEkraniKarari.erisimEkranlari(NamazModu.erisimVarMi(c))
            when {
                hedefler.isEmpty() -> promise.resolve("zatenVar")
                siraylaAc(c, hedefler) -> promise.resolve("acildi")
                else -> promise.resolve("acilamadi")
            }
        }

        /**
         * Modun ayar ekranı: API 35+ kurala özgü sayfa (Samsung HARİÇ — iç testte
         * Ayarlar'ı çökertti), yoksa genel Modlar / Rahatsız Etmeyin ekranı.
         */
        AsyncFunction("modAyarlariniAc") { promise: Promise ->
            val c = ctx()
            if (c == null) {
                promise.resolve(false)
                return@AsyncFunction
            }
            val hedefler = AyarEkraniKarari.modEkranlari(Build.VERSION.SDK_INT, Build.MANUFACTURER, NamazModu.kuralId(c))
            promise.resolve(siraylaAc(c, hedefler))
        }
    }
}
