package expo.modules.camigeofence.cekirdek

import kotlin.math.abs
import kotlin.math.max
import kotlin.math.pow
import kotlin.math.sqrt

/** Bir andaki hava basıncı (hPa). */
data class BasincOrnegi(val zamanMs: Long, val hPa: Double)

/** Hassas yerin öğrenilmiş verisi (yalnız cihazda, `HassasDepo`). */
data class HassasBilgi(
    /** 0 = henüz tanıtılmadı. */
    val tanitildiMs: Long = 0,
    /** Yerin 1–3 wifi izi: kısaltılmış ağ kimliği → sinyal (dBm). */
    val izler: List<Map<String, Int>> = emptyList(),
    /** "Hayır" denen yerlerin izi: buraya daha çok benzeyen yer mescit sayılmaz. */
    val digerIzler: List<Map<String, Int>> = emptyList(),
    /** Yere GİRERKEN görülen basınç farkı (aşağı iniş artı); bilinmiyorsa null. */
    val katFarki: Double? = null,
    /** "Evet" denen giriş sayısı. */
    val girisSayisi: Int = 0,
    /** Tanıtılmadıysa vakit girince hatırlat. */
    val hatirlat: Boolean = false,
    /** Sorulan (ya da hatırlatılan) son tur: vakit başına en çok bir kez. */
    val sorulanTur: String? = null,
) {
    val tanitildi get() = tanitildiMs > 0
}

/** Bir yoklamada görülenler. */
data class HassasGirdi(
    val simdiMs: Long,
    val wifiAcik: Boolean,
    /** Şimdiki basınç; Kat kapalıysa, algılayıcı yoksa ya da sustuysa null. */
    val hPa: Double?,
    val halka: List<BasincOrnegi>,
    /** Taze taramanın kayıtlı ize benzerliği (0–1); taze tarama yoksa null. */
    val benzerlik: Double?,
    /** "Hayır" denen yerlerin izine benzerlik. */
    val benzerlikDiger: Double,
    /** Bu yoklamada tarama istendi mi? */
    val tarandi: Boolean,
    val vakitGirdi: Boolean,
    val sorulduMu: Boolean,
    val bilgi: HassasBilgi,
    /** "akilli" | "otomatik" | "sorarak" */
    val acilisBicimi: String,
)

enum class HassasEylem { BEKLE, TARA, SOR, AC }

/** @property katFarki bu yoklamada görülen kat değişimi (giriş yönü), yoksa null */
data class HassasSonuc(val eylem: HassasEylem, val katFarki: Double? = null)

/** Bir vaktin hassas yoklama penceresi. */
data class HassasPencere(val kapi: KapiPenceresi, val girisMs: Long, val son: Long)

/**
 * Aynı binada alt kattaki mescidi üst kattaki ofisten ayıran kural — SAF.
 *
 * Katı hava basıncındaki kısa süreli değişim, odayı çevredeki wifi ağlarının izi söyler.
 * Eşikler açık IPIN 2026 kaydıyla ölçüldü (docs/ajan/camideyim.md > Hassas algılama):
 * mutlak basınç hava durumuyla oynar, bu yüzden yalnız son [KAT_BAKIS_MS] içindeki fark sayılır.
 */
object HassasKarar {
    const val KAT_ESIK_HPA = 0.2
    /** Bilinen kat farkının en az bu kadarı görülmeli (iki kat inen, bir kat inişte açılmasın). */
    const val KAT_ORAN = 0.6
    const val KAT_BAKIS_MS = 12 * 60_000L
    /** Aday bulunduktan sonra kişi aynı katta duruyor mu? */
    const val YERLESME_HPA = 0.12
    /** Kat da uyuyorsa oda eşiği; uymuyorsa daha sıkısı. */
    const val ODA_ESIK = 0.65
    const val ODA_ESIK_KATSIZ = 0.72
    const val UZAK_ESIK = 0.5
    const val OGRENME_GIRISI = 3
    const val IZ_AZAMI = 3
    const val AG_AZAMI = 40

    const val YOKLAMA_SIK_MS = 3 * 60_000L
    const val YOKLAMA_SEYREK_MS = 5 * 60_000L
    const val YOKLAMA_CUMA_MS = 10 * 60_000L
    const val DOGRULAMA_MS = 45_000L
    private const val GIRIS_PAYI_MS = 2 * 60_000L
    private const val SIK_SURE_MS = 60 * 60_000L
    const val PENCERE_AZAMI_MS = 180 * 60_000L

    /** Sinyalle ağırlıklı kosinüs benzerliği (0–1). Ortak ağ yoksa ya da biri boşsa 0. */
    fun benzerlik(a: Map<String, Int>, b: Map<String, Int>): Double {
        fun agirlik(dbm: Int) = max(0, dbm + 100).toDouble().pow(1.5)
        val na = sqrt(a.values.sumOf { agirlik(it).pow(2) })
        val nb = sqrt(b.values.sumOf { agirlik(it).pow(2) })
        if (na == 0.0 || nb == 0.0) return 0.0
        return a.entries.sumOf { (ag, s) -> b[ag]?.let { agirlik(s) * agirlik(it) } ?: 0.0 } / (na * nb)
    }

    fun enIyiBenzerlik(izler: List<Map<String, Int>>, tarama: Map<String, Int>): Double =
        izler.maxOfOrNull { benzerlik(it, tarama) } ?: 0.0

    /** Son dakikalarda kat değişti mi? İşaretli fark (artı: aşağı indi) ya da null. */
    fun katDegisimi(simdiMs: Long, hPa: Double?, halka: List<BasincOrnegi>): Double? {
        if (hPa == null) return null
        return halka.filter { simdiMs - it.zamanMs in 1..KAT_BAKIS_MS }
            .map { hPa - it.hPa }
            .maxByOrNull { abs(it) }
            ?.takeIf { abs(it) >= KAT_ESIK_HPA }
    }

    private fun yonUyuyor(fark: Double, beklenen: Double?): Boolean =
        beklenen == null || (fark > 0 == beklenen > 0 && abs(fark) >= KAT_ORAN * abs(beklenen))

    fun karar(g: HassasGirdi): HassasSonuc {
        val fark = katDegisimi(g.simdiMs, g.hPa, g.halka)
        // Az önce de ölçüldü ve basınç aynı: kişi kat değiştirmedi, yani yeni gelmedi. Kat farkı hiç
        // görülmemiş yer aynı katta olabilir: orada vakit başına bir kez odaya bakılır.
        val ayniKatOlabilir = g.wifiAcik && g.bilgi.izler.isNotEmpty() && g.bilgi.katFarki == null && !g.sorulduMu
        if (g.hPa != null && fark == null && !ayniKatOlabilir && g.halka.any { g.simdiMs - it.zamanMs in 1..KAT_BAKIS_MS }) return HassasSonuc(HassasEylem.BEKLE)
        val kat = fark != null && yonUyuyor(fark, g.bilgi.katFarki)
        fun sor() = if (g.sorulduMu) HassasSonuc(HassasEylem.BEKLE) else HassasSonuc(HassasEylem.SOR, fark)

        if (g.wifiAcik && g.bilgi.izler.isNotEmpty()) {
            if (g.benzerlik == null) {
                if (!g.tarandi) return HassasSonuc(HassasEylem.TARA, fark)
                return if (kat) sor() else HassasSonuc(HassasEylem.BEKLE)
            }
            if (g.benzerlik < (if (kat) ODA_ESIK else ODA_ESIK_KATSIZ) || g.benzerlikDiger >= g.benzerlik) return HassasSonuc(HassasEylem.BEKLE)
            val ogrendi = g.bilgi.girisSayisi >= OGRENME_GIRISI || g.acilisBicimi == "otomatik"
            return if (kat && ogrendi && g.acilisBicimi != "sorarak") HassasSonuc(HassasEylem.AC, fark) else sor()
        }
        if (g.hPa != null) return if (kat) sor() else HassasSonuc(HassasEylem.BEKLE)
        // Ayırt edecek hiçbir şey yok: vakit girince bir kez sorulur.
        return if (g.vakitGirdi) sor() else HassasSonuc(HassasEylem.BEKLE)
    }

    /** Aday bulunduğu andan beri aynı katta mı (merdivenden geçen kişi sayılmasın)? */
    fun yerlestiMi(adayHPa: Double?, simdikiHPa: Double?): Boolean =
        adayHPa == null || simdikiHPa == null || abs(simdikiHPa - adayHPa) <= YERLESME_HPA

    /**
     * Mescitteyken: çıktı mı? Girişin tersi yönde kat değişimi (ara katta duran da çıkmıştır) ya da
     * art arda iki taze taramanın uzak çıkması (aynı kattaki odasına dönen). [girisMs]'den önceki basınçlar girişin kendisidir; yalnız
     * yerleştikten sonrakiler ([GIRIS_PAYI_MS]) sayılır.
     */
    fun ciktiMi(simdiMs: Long, girisMs: Long, hPa: Double?, halka: List<BasincOrnegi>, katFarki: Double?, benzerlikler: List<Double>): Boolean {
        val fark = katDegisimi(simdiMs, hPa, halka.filter { it.zamanMs >= girisMs - GIRIS_PAYI_MS })
        if (fark != null && (katFarki == null || fark > 0 != katFarki > 0)) return true
        return benzerlikler.size >= 2 && benzerlikler.takeLast(2).all { it < UZAK_ESIK }
    }

    /**
     * Kapı pencerelerinden yoklama pencereleri: kişi vaktin sonunda da kılabilir, bu yüzden
     * sonraki vaktin kapısına dek (en çok [PENCERE_AZAMI_MS]) uzar. İmsakta kapıyla biter (gün doğumuna taşmasın).
     */
    fun pencereler(kapilar: List<KapiPenceresi>): List<HassasPencere> {
        val sirali = kapilar.sortedBy { it.bas }
        return sirali.mapIndexed { i, p ->
            val sonraki = sirali.drop(i + 1).firstOrNull { it.vakit != p.vakit || it.tarih != p.tarih }?.bas ?: Long.MAX_VALUE
            val giris = p.bas + (if (p.cuma) CamiSabitleri.KAPI_CUMA_ONCE_DK else CamiSabitleri.KAPI_ONCE_DK) * CamiSabitleri.DAKIKA_MS
            val son = if (p.vakit == "imsak") p.son else max(p.son, minOf(sonraki, giris + PENCERE_AZAMI_MS))
            HassasPencere(p, giris, son)
        }
    }

    /** Şimdi içinde olunan pencere; iki pencere çakışırsa sonra başlayan. */
    fun simdikiPencere(simdiMs: Long, pencereler: List<HassasPencere>): HassasPencere? =
        pencereler.lastOrNull { simdiMs >= it.kapi.bas && simdiMs < it.son }

    fun aralikMs(simdiMs: Long, p: HassasPencere): Long =
        if (simdiMs < p.girisMs + SIK_SURE_MS) YOKLAMA_SIK_MS else YOKLAMA_SEYREK_MS

    /** Bu vakitte daha yoklamaya gerek var mı? Soruldu ve kendiliğinden açacak kadar bilinmiyorsa yok. */
    fun vakitBittiMi(sorulduMu: Boolean, secim: HassasSecimi, basincVar: Boolean, b: HassasBilgi, acilisBicimi: String): Boolean {
        val kendiliginden = secim.wifi && secim.kat && basincVar && b.izler.isNotEmpty() && acilisBicimi != "sorarak" &&
            (b.girisSayisi >= OGRENME_GIRISI || acilisBicimi == "otomatik")
        return sorulduMu && !kendiliginden
    }

    /** "Evet": giriş sayılır, görülen kat farkı ve (yer varsa) yeni iz eklenir. */
    fun evet(b: HassasBilgi, katFarki: Double?, tarama: Map<String, Int>?): HassasBilgi = b.copy(
        girisSayisi = b.girisSayisi + 1,
        katFarki = katFarki ?: b.katFarki,
        izler = if (tarama.isNullOrEmpty() || b.izler.isEmpty() || b.izler.size >= IZ_AZAMI) b.izler else b.izler + tarama,
    )

    /** "Hayır": bulunulan yerin izi "burası değil" diye saklanır, güven yeniden kazanılır. */
    fun hayir(b: HassasBilgi, tarama: Map<String, Int>?): HassasBilgi = b.copy(
        girisSayisi = 0,
        digerIzler = if (tarama.isNullOrEmpty()) b.digerIzler else (b.digerIzler + tarama).takeLast(IZ_AZAMI),
    )
}
