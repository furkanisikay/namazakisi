package com.furkanisikay.namazakisi.tv.veri

import android.content.Context
import android.util.Log
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import com.furkanisikay.namazakisi.tv.cekirdek.Hutbe
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import java.io.File
import java.io.IOException
import java.net.HttpURLConnection
import java.net.URL
import java.time.LocalDateTime

/** Haftanın hutbesi: paket telefonla aynı yerden iner, sonra internetsiz okunur. Yalnız Türkiye'de. */
object HutbeDeposu {
    var hutbe by mutableStateOf<Hutbe?>(null)
        private set
    var iniyor by mutableStateOf(false)
        private set

    /** Eldekini açar, sırası geldiyse yenisine bakar. [zorla]: kişi "Tekrar deneyin" dedi. */
    suspend fun tazele(context: Context, dil: String, zorla: Boolean = false) {
        if (iniyor) return
        val paketDili = if (dil == "tr") "tr" else "en"
        val dosya = File(context.filesDir, "hutbe-$paketDili.json")
        if (hutbe == null) hutbe = withContext(Dispatchers.IO) { if (dosya.exists()) Hutbe.coz(dosya.readText())?.hutbe else null }
        val p = context.getSharedPreferences("namazakisi_tv_hutbe", Context.MODE_PRIVATE)
        if (!zorla && !Hutbe.indirilsinMi(hutbe?.tarih, System.currentTimeMillis() - p.getLong("deneme-$paketDili", 0), LocalDateTime.now())) return
        iniyor = true
        try {
            val ham = withContext(Dispatchers.IO) { indir("$KAYNAK/$paketDili.json") }
            p.edit().putLong("deneme-$paketDili", System.currentTimeMillis()).apply()
            val paket = ham?.let(Hutbe::coz) ?: return
            withContext(Dispatchers.IO) { dosya.writeText(ham) }
            hutbe = paket.hutbe
        } finally {
            iniyor = false
        }
    }

    private fun indir(adres: String): String? = try {
        val b = URL(adres).openConnection() as HttpURLConnection
        b.connectTimeout = SINIR_MS
        b.readTimeout = SINIR_MS
        try {
            if (b.responseCode == 200) b.inputStream.bufferedReader().use { it.readText() } else null
        } finally {
            b.disconnect()
        }
    } catch (e: IOException) {
        Log.w("Hutbe", "İnmedi: ${e.message}")
        null
    }

    private const val KAYNAK = "https://cdn.jsdelivr.net/gh/furkanisikay/namazakisi@hutbe-verisi"
    private const val SINIR_MS = 8_000
}
