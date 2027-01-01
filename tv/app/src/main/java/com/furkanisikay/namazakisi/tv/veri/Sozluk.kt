package com.furkanisikay.namazakisi.tv.veri

import android.content.Context
import com.furkanisikay.namazakisi.tv.cekirdek.TelefonSozlugu

/** Telefonun sözlük paketi (asset `dil/<kod>.ts`); açılışta arka planda ısıtılır, dil değişene dek bellekte kalır. */
object Sozluk {
    private var acik: Pair<String, TelefonSozlugu>? = null

    @Synchronized
    fun al(context: Context, dil: String): TelefonSozlugu {
        acik?.let { if (it.first == dil) return it.second }
        val paket = context.assets.open("dil/$dil.ts").bufferedReader().use { it.readText() }
        return TelefonSozlugu(paket).also { acik = dil to it }
    }
}
