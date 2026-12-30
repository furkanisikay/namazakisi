package expo.modules.countdownnotification

import android.app.AlarmManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.content.SharedPreferences
import android.os.Build
import android.util.Log
import org.json.JSONObject

/**
 * Sesli anons (TTS) alarmlarini planlar ve iptal eder.
 *
 * MIMARI KARARI: Foreground Service KULLANILMAZ.
 * Exact alarm -> [AnonsReceiver] -> `goAsync()` penceresinde TTS konusur.
 * Kisa anons (1-3 sn) bu ~10 sn'lik pencereye rahat sigar; boylece Android 14+
 * `foregroundServiceType` zorunlulugu (mediaPlayback / specialUse) ve buna bagli
 * Play Store inceleme/red riski hic dogmaz. Yeni FGS izni de gerekmez.
 *
 * Planlanan anonslar SharedPreferences'ta tutulur; boylece surec olduruldukten sonra
 * bile "tumunu iptal et" (yeniden planlama oncesi temizlik) calisir.
 *
 * YENIDEN BASLATMA: Android cihaz kapaninca TUM alarmlari siler. Tetik zamani ve
 * cozulmus metin de saklanir; [AnonsYenidenKurucu] BOOT_COMPLETED /
 * MY_PACKAGE_REPLACED'te [yenidenKur] ile gecmisi atip kalani yeniden kurar.
 * Aksi halde telefon yeniden baslayinca sesli anonslar, uygulama acilana ya da
 * 15 dk'lik arka plan gorevi kosana kadar (Samsung'un uyku kisitinda gunlerce)
 * susardi.
 */
object AnonsZamanlayici {
    private const val ETIKET = "AnonsZamanlayici"
    private const val KAYIT_DOSYASI = "muhafiz_anons_kayit"
    /** Her anons KENDI anahtarinda: `a:<id>` -> `{t, m}`. Tek JSON'da tutmak N anonsu N kez yazardi. */
    private const val KAYIT_ONEKI = "a:"
    /** Eski bicim (id kumesi + tek JSON); ilk okumada yeni anahtarlara tasinir. */
    private const val ESKI_IDLER = "planli_idler"
    private const val ESKI_DETAY = "planli_anons_detay"

    /**
     * Kayit defterinin TEK kilidi. Okuma-degistir-yaz adimlari
     * farkli thread'lerden gelir: JS `planlaAnons` (expo modul kuyrugu) ile RN
     * `MuhafizAlarm.sahipliIptalEt` (native-modules thread'i) paralel calisir;
     * kilitsiz kayip guncelleme kurulu alarmi kayittan dusurur → iptal/Kıldım onu
     * bulamaz, "hayalet" anons konusur. JVM monitorleri yeniden girilebilir (ic ice alinir).
     */
    private val kilit = Any()

    /** CountdownReceiver'in istek kodu araligiyla (id.hashCode + 0) carpismasin diye kaydirilir. */
    private fun istekKodu(id: String): Int = (id.hashCode() and 0x7FFFFFFF) % 1_000_000 + 900_000

    private fun defter(context: Context): SharedPreferences {
        val prefs = context.getSharedPreferences(KAYIT_DOSYASI, Context.MODE_PRIVATE)
        if (!prefs.contains(ESKI_IDLER) && !prefs.contains(ESKI_DETAY)) return prefs
        val detay = try { JSONObject(prefs.getString(ESKI_DETAY, null) ?: "{}") } catch (_: Exception) { JSONObject() }
        val idler = prefs.getStringSet(ESKI_IDLER, null).orEmpty() + detay.keys().asSequence()
        val yazici = prefs.edit().remove(ESKI_IDLER).remove(ESKI_DETAY)
        idler.forEach { yazici.putString(KAYIT_ONEKI + it, detay.optJSONObject(it)?.toString() ?: "{}") }
        yazici.apply()
        return prefs
    }

    /** Kayitli butun anonslar: id -> `{t, m}` (bozuk kayit bos nesne). */
    private fun kayitlar(context: Context): Map<String, JSONObject> =
        defter(context).all.entries.filter { it.key.startsWith(KAYIT_ONEKI) }.associate { (anahtar, ham) ->
            anahtar.removePrefix(KAYIT_ONEKI) to
                (try { JSONObject(ham as String) } catch (_: Exception) { JSONObject() })
        }

    /**
     * Alarm PendingIntent'i. `AlarmManager.cancel` Intent'leri `filterEquals` ile
     * karsilastirir (extras HARIC) -> iptal ederken metni tekrar vermek gerekmez.
     */
    private fun anonsIntenti(context: Context, id: String, metin: String): PendingIntent {
        val intent = Intent(context, AnonsReceiver::class.java).apply {
            action = AnonsReceiver.ACTION_ANONS
            putExtra(AnonsReceiver.EXTRA_ID, id)
            putExtra(AnonsReceiver.EXTRA_METIN, metin)
        }
        return PendingIntent.getBroadcast(
            context,
            istekKodu(id),
            intent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )
    }

    fun planla(context: Context, id: String, tetikZamanMs: Long, metin: String) {
        synchronized(kilit) {
            if (id.isEmpty() || metin.isBlank()) return
            if (tetikZamanMs <= System.currentTimeMillis()) return

            val alarmYoneticisi = context.getSystemService(Context.ALARM_SERVICE) as? AlarmManager ?: return
            val pendingIntent = anonsIntenti(context, id, metin)

            try {
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
                    if (alarmYoneticisi.canScheduleExactAlarms()) {
                        alarmYoneticisi.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, tetikZamanMs, pendingIntent)
                    } else {
                        // Tam alarm izni yoksa yaklasik alarm: anons birkac dakika kayabilir
                        // ama tamamen kaybolmaz (bildirim zaten ayrica cikiyor).
                        alarmYoneticisi.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, tetikZamanMs, pendingIntent)
                    }
                } else {
                    alarmYoneticisi.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, tetikZamanMs, pendingIntent)
                }

                defter(context).edit()
                    .putString(KAYIT_ONEKI + id, JSONObject().put("t", tetikZamanMs).put("m", metin).toString())
                    .apply()
            } catch (e: Exception) {
                Log.e(ETIKET, "Anons alarmi kurulamadi: ${e.message}")
            }
        }
    }

    /**
     * Cihaz yeniden baslayinca / uygulama guncellenince kayitli anonslari yeniden
     * kurar. Gecmis zamanlilar atilir (gec konusan anons yanlis bilgi verir).
     * @return yeniden kurulan anons sayisi
     */
    fun yenidenKur(context: Context): Int = synchronized(kilit) {
        val simdi = System.currentTimeMillis()
        val (gelecek, gecersiz) = kayitlar(context).entries
            .partition { (_, o) -> o.optLong("t") > simdi && o.optString("m").isNotBlank() }
        val yazici = defter(context).edit()
        gecersiz.forEach { yazici.remove(KAYIT_ONEKI + it.key) }
        yazici.apply()
        gelecek.forEach { (id, o) -> planla(context, id, o.getLong("t"), o.getString("m")) }
        return gelecek.size
    }

    /**
     * Kayıtlı bir anonsu AYNI kimlik ve AYNI metinle yeni ana taşır (saat W3: saatte
     * ertelenen uyandırmanın telefon yedeği). Metin kendi kaydından okunur — çağıranın
     * metni bilmesine gerek yok. Kayıt yoksa ya da yeni an geçmişse hiçbir şey yapmaz.
     * @return taşındıysa true
     */
    fun yenidenZamanla(context: Context, id: String, yeniTetikMs: Long): Boolean = synchronized(kilit) {
        val metin = kayitlar(context)[id]?.optString("m").orEmpty()
        if (metin.isBlank() || yeniTetikMs <= System.currentTimeMillis()) return@synchronized false
        planla(context, id, yeniTetikMs, metin)
        kayitlar(context)[id]?.optLong("t", 0L) == yeniTetikMs
    }

    fun iptal(context: Context, id: String) {
        if (id.isNotEmpty()) topluIptal(context, listOf(id))
    }

    /** Alarmlari iptal eder, kayitlari TEK yazimla siler. */
    private fun topluIptal(context: Context, idler: Collection<String>) {
        synchronized(kilit) {
            if (idler.isEmpty()) return
            val alarmYoneticisi = context.getSystemService(Context.ALARM_SERVICE) as? AlarmManager
            val yazici = defter(context).edit()
            idler.forEach { id ->
                try {
                    alarmYoneticisi?.cancel(anonsIntenti(context, id, ""))
                } catch (e: Exception) {
                    Log.e(ETIKET, "Anons alarmi iptal edilemedi: ${e.message}")
                }
                yazici.remove(KAYIT_ONEKI + id)
            }
            yazici.apply()
        }
    }

    /**
     * Kayıtlı anonslardan [esles] koşuluna uyanların hepsini iptal eder (issue #299:
     * bildirimdeki "Kıldım" o vaktin TÜM anonslarını JS'i beklemeden susturur).
     * Anons bildirimle AYNI kimliği taşır, ama sesli-yalnız adımın bildirimi hiç
     * planlanmamış olabilir → bildirim mağazasından değil, BU kayıttan seçilir.
     * @return iptal edilen kimlikler
     */
    fun eslesenleriIptalEt(context: Context, esles: (String) -> Boolean): List<String> = synchronized(kilit) {
        val secilen = kayitlar(context).keys.filter(esles)
        topluIptal(context, secilen)
        return secilen
    }

    fun tumunuIptal(context: Context) {
        eslesenleriIptalEt(context) { true }
    }

    /**
     * Gelecekte tetiklenecek (BEKLEYEN) anons alarmi sayisi — bildirim sinirı
     * rehberinin olcumu (issue #298). Gecmis/bozuk kayit sayilmaz: alarm ya
     * zaten tetiklendi ya da hic kurulmadi; sistemin havuzunda degiller.
     */
    fun bekleyenSayisi(context: Context): Int = synchronized(kilit) {
        val simdi = System.currentTimeMillis()
        kayitlar(context).values.count { it.optLong("t") > simdi }
    }

    /** Alarm tetiklendikten sonra kaydi temizler (alarm zaten tuketildi). */
    fun kayittanCikar(context: Context, id: String) {
        synchronized(kilit) { defter(context).edit().remove(KAYIT_ONEKI + id).apply() }
    }
}
