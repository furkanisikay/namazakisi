package com.furkanisikay.namazakisi.tv.cekirdek

import org.json.JSONObject
import java.time.LocalDate
import java.util.Base64
import java.util.zip.InflaterInputStream

/** @property meal o dilde meal yoksa `null` (yalnız Arapça). @property kaynak "…, QuranEnc 1.0.4". */
data class Ayet(val ref: String, val sure: Int, val ar: String, val meal: String?, val kaynak: String?)

/**
 * Günün ayeti — SAF. Havuz ve seçim telefonla aynıdır (`src/core/icerik/gununAyeti.ts`): aynı
 * paket dosyaları derlemede asset'e kopyalanır (`build.gradle.kts > ayetPaketi`), seçim kuralı
 * burada ikizdir. Nöbetçi: `GununAyetiTest` ↔ jest `TvVakitParitesi.test.ts` (`tv-ayet-fiksturu.json`).
 */
object GununAyeti {
    private const val ADIM = 73

    /** Telefonda gösterilen yazıya çevrilen meal (Kiril → Latin) TV'de çevrilemez; Arapçası gösterilir. */
    private val CEVRILEN = setOf("uz")

    /** @param paket "temel" ya da dil kodu → paket dosyasının metni; dosya yoksa `null`. */
    fun sec(namazGunu: LocalDate, dil: String, paket: (String) -> String?): Ayet? {
        val temel = JSONObject(paketAc(paket("temel") ?: return null))
        val kunye = temel.getJSONObject("kaynaklar").getJSONObject("mealler").optJSONObject(dil)
        val meal = if (kunye == null) null else paket(dil)?.let { JSONObject(paketAc(it)) }
        val kayitlar = temel.getJSONArray("kayitlar")
        val havuz = (0 until kayitlar.length()).map(kayitlar::getJSONObject).filter { meal == null || meal.has(it.getString("ref")) }
        if (havuz.isEmpty()) return null
        var adim = ADIM
        while (ebob(adim, havuz.size) != 1) adim++
        val k = havuz[Math.floorMod(namazGunu.toEpochDay() * adim, havuz.size.toLong()).toInt()]
        val ref = k.getString("ref")
        val gosterilen = if (dil in CEVRILEN) null else meal?.getString(ref)
        return Ayet(
            ref, k.getInt("sure"), k.getString("ar"), gosterilen,
            gosterilen?.let { "${kunye!!.getString("baslik")}, QuranEnc ${kunye.getString("surum")}" },
        )
    }

    private fun ebob(a: Int, b: Int): Int = if (b == 0) a else ebob(b, a % b)
}

private val VERI = Regex("export const veri = '([^']+)'")

/** Telefonun sıkıştırılmış paketi (`scripts/dil/paketle.js`) → JSON metni. */
fun paketAc(kaynak: String): String {
    val ham = Base64.getDecoder().decode(VERI.find(kaynak)!!.groupValues[1])
    return InflaterInputStream(ham.inputStream()).use { it.readBytes().toString(Charsets.UTF_8) }
}
