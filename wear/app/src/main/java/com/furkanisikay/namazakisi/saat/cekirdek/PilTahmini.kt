package com.furkanisikay.namazakisi.saat.cekirdek

/** Saatin pili sıradaki vakte yeter mi? SAF; ölçümler alarm zincirinin tetiklerinde alınır. */
object PilTahmini {
    data class Olcum(val ms: Long, val pil: Int)

    /** Bu düzeyin üstünde hiç söylenmez: tahmin yanılabilir, erken haber gürültüdür. */
    const val SOYLEME_ESIGI = 20
    private const val KAPANMA_PAYI = 2
    private const val KESIN_AZ = 4
    private const val EN_KISA_ARA_MS = 10 * 60_000L
    private const val EN_UZUN_ARA_MS = 3 * 60 * 60_000L

    fun yetmezMi(onceki: Olcum?, simdi: Olcum, vakitMs: Long): Boolean {
        if (simdi.pil > SOYLEME_ESIGI || vakitMs <= simdi.ms) return false
        if (simdi.pil <= KESIN_AZ) return true
        val ara = simdi.ms - (onceki?.ms ?: return false)
        val dusus = onceki.pil - simdi.pil
        if (ara < EN_KISA_ARA_MS || dusus <= 0) return false
        return simdi.pil - dusus.toDouble() / ara * (vakitMs - simdi.ms) < KAPANMA_PAYI
    }

    /** Hız hangi ölçümden hesaplansın? Şarj edildiyse ya da ölçüm eskidiyse yenisi alınır. */
    fun taban(onceki: Olcum?, simdi: Olcum): Olcum =
        if (onceki == null || simdi.pil > onceki.pil || simdi.ms - onceki.ms !in 0..EN_UZUN_ARA_MS) simdi else onceki
}
