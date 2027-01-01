package expo.modules.camigeofence

import android.content.Context
import expo.modules.camigeofence.cekirdek.CamiSabitleri
import expo.modules.camigeofence.cekirdek.YenilemeMerkezi
import expo.modules.camigeofence.cekirdek.YoklamaKarari
import org.json.JSONObject

/**
 * Google konum hizmeti olmayan telefonda cami izleme: geofence yerine, yalnız vakit penceresinde,
 * uzaklığa göre 3–15 dakikada bir TEK alarmla konum yoklanır. Sistemin `addProximityAlert`'i
 * kullanılmaz: Android 12+ arka planda yarım saatte bir bakar, camiye girişi kaçırır.
 */
object CamiYoklayici {
    const val ACTION_YOKLA = "expo.modules.camigeofence.CAMI_YOKLA"
    private const val ISTEK_KODU = 7331
    private const val ICERIDE = "yoklama_iceride"
    private const val SIRADA = "yoklama_sirada"

    private fun prefs(ctx: Context) = ctx.getSharedPreferences("namazakisi_cami_yoklama", Context.MODE_PRIVATE)
    private fun niyet(ctx: Context) = PlanliAlarm.pendingIntent(ctx, CamiGeofenceAlicisi::class.java, ACTION_YOKLA, ISTEK_KODU)
    private fun beklemeMs(ctx: Context) = CamiDepo.ayarlar(ctx).beklemeDk * CamiSabitleri.DAKIKA_MS

    private fun icerideler(ctx: Context): Map<String, Long> = try {
        JSONObject(prefs(ctx).getString(ICERIDE, "{}")!!).let { o -> o.keys().asSequence().associateWith { o.getLong(it) } }
    } catch (_: Exception) {
        emptyMap()
    }

    /** İzleme yeniden kuruldu: bilinen girişler geçersiz, hemen bakılır. */
    fun bastanKur(ctx: Context) {
        prefs(ctx).edit().remove(ICERIDE).remove(SIRADA).apply()
        kur(ctx, CamiSabitleri.DAKIKA_MS / 2)
    }

    /** Sıradaki yoklamayı kurar; daha yakın bir alarm varsa ona dokunmaz. [enGecMs] pencere içindeyse üst sınırdır. */
    fun kur(ctx: Context, enGecMs: Long = Long.MAX_VALUE, enYakinM: Double? = null) {
        val simdi = System.currentTimeMillis()
        val ayarlar = CamiDepo.ayarlar(ctx)
        val sonraki = if (!ayarlar.aktif || CamiDepo.izlenenler(ctx).isEmpty() && CamiDepo.yenileme(ctx) == null) null else YoklamaKarari.sonrakiMs(
            simdi, ayarlar.vakitKapisi, CamiDepo.pencereler(ctx), CamiDepo.camide(ctx) != null, icerideler(ctx), enYakinM, beklemeMs(ctx),
        )?.let { if (it - simdi <= YoklamaKarari.SEYREK_MS) minOf(it, simdi + minOf(enGecMs, YoklamaKarari.SEYREK_MS)) else it }
        if (sonraki == null) {
            kaldir(ctx)
            return
        }
        val eski = prefs(ctx).getLong(SIRADA, 0)
        val zaman = if (eski in (simdi + 1) until sonraki) eski else sonraki
        prefs(ctx).edit().putLong(SIRADA, zaman).apply()
        PlanliAlarm.kur(ctx, zaman, niyet(ctx))
    }

    fun kaldir(ctx: Context) {
        prefs(ctx).edit().remove(SIRADA).apply()
        PlanliAlarm.iptal(ctx, niyet(ctx))
    }

    /** Alarm geldi: ölçer, girişleri yazar, sıradakini kurar. [sonuc] null = konum alınamadı. */
    fun yokla(ctx: Context, sonuc: (YoklamaKarari.Sonuc?) -> Unit) {
        prefs(ctx).edit().remove(SIRADA).apply()
        // Ölçüm yayın penceresini aşıp süreç durdurulursa zincir kopmasın.
        kur(ctx)
        CamiKonumOlcer.olc(ctx, OlcumAmaci.CEVRE) { k ->
            val karar = if (k == null) null else YoklamaKarari.karar(
                System.currentTimeMillis(),
                k.latitude,
                k.longitude,
                if (k.hasAccuracy()) k.accuracy.toDouble() else Double.MAX_VALUE,
                CamiDepo.izlenenler(ctx),
                CamiDepo.yenileme(ctx)?.let { YenilemeMerkezi(it.lat, it.lng, it.yaricapM, it.taze) },
                icerideler(ctx),
                (HassasDepo.icerideler(ctx) + listOfNotNull(CamiDepo.camide(ctx)?.yerId, CamiDepo.soru(ctx)?.yer?.id)).toSet(),
                beklemeMs(ctx),
            )
            if (karar != null) {
                prefs(ctx).edit().putString(ICERIDE, JSONObject(karar.icerideler).toString()).remove(SIRADA).apply()
                kur(ctx, enYakinM = karar.enYakinM)
            }
            sonuc(karar)
        }
    }
}
