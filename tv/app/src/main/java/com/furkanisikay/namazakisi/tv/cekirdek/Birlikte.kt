package com.furkanisikay.namazakisi.tv.cekirdek

/** "Birlikte kılalım" süreleri. SAF. */
object Birlikte {
    /** Namaza ayrılan süre: ekran bu kadar kararır, geri sayım da vaktin çıkışına bu payı bırakır. */
    const val NAMAZ_MS = 10 * 60_000L
    private val DAKIKALAR = listOf(5, 10, 15)

    /** Namazı vaktin içinde bırakan süreler; boşsa beklenmez, hemen namaza kalkılır. */
    fun sureler(simdiMs: Long, vakitBitisMs: Long): List<Int> =
        DAKIKALAR.filter { simdiMs + it * 60_000L + NAMAZ_MS <= vakitBitisMs }
}
