package com.furkanisikay.namazakisi.saat.hatirlatma

import android.content.Context
import androidx.core.content.edit
import com.furkanisikay.namazakisi.saat.R
import com.furkanisikay.namazakisi.saat.cekirdek.PilTahmini
import com.furkanisikay.namazakisi.saat.cekirdek.VakitHesabi
import com.furkanisikay.namazakisi.saat.cekirdek.VakitHesabi.VakitAni
import com.furkanisikay.namazakisi.saat.veri.YukDeposu

/**
 * Pil sıradaki vakte yetmeyecekse ve telefon yanda değilse bir kez söylenir: kapanan saat
 * uyaramaz, kişi telefonunu yanına alabilir. Ayrı alarm kurulmaz, zincirin tetiğinde bakılır.
 */
object PilUyarisi {
    private const val PREFS = "saat_pil"
    private const val MS = "ms"
    private const val PIL = "pil"
    private const val SOYLENEN = "soylenen"

    /** Ölçer; söylenecekse sıradaki vakti döner (aynı takvim gününde ikinci kez dönmez). */
    fun olc(context: Context): VakitAni? {
        val simdi = PilTahmini.Olcum(System.currentTimeMillis(), SarjDurumu.pil(context) ?: return null)
        val prefs = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
        val onceki = if (prefs.contains(PIL)) PilTahmini.Olcum(prefs.getLong(MS, 0L), prefs.getInt(PIL, 0)) else null
        val taban = PilTahmini.taban(onceki, simdi)
        prefs.edit { putLong(MS, taban.ms).putInt(PIL, taban.pil) }
        val vakit = YukDeposu(context).yuk()?.let { VakitHesabi.siradakiNamaz(it, simdi.ms) } ?: return null
        if (prefs.getString(SOYLENEN, null) == VakitHesabi.tarih(simdi.ms)) return null
        return vakit.takeIf { PilTahmini.yetmezMi(taban, simdi, it.ms) }
    }

    fun goster(context: Context, vakit: VakitAni) {
        MuhafizBildirimci.bilgiGoster(context, vakit.vakit, vakit.ms, context.getString(R.string.pil_vakte_yetmeyebilir))
        context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit { putString(SOYLENEN, VakitHesabi.tarih(System.currentTimeMillis())) }
    }
}
