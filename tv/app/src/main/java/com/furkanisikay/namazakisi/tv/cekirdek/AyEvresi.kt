package com.furkanisikay.namazakisi.tv.cekirdek

/** Gökteki ayın bugünkü biçimi (ortalama kavuşum; resim için yarım günden iyi). SAF. */
object AyEvresi {
    /** 2000-01-06 18:14 UTC yeni ayı. */
    private const val YENI_AY_MS = 947_182_440_000L
    private const val KAVUSUM_MS = 29.530588853 * 86_400_000

    /** 0 yeni ay, 0,5 dolunay, 1'e doğru yeniden incelir. */
    fun evre(ms: Long): Double {
        val x = (ms - YENI_AY_MS) / KAVUSUM_MS
        return x - Math.floor(x)
    }
}
