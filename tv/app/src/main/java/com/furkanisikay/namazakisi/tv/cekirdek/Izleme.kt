package com.furkanisikay.namazakisi.tv.cekirdek

/** "İzlemeden önce": seçilen süre bitince içinde bulunulan vakte ne olur. SAF. */
object Izleme {
    val DAKIKALAR = listOf(30, 60, 120)

    /** KALIYOR/CIKIYOR içinde bulunulan namazı, VAR/GIRIYOR (güneş doğduktan sonra) sıradakini söyler. */
    enum class Hal { KALIYOR, CIKIYOR, VAR, GIRIYOR }

    /** @property once namaz izlemeden önce kılınsa iyi olur: sonrasına namaz payı kalmıyor ya da ikindi kerahate düşüyor.
     *  @property kerahatMs bitiş akşam öncesi kerahate düşüyorsa kerahatin başlangıcı. */
    data class Sonuc(val hal: Hal, val vakit: Vakit, val kalanMs: Long, val once: Boolean, val kerahatMs: Long? = null)

    fun karar(d: PanoDurumu, simdiMs: Long, dk: Int): Sonuc {
        val kalan = d.siradakiMs - (simdiMs + dk * 60_000L)
        if (d.aktif == Vakit.GUNES) return Sonuc(if (kalan > 0) Hal.VAR else Hal.GIRIYOR, d.siradaki, kalan, once = false)
        val kerahat = Kerahat.aktif(d.vakitler, simdiMs + dk * 60_000L)?.takeIf { d.aktif == Vakit.IKINDI && it.tur == Kerahat.Tur.GURUB }?.baslangic
        return Sonuc(if (kalan > 0) Hal.KALIYOR else Hal.CIKIYOR, d.aktif, kalan, once = kalan < Birlikte.NAMAZ_MS || kerahat != null, kerahat)
    }

    /** Zaman çizgisine düşen vakit girişleri. */
    fun girisler(d: PanoDurumu, simdiMs: Long, ustMs: Long): List<Pair<Vakit, Long>> =
        (d.vakitler.sirali() + (d.siradaki to d.siradakiMs)).filter { it.second in simdiMs + 1..ustMs }.distinct().sortedBy { it.second }
}
