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
    private val gunler: Map<LocalDate, String> = emptyMap(),
) {
    fun ramazanMi(gun: LocalDate) = ramazanlar.any { gun in it }

    /** Tablo bu yılı biliyor mu; bilmediği yılda telefonun söylediğine bakılır. */
    fun biliyor(gun: LocalDate) = ramazanlar.any { it.start.year == gun.year }

    /** İmsakiyenin günleri: Ramazan'dan bir hafta önce görünür, bayramda kalkar. */
    fun imsakiye(bugun: LocalDate): ClosedRange<LocalDate>? = ramazanlar.firstOrNull { bugun in it.start.minusDays(7)..it.endInclusive }

    /** Bayram namazı yalnız ilk gün kılınır. */
    fun bayramMi(gun: LocalDate) = gun in bayramlar

    /** "arefe", "kadir", "kandil", "ramazanBayrami", "kurbanBayrami"…; olağan günde null. */
    fun tur(gun: LocalDate): String? = gunler[gun]

    /** Oruç tutulmayan bayram günleri. */
    fun orucYasak(gun: LocalDate) = tur(gun)?.endsWith("Bayrami") == true

    /** Bu namaz gününün farzı teşrik tekbirinin 23 vaktinden kaçıncısı (telefon ikizi `core/ozelGun/tesrik.ts`). */
    fun tesrikSirasi(gun: LocalDate, vakit: Vakit): Int? {
        val v = FARZLAR.indexOf(vakit)
        if (v < 0) return null
        for (n in 0L..4L) {
            val arefe = gun.minusDays(n)
            if (tur(arefe) != "arefe" || tur(arefe.plusDays(1)) != "kurbanBayrami") continue
            return (n.toInt() * FARZLAR.size + v + 1).takeIf { it <= TESRIK_VAKIT_SAYISI }
        }
        return null
    }

    /** Türkçe sûre adı ("İnşirâh"). */
    fun sureAdi(sure: Int): String? = sureler.getOrNull(sure - 1)

    companion object {
        const val TESRIK_VAKIT_SAYISI = 23
        private val FARZLAR = Vakit.entries - Vakit.GUNES

        fun coz(metin: String): OzelGunler {
            val o = JSONObject(metin)
            val r = o.getJSONArray("ramazanlar")
            val b = o.getJSONArray("bayramlar")
            val s = o.getJSONArray("sureler")
            return OzelGunler(
                (0 until r.length()).map { r.getJSONArray(it).let { c -> LocalDate.parse(c.getString(0))..LocalDate.parse(c.getString(1)) } },
                (0 until b.length()).mapTo(HashSet()) { LocalDate.parse(b.getString(it)) },
                (0 until s.length()).map(s::getString),
                o.getJSONObject("gunler").let { g -> g.keys().asSequence().associate { LocalDate.parse(it) to g.getString(it) } },
            )
        }
    }
}
