package com.furkanisikay.namazakisi.tv.cekirdek

import org.json.JSONArray
import org.json.JSONException
import org.json.JSONObject
import java.time.DayOfWeek
import java.time.LocalDate
import java.time.LocalDateTime

/** Haftanın hutbesi (telefon ikizi `core/hutbe/hutbe.ts`). SAF. */
class Hutbe(
    val tarih: LocalDate,
    val baslik: String,
    val metin: List<String>,
    val dipnot: List<String>,
    /** Yalnız Diyanet'in kendi adresi. */
    val ses: String?,
    val soru: String?,
    val ayet: Pair<String, String>?,
) {
    /** Okuma sayfaları: en çok [SAYFA] harf, cümle bölünmez; [Sayfa.kunye] sayfada geçen dipnotlar. */
    fun sayfalar(): List<Sayfa> {
        val cumleler = metin.flatMap { it.split(CUMLE_SONU) }.filter(String::isNotBlank)
        val gruplar = mutableListOf<StringBuilder>()
        for (c in cumleler) {
            val son = gruplar.lastOrNull()
            if (son != null && son.length + c.length < SAYFA) son.append(' ').append(c.trim()) else gruplar.add(StringBuilder(c.trim()))
        }
        return gruplar.map { g ->
            val nolar = DIPNOT.findAll(g).mapNotNull { no(it.value) }
            Sayfa(g.replace(DIPNOT, ""), nolar.mapNotNull { dipnot.getOrNull(it - 1)?.trimEnd('.') }.distinct().joinToString(" · ").ifEmpty { null })
        }
    }

    class Sayfa(val metin: String, val kunye: String?)

    companion object {
        private const val SAYFA = 260
        private const val USTLER = "⁰¹²³⁴⁵⁶⁷⁸⁹"
        private val DIPNOT = Regex("[$USTLER]+")
        private val CUMLE_SONU = Regex("(?<=[.!?…][”’\"]?[$USTLER]{0,2})\\s+(?=[\\p{Lu}“‘\"])")
        private val KAYNAK = Regex("^https://dinhizmetleri\\.diyanet\\.gov\\.tr/.+")

        private fun no(ust: String) = ust.map { USTLER.indexOf(it) }.joinToString("").toIntOrNull()

        /** Paketteki en yeni hutbe; tanınmayan paket null (eldeki hutbe ezilmesin). [Paket.hutbe] null = kaldırıldı. */
        fun coz(ham: String): Paket? = try {
            val p = JSONObject(ham)
            val h = p.getJSONArray("hutbeler")
            if (p.getInt("surum") != 1) null
            else Paket(
                if (p.optBoolean("kapali")) null
                else (0 until h.length()).mapNotNull { hutbe(h.getJSONObject(it)) }.maxByOrNull { it.tarih },
            )
        } catch (_: JSONException) {
            null
        }

        private fun hutbe(h: JSONObject): Hutbe? {
            val metin = h.optJSONArray("metin").metinler()
            val tarih = runCatching { LocalDate.parse(h.optString("tarih")) }.getOrNull()
            if (tarih == null || metin.isEmpty() || h.optString("baslik").isBlank()) return null
            val oz = h.optJSONObject("oz")
            val ayet = oz?.optJSONObject("ayet")
            return Hutbe(
                tarih, h.getString("baslik"), metin, h.optJSONArray("dipnot").metinler(),
                h.metin("ses")?.takeIf(KAYNAK::matches), oz?.metin("soru"),
                ayet?.metin("metin")?.let { m -> ayet.metin("kunye")?.let { m to it } },
            )
        }

        private fun JSONArray?.metinler() = if (this == null) emptyList() else (0 until length()).mapNotNull { (opt(it) as? String)?.takeIf(String::isNotBlank) }
        private fun JSONObject.metin(ad: String) = (opt(ad) as? String)?.takeIf(String::isNotBlank)

        /** Hutbe perşembe öğleden sonra yüklenir; o andan başlayarak ertesi günün hutbesi beklenir. */
        fun beklenen(simdi: LocalDateTime): LocalDate {
            val gun = simdi.toLocalDate()
            if (gun.dayOfWeek == DayOfWeek.THURSDAY && simdi.hour >= 14) return gun.plusDays(1)
            return gun.minusDays(((gun.dayOfWeek.value + 2) % 7).toLong())
        }

        /** Beklenen hutbe yoksa saatte bir, varsa günde bir bakılır. */
        fun indirilsinMi(eldeki: LocalDate?, gecenMs: Long, simdi: LocalDateTime): Boolean =
            gecenMs < 0 || gecenMs >= if (eldeki == null || eldeki < beklenen(simdi)) SAAT else 24 * SAAT

        private const val SAAT = 3_600_000L
    }

    class Paket(val hutbe: Hutbe?)
}
