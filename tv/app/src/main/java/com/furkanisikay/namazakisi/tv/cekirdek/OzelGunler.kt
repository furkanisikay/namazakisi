package com.furkanisikay.namazakisi.tv.cekirdek

import org.json.JSONObject
import java.time.LocalDate

/**
 * Diyanet'in Ramazan ve bayram günleri (`tv-tablo.json`; kaynak telefonun
 * `core/samimiyet/ozelGunler.ts` tablosu, `scripts/tv/tv-verisi-uret.js` yazar). Yalnız Türkiye
 * konumunda kullanılır: başka ülkede bayram başka gün olabilir. Tablo dışı gün = sus.
 */
class OzelGunler(
    private val ramazanlar: List<ClosedRange<LocalDate>>,
    private val bayramlar: Set<LocalDate>,
    private val sureler: List<String>,
) {
    fun ramazanMi(gun: LocalDate) = ramazanlar.any { gun in it }

    /** Tablo bu yılı biliyor mu; bilmediği yılda telefonun söylediğine bakılır. */
    fun biliyor(gun: LocalDate) = ramazanlar.any { it.start.year == gun.year }

    /** İmsakiyenin günleri: Ramazan'dan bir hafta önce görünür, bayramda kalkar. */
    fun imsakiye(bugun: LocalDate): ClosedRange<LocalDate>? = ramazanlar.firstOrNull { bugun in it.start.minusDays(7)..it.endInclusive }

    /** Bayram namazı yalnız ilk gün kılınır. */
    fun bayramMi(gun: LocalDate) = gun in bayramlar

    /** Türkçe sûre adı ("İnşirâh"). */
    fun sureAdi(sure: Int): String? = sureler.getOrNull(sure - 1)

    companion object {
        fun coz(metin: String): OzelGunler {
            val o = JSONObject(metin)
            val r = o.getJSONArray("ramazanlar")
            val b = o.getJSONArray("bayramlar")
            val s = o.getJSONArray("sureler")
            return OzelGunler(
                (0 until r.length()).map { r.getJSONArray(it).let { c -> LocalDate.parse(c.getString(0))..LocalDate.parse(c.getString(1)) } },
                (0 until b.length()).mapTo(HashSet()) { LocalDate.parse(b.getString(it)) },
                (0 until s.length()).map(s::getString),
            )
        }
    }
}
