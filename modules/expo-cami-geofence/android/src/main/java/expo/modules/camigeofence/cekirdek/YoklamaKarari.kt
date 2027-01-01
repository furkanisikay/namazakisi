package expo.modules.camigeofence.cekirdek

import kotlin.math.max
import kotlin.math.min

/**
 * Google konum hizmeti olmayan telefonda geofence'in yerini tutan SAF karar (JVM testi:
 * YoklamaKarariTest): tek ölçümden "bekleme doldu", "çıktı" ve "çevre değişti" olaylarını üretir.
 */
object YoklamaKarari {
    /** [icerideler] değeri: girişin anı (ms); bekleme olayı verildiyse [VERILDI]. */
    data class Sonuc(
        val icerideler: Map<String, Long>,
        val beklemesiDolan: List<String>,
        val cikilan: List<String>,
        val cevreDegisti: Boolean,
        val enYakinM: Double?,
    )

    const val VERILDI = 0L
    const val SIK_MS = 3 * 60_000L
    const val SEYREK_MS = 15 * 60_000L
    private const val CAMIDE_MS = 5 * 60_000L
    /** Şehir içi araç hızı: caminin çevresine bundan önce varılamaz. */
    private const val AZAMI_HIZ_MPS = 15.0

    /** @param bilinen çıkışı beklenen yerler (camide olunan, sorulan, hassas yer); girişi burada görülmese de çıkış üretir. */
    fun karar(
        simdiMs: Long,
        lat: Double,
        lng: Double,
        dogrulukM: Double,
        yerler: List<IzlenenYer>,
        merkez: YenilemeMerkezi?,
        onceki: Map<String, Long>,
        bilinen: Set<String>,
        beklemeMs: Long,
    ): Sonuc {
        val cevreDegisti = merkez != null && Geometri.mesafeM(lat, lng, merkez.lat, merkez.lng) - dogrulukM > merkez.yaricapM
        // Kaba konum hiçbir caminin içini dışını ayırt etmez: bilinen durum korunur.
        if (dogrulukM > CamiSabitleri.YENILEME_AZAMI_DOGRULUK_M) return Sonuc(onceki, emptyList(), emptyList(), cevreDegisti, null)
        val icerideler = HashMap<String, Long>()
        val dolan = ArrayList<String>()
        val cikilan = ArrayList<String>()
        var enYakin: Double? = null
        for (y in yerler) {
            val kalan = Geometri.mesafeM(lat, lng, y.lat, y.lng) - CamiKarar.geofenceYaricapiM(y)
            enYakin = min(enYakin ?: Double.MAX_VALUE, max(0.0, kalan))
            val giris = onceki[y.id]
            when {
                kalan <= 0 || (giris != null && kalan <= dogrulukM) -> {
                    val an = giris ?: simdiMs
                    val doldu = an != VERILDI && simdiMs - an >= beklemeMs
                    if (doldu) dolan.add(y.id)
                    icerideler[y.id] = if (doldu) VERILDI else an
                }
                kalan > dogrulukM && (giris != null || y.id in bilinen) -> cikilan.add(y.id)
            }
        }
        // Şehir takibi listeyi yeni çevreye taşımış olabilir: listede artık olmayan yer geride kalmıştır.
        if (!cevreDegisti) cikilan.addAll(bilinen - yerler.map { it.id }.toSet())
        return Sonuc(icerideler, dolan, cikilan, cevreDegisti, enYakin)
    }

    /** Sıradaki yoklamanın anı; vakit kapısı açıkken pencere dışında konum hiç ölçülmez. null = yoklama yok. */
    fun sonrakiMs(
        simdiMs: Long,
        vakitKapisi: Boolean,
        pencereler: List<KapiPenceresi>,
        camide: Boolean,
        icerideler: Map<String, Long>,
        enYakinM: Double?,
        beklemeMs: Long,
    ): Long? {
        if (camide) return simdiMs + CAMIDE_MS
        if (!CamiKarar.kapiGectiMi(simdiMs, vakitKapisi, pencereler)) return pencereler.map { it.bas }.filter { it > simdiMs }.minOrNull()
        val bekleyen = icerideler.values.filter { it != VERILDI }.minOrNull()
        if (bekleyen != null) return max(simdiMs + CamiSabitleri.DAKIKA_MS, bekleyen + beklemeMs)
        if (icerideler.isNotEmpty() || enYakinM == null) return simdiMs + CAMIDE_MS
        return simdiMs + (enYakinM / AZAMI_HIZ_MPS * 1_000).toLong().coerceIn(SIK_MS, SEYREK_MS)
    }
}
