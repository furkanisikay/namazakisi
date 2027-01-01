package expo.modules.camigeofence

import android.annotation.SuppressLint
import android.content.Context
import android.hardware.Sensor
import android.hardware.SensorEvent
import android.hardware.SensorEventListener
import android.hardware.SensorManager
import android.net.wifi.WifiManager
import android.os.Handler
import android.os.HandlerThread
import android.os.SystemClock
import expo.modules.camigeofence.cekirdek.HassasKarar
import java.util.Collections

/** Hassas algılamanın iki ölçümü. İkisi de ÇAĞIRAN iş parçacığını bekletir (arka planda çağırın). */
object HassasOlcer {
    private const val BASINC_MS = 2_500L
    private const val TARAMA_MS = 6_000L
    /** Bundan eski tarama başka bir kata ait olabilir. */
    private const val TAZE_MS = 60_000L

    private fun basincOlcer(ctx: Context): Pair<SensorManager, Sensor>? =
        (ctx.getSystemService(Context.SENSOR_SERVICE) as? SensorManager)?.let { sm -> sm.getDefaultSensor(Sensor.TYPE_PRESSURE)?.let { sm to it } }

    fun basincVarMi(ctx: Context): Boolean = basincOlcer(ctx) != null

    /** Basıncın kısa ortancası (hPa); algılayıcı yoksa ya da susarsa null. */
    fun basinc(ctx: Context): Double? {
        val (sm, algilayici) = basincOlcer(ctx) ?: return null
        val is_ = HandlerThread("hassas-basinc").apply { start() }
        val degerler = Collections.synchronizedList(ArrayList<Float>())
        val dinleyici = object : SensorEventListener {
            override fun onAccuracyChanged(s: Sensor?, d: Int) = Unit
            override fun onSensorChanged(e: SensorEvent) { degerler.add(e.values[0]) }
        }
        try {
            sm.registerListener(dinleyici, algilayici, SensorManager.SENSOR_DELAY_UI, Handler(is_.looper))
            Thread.sleep(BASINC_MS)
        } finally {
            sm.unregisterListener(dinleyici)
            is_.quitSafely()
            is_.join(500)
        }
        return degerler.filter { it > 300f && it < 1_200f }.sorted().let { if (it.isEmpty()) null else it[it.size / 2].toDouble() }
    }

    private fun wifi(ctx: Context) = ctx.applicationContext.getSystemService(Context.WIFI_SERVICE) as? WifiManager

    /** Son taramanın TAZE ağları (özetlenmiş kimlik → dBm); taze ağ yoksa null. İzin ya da konum kapalıysa null. */
    @SuppressLint("MissingPermission")
    @Suppress("DEPRECATION") // WifiSsid'e geçiş yalnız ad içindir; ad okunmuyor.
    fun aglar(ctx: Context, tazeMs: Long = TAZE_MS): Map<String, Int>? = try {
        val simdi = SystemClock.elapsedRealtime()
        wifi(ctx)?.scanResults.orEmpty()
            .filter { !it.BSSID.isNullOrEmpty() && simdi - it.timestamp / 1_000 in 0..tazeMs }
            .sortedByDescending { it.level }
            .take(HassasKarar.AG_AZAMI)
            .associate { HassasDepo.agKimligi(ctx, it.BSSID) to it.level }
            .takeIf { it.isNotEmpty() }
    } catch (_: SecurityException) {
        null
    }

    /**
     * Tarama ister ve sonucu bekler. Sistem isteği reddederse (arka planda yarım saatte bir,
     * önde iki dakikada dört) null döner; bu durumda eldeki taze sonuç [aglar] ile okunur.
     */
    @Suppress("DEPRECATION") // startScan'in yerine geçen bir çağrı yok; sıklık sınırı sistemdedir.
    fun tara(ctx: Context): Map<String, Int>? = try {
        val basladi = SystemClock.elapsedRealtime()
        if (wifi(ctx)?.startScan() != true) {
            null
        } else {
            var sonuc: Map<String, Int>? = null
            while (sonuc == null && SystemClock.elapsedRealtime() - basladi < TARAMA_MS) {
                Thread.sleep(400)
                sonuc = aglar(ctx, SystemClock.elapsedRealtime() - basladi)
            }
            sonuc
        }
    } catch (_: SecurityException) {
        null
    }
}
