package com.furkanisikay.namazakisi.ortak.rekat

import org.json.JSONObject
import java.util.Calendar
import java.util.GregorianCalendar
import kotlin.math.abs

/**
 * JS'in yazdığı rekât planı (`src/core/rekat/rekatPlani.ts`): seçimler, kendiliğinden izleme
 * pencereleri ve ekran metinleri. Metinler plandadır; 78 dil için ayrı native kaynak tutulmaz.
 */
class RekatPlani private constructor(private val o: JSONObject) {
    /** Kişinin alıştığı saatin çevresindeki izleme aralığı (epoch ms). */
    data class Pencere(val tarih: String, val vakit: String, val baslangic: Long, val bitis: Long)

    /** Kendiliğinden izleme bu cihazda mı: `telefon` | `saat`. */
    val cihaz: String get() = o.optString("cihaz", "telefon")
    val guc: TitresimGucu get() = TitresimGucu.coz(o.optString("guc"))
    /** Tam sayılan namaz da kendiliğinden işaretlenmez, sorulur. */
    val sor: Boolean get() = o.optBoolean("sor")

    private fun vakitPlani(vakit: String) = o.optJSONObject("v")?.optJSONObject(vakit)
    /** Bu vakitte her rekâtta değil, yalnız fazla rekâtta titrer. */
    fun yanilinca(vakit: String): Boolean = vakitPlani(vakit)?.optBoolean("y") ?: false

    val pencereler: List<Pencere> by lazy {
        val d = o.optJSONArray("pencereler") ?: return@lazy emptyList()
        (0 until d.length()).mapNotNull { i ->
            val p = d.optJSONObject(i) ?: return@mapNotNull null
            Pencere(p.optString("t"), p.optString("v"), p.optLong("b"), p.optLong("s"))
                .takeIf { it.tarih.length == 10 && it.bitis > it.baslangic && it.bitis - it.baslangic <= EN_UZUN_PENCERE_MS }
        }.sortedBy { it.baslangic }
    }

    /** Bu cihazda açılacak ilk pencere; açılmış olanlar ([sonAcilan]) yinelenmez. */
    fun siradaki(cihaz: String, simdi: Long, sonAcilan: Long): Pencere? =
        if (this.cihaz != cihaz) null
        else pencereler.firstOrNull { it.bitis - simdi > EN_KISA_KALAN_MS && it.baslangic > sonAcilan }

    fun bekler(cihaz: String, tarih: String, vakit: String): Boolean =
        this.cihaz == cihaz && pencereler.any { it.tarih == tarih && it.vakit == vakit }

    /** Kılınış sırasıyla sayılacaklar; farz artı, öbürleri eksi yazılıdır (`[-4, 4, -2]`). */
    fun bolumler(tarih: String, vakit: String): List<NamazBolumu> {
        val v = vakitPlani(vakit) ?: return emptyList()
        val d = (if (cumaGunuMu(tarih)) v.optJSONArray("c") else null) ?: v.optJSONArray("b") ?: return emptyList()
        return (0 until d.length()).map { d.optInt(it) }.filter { it != 0 }.map { NamazBolumu(abs(it), it > 0) }
    }

    /** Camideyken kendiliğinden başlasın mı; kişi vakti kapattıysa o vakitte başlamaz. */
    val camide: Boolean get() = o.optBoolean("cami")
    fun vakitKapali(vakit: String): Boolean = vakitPlani(vakit)?.optBoolean("k") ?: false

    /**
     * Cemaatte sayılacaklar. Cumada ilk sünnet hep araya girer: yalnız iki rekâtlık farz beklenirse
     * sünnetin üçüncü rekâtı "fazla" diye uyarırdı. Yolcu imama uyunca dört kılar (`i`).
     */
    fun camideBolumler(tarih: String, vakit: String): List<NamazBolumu> {
        val b = bolumler(tarih, vakit)
        if (b.size != 1) return b
        if (vakit == "ogle" && cumaGunuMu(tarih) && vakitPlani(vakit)?.has("c") == true) return listOf(NamazBolumu(4, false)) + b
        val imamla = vakitPlani(vakit)?.optInt("i") ?: 0
        return if (imamla > 0) listOf(NamazBolumu(imamla, true)) else b
    }

    fun farzRekati(tarih: String, vakit: String): Int = bolumler(tarih, vakit).firstOrNull { it.farz }?.rekat ?: 0

    /** Metin planda yoksa boş döner; `{n}` ve `{vakit}` doldurulur. */
    fun metin(anahtar: String, vakit: String = "", n: Int = 0): String =
        (o.optJSONObject("m")?.optString(anahtar) ?: "")
            .replace("{vakit}", o.optJSONObject("vakit")?.optString(vakit) ?: "")
            .replace("{n}", yerelRakam(n))

    /** Gelinen rekât; vakitte başka namaz da sayılıyorsa başında hangi namaz olduğu yazar ("Farz: 2. rekât"). */
    fun sayimMetni(vakit: String, rekat: Int, beklenen: Int, farz: Boolean): String {
        // Farz dışında üç rekâtlı tek namaz vitirdir.
        val ad = if ((vakitPlani(vakit)?.optJSONArray("b")?.length() ?: 0) > 1) metin(if (farz) "farz" else if (beklenen == 3) "vitir" else "sunnet") else ""
        return (if (ad.isEmpty()) "" else "$ad: ") + metin("rekat", vakit, rekat)
    }

    private fun yerelRakam(n: Int): String {
        val sifir = o.optString("sifir").singleOrNull() ?: return n.toString()
        return n.toString().map { sifir + (it - '0') }.joinToString("")
    }

    companion object {
        private const val EN_UZUN_PENCERE_MS = 60 * 60_000L
        private const val EN_KISA_KALAN_MS = 60_000L

        fun coz(ham: String?): RekatPlani? = try {
            if (ham.isNullOrBlank()) null else RekatPlani(JSONObject(ham))
        } catch (_: Exception) {
            null
        }

        fun cumaGunuMu(tarih: String): Boolean = try {
            val (y, a, g) = tarih.split("-").map { it.toInt() }
            GregorianCalendar(y, a - 1, g).get(Calendar.DAY_OF_WEEK) == Calendar.FRIDAY
        } catch (_: Exception) {
            false
        }
    }
}
