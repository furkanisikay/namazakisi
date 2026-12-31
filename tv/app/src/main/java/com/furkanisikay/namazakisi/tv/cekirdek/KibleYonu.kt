package com.furkanisikay.namazakisi.tv.cekirdek

/** Kıblenin odadaki yönü: 0 = televizyonun olduğu taraf, artı = televizyona bakanın sağı (derece). SAF. */
enum class KibleYonu {
    ON, SAG_ON, SAG, SAG_ARKA, ARKA, SOL_ARKA, SOL, SOL_ON;

    companion object {
        const val ADIM = 15
        fun bul(derece: Int): KibleYonu = entries[Math.floorMod(Math.round(derece / 45f), 8)]
    }
}
