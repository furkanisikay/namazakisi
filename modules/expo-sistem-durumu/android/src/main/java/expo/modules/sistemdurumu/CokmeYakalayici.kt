package expo.modules.sistemdurumu

import android.app.ActivityManager
import android.app.ActivityManager.RunningAppProcessInfo
import android.app.ApplicationExitInfo
import android.content.Context
import android.os.Build
import android.util.Log
import androidx.annotation.RequiresApi
import org.json.JSONObject
import java.io.File
import java.util.concurrent.atomic.AtomicBoolean

/**
 * Uygulamanın kendiliğinden kapanmasını TELEFONDA yazar; hiçbir şey göndermez.
 *
 *  - Yakalanmamış Java/Kotlin hatası: yığın dosyaya yazılır, sonra ÖNCEKİ işleyici çağrılır
 *    (sistemin kapanma akışı ve Play raporu aynen sürer).
 *  - ApplicationExitInfo (API 30+): Java yığını VERMEZ, yalnız neden ve ANR izi verir; native
 *    kapanma ve donma buradan öğrenilir. Pil bitmesi, kişinin kapatması ve bellek baskısı sayılmaz.
 */
internal object CokmeYakalayici {
    private const val TAG = "CokmeYakalayici"
    private const val DOSYA = "son-java-kapanma.json"
    private const val TERCIH = "namazakisi_kapanma"
    private const val SON_OKUMA = "son_okuma"
    private const val YIGIN_SINIRI = 4000
    private const val AYNI_OLAY_MS = 60_000L
    private val kuruldu = AtomicBoolean(false)

    fun kur(baglam: Context) {
        if (!kuruldu.compareAndSet(false, true)) return
        val onceki = Thread.getDefaultUncaughtExceptionHandler()
        Thread.setDefaultUncaughtExceptionHandler { is_, hata ->
            try {
                val durum = RunningAppProcessInfo()
                ActivityManager.getMyMemoryState(durum)
                val kayit = JSONObject()
                    .put("tur", "kapanma")
                    .put("zaman", System.currentTimeMillis())
                    .put("mesaj", "${hata.javaClass.name}: ${hata.message ?: ""}".take(500))
                    .put("yigin", Log.getStackTraceString(hata).take(YIGIN_SINIRI))
                    .put("onPlanda", onPlandaMi(durum.importance))
                File(baglam.filesDir, DOSYA).writeText(kayit.toString())
            } catch (_: Throwable) {
                // Kayıt tutulamadı; kapanma yine sistemin yolunu izler.
            }
            onceki?.uncaughtException(is_, hata)
        }
    }

    /** Son okumadan bu yana yazılan kayıtlar; okunan bir daha verilmez. */
    fun al(baglam: Context): List<Map<String, Any?>> {
        val java = javaKaydiniAl(baglam)
        val sistem = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) sistemKayitlari(baglam) else emptyList()
        val javaZamani = java?.get("zaman") as? Long ?: return sistem
        return sistem.filter { kotlin.math.abs((it["zaman"] as Long) - javaZamani) > AYNI_OLAY_MS } + java
    }

    private fun onPlandaMi(onem: Int): Boolean =
        onem == RunningAppProcessInfo.IMPORTANCE_FOREGROUND || onem == RunningAppProcessInfo.IMPORTANCE_VISIBLE

    private fun javaKaydiniAl(baglam: Context): Map<String, Any?>? {
        val dosya = File(baglam.filesDir, DOSYA)
        if (!dosya.exists()) return null
        return try {
            val k = JSONObject(dosya.readText())
            mapOf(
                "tur" to k.getString("tur"),
                "zaman" to k.getLong("zaman"),
                "mesaj" to k.getString("mesaj"),
                "yigin" to k.getString("yigin"),
                "onPlanda" to k.getBoolean("onPlanda"),
            )
        } catch (e: Exception) {
            Log.w(TAG, "Kapanma kaydi okunamadi: ${e.javaClass.simpleName}")
            null
        } finally {
            dosya.delete()
        }
    }

    @RequiresApi(Build.VERSION_CODES.R)
    private fun sistemKayitlari(baglam: Context): List<Map<String, Any?>> {
        val tercih = baglam.getSharedPreferences(TERCIH, Context.MODE_PRIVATE)
        val sonOkuma = tercih.getLong(SON_OKUMA, 0L)
        tercih.edit().putLong(SON_OKUMA, System.currentTimeMillis()).apply()
        // İlk okuma: eski sürümlerden kalan kapanmalar sorulmaz.
        if (sonOkuma == 0L) return emptyList()
        val am = baglam.getSystemService(Context.ACTIVITY_SERVICE) as? ActivityManager ?: return emptyList()
        return am.getHistoricalProcessExitReasons(null, 0, 10)
            .filter { it.timestamp > sonOkuma && it.processName == baglam.packageName }
            .mapNotNull { bilgi ->
                val donma = bilgi.reason == ApplicationExitInfo.REASON_ANR
                val kapanma = bilgi.reason == ApplicationExitInfo.REASON_CRASH ||
                    bilgi.reason == ApplicationExitInfo.REASON_CRASH_NATIVE
                if (!donma && !kapanma) return@mapNotNull null
                mapOf(
                    "tur" to if (donma) "donma" else "kapanma",
                    "zaman" to bilgi.timestamp,
                    "mesaj" to (bilgi.description ?: if (donma) "ANR" else "native").take(500),
                    "yigin" to if (donma) anaIsParcacigi(bilgi) else "",
                    "onPlanda" to onPlandaMi(bilgi.importance),
                )
            }
    }

    /** ANR izinden yalnız ana iş parçacığı (izin tamamı yüzlerce KB'dir). */
    @RequiresApi(Build.VERSION_CODES.R)
    private fun anaIsParcacigi(bilgi: ApplicationExitInfo): String = try {
        bilgi.traceInputStream?.bufferedReader()?.useLines { satirlar ->
            satirlar.dropWhile { !it.startsWith("\"main\"") }
                .takeWhile { it.isNotBlank() }
                .joinToString("\n")
                .take(YIGIN_SINIRI)
        } ?: ""
    } catch (e: Exception) {
        Log.w(TAG, "Donma izi okunamadi: ${e.javaClass.simpleName}")
        ""
    }
}
