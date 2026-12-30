package com.furkanisikay.namazakisi.ortak.rekat

import android.content.Context
import android.hardware.Sensor
import android.hardware.SensorEvent
import android.hardware.SensorEventListener
import android.hardware.SensorEventListener2
import android.hardware.SensorManager
import android.media.AudioAttributes
import android.os.Build
import android.os.Handler
import android.os.HandlerThread
import android.os.PowerManager
import android.os.SystemClock
import android.os.VibrationAttributes
import android.os.VibrationEffect
import android.os.Vibrator
import android.util.Log

/**
 * Algılayıcıları [RekatOturumu]'na bağlar; telefon ve saat AYNI dosyayı derler.
 *
 * PİL: üç kip vardır. Kendiliğinden izlemede telefon cepte değilken yalnız yakınlık algılayıcısı
 * açıktır; cepteyken ölçüm donanım kuyruğunda 10 sn'lik öbeklerle birikir (işlemci uyur); işlemci
 * yalnız namaz başlayınca (yere ilk inişten sonra) ya da kişi elle başlatınca sürekli uyanık kalır.
 * Ham ölçüm hiçbir yere yazılmaz.
 */
class RekatOlcer(
    context: Context,
    private val oturum: RekatOturumu,
    private val yer: SayacYeri,
    private val guc: TitresimGucu,
    private val cikti: (OturumCiktisi) -> Unit,
) : SensorEventListener2 {
    private enum class Kip { KAPALI, YAKINLIK, BEKLETMELI, CANLI }

    private val app = context.applicationContext
    private val sm = app.getSystemService(Context.SENSOR_SERVICE) as SensorManager
    private val isci = HandlerThread("Rekat").apply { start() }
    private val el = Handler(isci.looper)
    private val kilit = (app.getSystemService(Context.POWER_SERVICE) as PowerManager)
        .newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "namazakisi:rekat").apply { setReferenceCounted(false) }

    private val ivme = algilayici(Sensor.TYPE_ACCELEROMETER)
    private val donus = algilayici(Sensor.TYPE_GYROSCOPE)
    /** İki algılayıcı da işlemciyi kendi uyandırabiliyorsa bekletmeli ölçüm kilitsiz çalışır. */
    private val uyandiran = ivme?.isWakeUpSensor == true && donus?.isWakeUpSensor == true

    private var kip = Kip.KAPALI
    private var gecis = 0
    /** Bekletmeliden canlıya geçişte canlıdan gelenler; eskinin kuyruğu boşalınca sırayla işlenir. */
    private val bekleyen = ArrayList<Olcum>()
    private var canliyaGeciyor = false
    private var bitti = false
    private var sonGecti = 0L

    private val eslestirici = OrnekEslestirici { dt, ax, ay, az, wx, wy, wz ->
        if (!bitti) oturum.ornek(dt, ax, ay, az, wx, wy, wz)?.let(::ver)
    }

    private val yakinlikDinleyici = object : SensorEventListener {
        override fun onSensorChanged(e: SensorEvent) {
            if (bitti) return
            gecenSure()
            oturum.yakinlik(e.values[0] < minOf(5f, e.sensor.maximumRange))
            kipSec()
        }
        override fun onAccuracyChanged(s: Sensor?, d: Int) = Unit
    }

    private class Olcum(val tur: Int, val t: Long, val x: Float, val y: Float, val z: Float)

    private val canliDinleyici = object : SensorEventListener {
        override fun onSensorChanged(e: SensorEvent) {
            if (bitti) return
            val v = e.values
            if (canliyaGeciyor) bekleyen.add(Olcum(e.sensor.type, e.timestamp, v[0], v[1], v[2]))
            else isle(e.sensor.type, e.timestamp, v[0], v[1], v[2])
        }
        override fun onAccuracyChanged(s: Sensor?, d: Int) = Unit
    }

    private fun algilayici(tur: Int): Sensor? = sm.getDefaultSensor(tur, true) ?: sm.getDefaultSensor(tur)

    fun basla() = calistir {
        if (yer == SayacYeri.CEP) yakinlikAlgilayici(sm)?.let { sm.registerListener(yakinlikDinleyici, it, SensorManager.SENSOR_DELAY_NORMAL, el) }
        kipSec()
    }

    /** Oturuma dokunan her iş ölçüm iş parçacığında koşar. */
    fun calistir(yap: () -> Unit) { el.post { if (!bitti) yap() } }

    /** İzleme penceresinin sonu (alarm): ölçüm kapalıyken süre yalnız buradan ilerler. */
    fun sureyiIslet() = calistir { gecenSure(); kipSec() }

    fun kapat() = calistir {
        bitti = true
        sm.unregisterListener(yakinlikDinleyici)
        olcumuBirak()
        if (kilit.isHeld) kilit.release()
        isci.quitSafely()
    }

    private fun gecenSure() {
        if (kip != Kip.YAKINLIK) return
        val simdi = SystemClock.elapsedRealtime()
        oturum.gecti((simdi - sonGecti) / 1000.0)?.let(::ver)
        sonGecti = simdi
    }

    private fun ver(c: OturumCiktisi) {
        if (c.titresim != 0) titret(app, c.titresim, guc)
        cikti(c)
    }

    private fun kipSec() {
        if (bitti || gecis > 0) return
        val yeni = when {
            !oturum.olcumGerek -> Kip.YAKINLIK
            oturum.canliGerek -> Kip.CANLI
            else -> Kip.BEKLETMELI
        }
        if (yeni == kip) return
        // Secdeden kalkışa denk gelen yarım saniyelik boşluk bile ilk rekâtı yutuyordu: canlı ölçüm
        // eskisi kapanmadan açılır, eskinin kuyruğu boşalınca kaldığı yerden sürer.
        if (kip == Kip.BEKLETMELI && yeni == Kip.CANLI) {
            canliyaGeciyor = true
            gecis = 2
            kilit.acquire(KILIT_EN_UZUN_MS)
            dinle(canliDinleyici, 0)
            sm.flush(this)
            el.postDelayed({ if (gecis > 0) { gecis = 0; kipSecKesin() } }, 1_500)
            return
        }
        // Kuyrukta bekleyen örnekler kaybolmasın: önce boşalt, sonra geç.
        if (kip == Kip.BEKLETMELI && sm.flush(this)) {
            gecis = 2
            el.postDelayed({ if (gecis > 0) { gecis = 0; kipSecKesin() } }, 1_500)
            return
        }
        gec(yeni)
    }

    private fun kipSecKesin() {
        if (bitti) return
        if (canliyaGeciyor) {
            canliyaGeciyor = false
            sm.unregisterListener(this)
            kip = Kip.CANLI
            for (o in bekleyen) if (!bitti) isle(o.tur, o.t, o.x, o.y, o.z)
            bekleyen.clear()
            return
        }
        gec(if (!oturum.olcumGerek) Kip.YAKINLIK else if (oturum.canliGerek) Kip.CANLI else Kip.BEKLETMELI)
    }

    private fun gec(yeni: Kip) {
        if (yeni == kip) return
        olcumuBirak()
        eslestirici.sifirla()
        kip = yeni
        sonGecti = SystemClock.elapsedRealtime()
        val olc = yeni == Kip.BEKLETMELI || yeni == Kip.CANLI
        if (olc && (yeni == Kip.CANLI || !uyandiran)) kilit.acquire(KILIT_EN_UZUN_MS) else if (kilit.isHeld) kilit.release()
        if (!olc) return
        if (yeni == Kip.CANLI) dinle(canliDinleyici, 0) else dinle(this, BEKLETME_US)
    }

    private fun dinle(kim: SensorEventListener, beklet: Int) {
        for (s in listOfNotNull(ivme, donus)) {
            if (!sm.registerListener(kim, s, ORNEK_US, beklet, el)) Log.w("Rekat", "Algilayici acilamadi: ${s.name}")
        }
    }

    private fun olcumuBirak() {
        sm.unregisterListener(this)
        sm.unregisterListener(canliDinleyici)
    }

    override fun onSensorChanged(e: SensorEvent) {
        if (bitti) return
        val v = e.values
        isle(e.sensor.type, e.timestamp, v[0], v[1], v[2])
    }

    private fun isle(tur: Int, t: Long, x: Float, y: Float, z: Float) {
        if (tur == Sensor.TYPE_GYROSCOPE) eslestirici.donus(t, x, y, z) else eslestirici.ivme(t, x, y, z)
        kipSec()
    }

    override fun onFlushCompleted(s: Sensor?) {
        if (gecis > 0 && --gecis == 0) kipSecKesin()
    }

    override fun onAccuracyChanged(s: Sensor?, d: Int) = Unit

    companion object {
        private const val ORNEK_US = 20_000
        private const val BEKLETME_US = 10_000_000
        private const val KILIT_EN_UZUN_MS = 130 * 60_000L

        private fun yakinlikAlgilayici(sm: SensorManager) = sm.getDefaultSensor(Sensor.TYPE_PROXIMITY)

        fun yakinlikVarMi(context: Context): Boolean =
            yakinlikAlgilayici(context.getSystemService(Context.SENSOR_SERVICE) as SensorManager) != null

        /** İvme ve jiroskop yoksa sayılamaz (bazı ucuz telefon ve saatler). */
        fun destekleniyorMu(context: Context): Boolean {
            val sm = context.getSystemService(Context.SENSOR_SERVICE) as? SensorManager ?: return false
            return sm.getDefaultSensor(Sensor.TYPE_ACCELEROMETER) != null && sm.getDefaultSensor(Sensor.TYPE_GYROSCOPE) != null
        }

        /** Alarm kullanımıyla titrer: sessizde ve Rahatsız Etmeyin'de de hissedilir, ses çıkarmaz. */
        @Suppress("DEPRECATION")
        fun titret(context: Context, titresim: Int, guc: TitresimGucu) {
            val desen = RekatOturumu.desen(titresim, guc)
            val v = context.getSystemService(Context.VIBRATOR_SERVICE) as? Vibrator ?: return
            val ses = AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_ALARM).build()
            try {
                fun dalga() =
                    if (guc.genlik > 0 && v.hasAmplitudeControl()) VibrationEffect.createWaveform(desen, IntArray(desen.size) { if (it % 2 == 1) guc.genlik else 0 }, -1)
                    else VibrationEffect.createWaveform(desen, -1)
                when {
                    Build.VERSION.SDK_INT >= 33 -> v.vibrate(
                        dalga(),
                        VibrationAttributes.createForUsage(VibrationAttributes.USAGE_ALARM),
                    )
                    Build.VERSION.SDK_INT >= 26 -> v.vibrate(dalga(), ses)
                    else -> v.vibrate(desen, -1, ses)
                }
            } catch (e: Exception) {
                Log.w("Rekat", "Titretilemedi", e)
            }
        }
    }
}
