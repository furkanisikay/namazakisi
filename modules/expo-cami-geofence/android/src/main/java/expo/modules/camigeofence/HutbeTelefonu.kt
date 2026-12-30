package expo.modules.camigeofence

import android.app.ActivityManager
import android.app.AlarmManager
import android.app.KeyguardManager
import android.content.Context
import android.hardware.Sensor
import android.hardware.SensorEvent
import android.hardware.SensorEventListener
import android.hardware.SensorManager
import android.media.AudioManager
import android.os.Build
import android.os.Handler
import android.os.HandlerThread
import android.os.PowerManager
import android.provider.Settings
import expo.modules.camigeofence.cekirdek.HutbeTelefonKarari
import expo.modules.camigeofence.cekirdek.KullanimIzi
import expo.modules.camigeofence.cekirdek.TelefonAni
import org.json.JSONObject

/**
 * Cuma hutbesinde telefonuyla oynayana tek, sessiz hatırlatma.
 *
 * Yalnız Camideyim kişinin camide olduğunu bildiğinde ve hutbe penceresinde, dakikada bir
 * UYANDIRMAYAN alarmla yoklar (telefon uyuyorsa alarm da uyur; pil harcamaz). Karar
 * [HutbeTelefonKarari]'nda. Ekranda ne olduğu, hangi uygulamanın açık olduğu OKUNMAZ.
 * Pencereleri ve metni JS yazar (vakit hesabı ve dil orada).
 */
object HutbeTelefonu {
    const val ACTION_YOKLA = "expo.modules.camigeofence.HUTBE_YOKLA"
    private const val ISTEK_KODU = 7322
    private const val DOSYA = "namazakisi_hutbe"
    private const val AYAR = "ayar"
    private const val BAS = "bas"
    private const val SON = "son"
    private const val SOYLENEN = "soylenen"
    private const val OLCUM_MS = 1_500L
    // shortcut: masadaki ve eldeki telefonu ayıran sınır gerçek telefonlarda ölçülmedi, yanlış bildirim görülürse yükselt.
    private const val KIPIRTI = 0.15f

    private fun prefs(ctx: Context) = ctx.getSharedPreferences(DOSYA, Context.MODE_PRIVATE)
    private fun ayar(ctx: Context) = try { JSONObject(prefs(ctx).getString(AYAR, null) ?: "{}") } catch (_: Exception) { JSONObject() }
    private fun niyet(ctx: Context) = PlanliAlarm.pendingIntent(ctx, CamiGeofenceAlicisi::class.java, ACTION_YOKLA, ISTEK_KODU)

    /** Gelen alanlar eskisinin üstüne yazılır: `{acik?, baslik?, govde?, kanal?, pencereler?: [{bas, son}]}`. */
    @Synchronized
    fun ayariYaz(ctx: Context, gelen: JSONObject) {
        val a = ayar(ctx)
        gelen.keys().forEach { a.put(it, gelen.get(it)) }
        prefs(ctx).edit().putString(AYAR, a.toString()).apply()
        kur(ctx)
    }

    /** Sıradaki yoklamayı kurar ya da (camide değil, cuma değil, kapalı, söylendi) kaldırır. İdempotent. */
    @Synchronized
    fun kur(ctx: Context) {
        val simdi = System.currentTimeMillis()
        val am = ctx.getSystemService(Context.ALARM_SERVICE) as? AlarmManager ?: return
        val sirada = pencere(ctx, simdi)?.let { (bas, son) -> HutbeTelefonKarari.siradakiMs(simdi, bas, son) }
        if (sirada == null || (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S && !am.canScheduleExactAlarms())) {
            am.cancel(niyet(ctx))
            return
        }
        try {
            // RTC (WAKEUP değil): kapalı ekranı uyandırmaz. AllowWhileIdle: alıcıya algılayıcı okuma penceresi açar.
            am.setExactAndAllowWhileIdle(AlarmManager.RTC, sirada, niyet(ctx))
        } catch (_: SecurityException) { /* tam alarm izni yok: hatırlatma da yok */ }
    }

    /** İçinde bulunulan ya da bekleyen hutbe penceresi, camide kalış süresiyle sınırlı. */
    private fun pencere(ctx: Context, simdi: Long): Pair<Long, Long>? {
        val c = CamiDepo.camide(ctx)?.takeIf { it.cuma } ?: return null
        val a = ayar(ctx)
        if (!a.optBoolean("acik")) return null
        val dizi = a.optJSONArray("pencereler") ?: return null
        for (i in 0 until dizi.length()) {
            val p = dizi.optJSONObject(i) ?: continue
            val bas = p.optLong("bas")
            val son = minOf(p.optLong("son"), c.bitisMs)
            if (son > simdi && bas < c.bitisMs && bas != prefs(ctx).getLong(SOYLENEN, 0)) return bas to son
        }
        return null
    }

    /** Alarm geldi (arka plan iş parçacığında; algılayıcı için kısa süre bekler). */
    fun yokla(ctx: Context) {
        val simdi = System.currentTimeMillis()
        val p = pencere(ctx, simdi) ?: return
        if (simdi >= p.first) {
            val d = prefs(ctx)
            val iz = HutbeTelefonKarari.izle(KullanimIzi(d.getLong(BAS, 0), d.getLong(SON, 0)), simdi, HutbeTelefonKarari.oynuyorMu(an(ctx)))
            val ekranSuresi = Settings.System.getInt(ctx.contentResolver, Settings.System.SCREEN_OFF_TIMEOUT, 0).toLong()
            val soyle = HutbeTelefonKarari.soylensinMi(iz, HutbeTelefonKarari.gerekenMs(ekranSuresi))
            val e = d.edit().putLong(BAS, iz.basMs).putLong(SON, iz.sonMs)
            if (soyle) e.putLong(SOYLENEN, p.first)
            e.apply()
            if (soyle) {
                val a = ayar(ctx)
                CamiBildirimleri.telefonuBirak(ctx, a.optString("baslik"), a.optString("govde"), a.optString("kanal"))
            }
        }
        kur(ctx)
    }

    private fun an(ctx: Context): TelefonAni {
        val ekran = (ctx.getSystemService(Context.POWER_SERVICE) as PowerManager).isInteractive
        val kilit = (ctx.getSystemService(Context.KEYGUARD_SERVICE) as KeyguardManager).isKeyguardLocked
        val surec = ActivityManager.RunningAppProcessInfo().also { ActivityManager.getMyMemoryState(it) }
        val (cepte, kipirdiyor) = if (ekran && !kilit) algila(ctx) else null to null
        return TelefonAni(
            ekranAcik = ekran,
            kilitli = kilit,
            gorusmede = (ctx.getSystemService(Context.AUDIO_SERVICE) as AudioManager).mode != AudioManager.MODE_NORMAL,
            uygulamaOnde = surec.importance == ActivityManager.RunningAppProcessInfo.IMPORTANCE_FOREGROUND,
            cepte = cepte,
            kipirdiyor = kipirdiyor,
        )
    }

    /** Yakınlık ve ivmeölçer, [OLCUM_MS] boyunca. Algılayıcı yoksa ya da susarsa `null`. */
    private fun algila(ctx: Context): Pair<Boolean?, Boolean?> {
        val sm = ctx.getSystemService(Context.SENSOR_SERVICE) as? SensorManager ?: return null to null
        val is_ = HandlerThread("hutbe-algila").apply { start() }
        var cepte: Boolean? = null
        val az = FloatArray(3) { Float.MAX_VALUE }
        val cok = FloatArray(3) { -Float.MAX_VALUE }
        var sayi = 0
        val dinleyici = object : SensorEventListener {
            override fun onAccuracyChanged(s: Sensor?, d: Int) = Unit
            override fun onSensorChanged(e: SensorEvent) {
                if (e.sensor.type == Sensor.TYPE_PROXIMITY) {
                    cepte = e.values[0] < minOf(e.sensor.maximumRange, 5f)
                    return
                }
                sayi++
                for (i in 0..2) {
                    az[i] = minOf(az[i], e.values[i])
                    cok[i] = maxOf(cok[i], e.values[i])
                }
            }
        }
        try {
            val el = Handler(is_.looper)
            for (tur in intArrayOf(Sensor.TYPE_PROXIMITY, Sensor.TYPE_ACCELEROMETER)) {
                sm.getDefaultSensor(tur)?.let { sm.registerListener(dinleyici, it, SensorManager.SENSOR_DELAY_UI, el) }
            }
            Thread.sleep(OLCUM_MS)
        } finally {
            sm.unregisterListener(dinleyici)
            is_.quitSafely()
            is_.join(500) // değerler buradan sonra okunur: yazan iş parçacığı bitmiş olur
        }
        return cepte to if (sayi < 5) null else (0..2).any { cok[it] - az[it] > KIPIRTI }
    }
}
