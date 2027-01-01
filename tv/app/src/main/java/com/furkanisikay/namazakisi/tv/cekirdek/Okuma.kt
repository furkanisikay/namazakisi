package com.furkanisikay.namazakisi.tv.cekirdek

import org.json.JSONArray
import org.json.JSONObject
import java.time.LocalDate
import java.util.Base64
import java.util.Locale
import java.util.zip.GZIPInputStream

/** Arapçasıyla okunan metin ve üç okunuşu (Türkçe el yazımı, Latin, Kiril). */
class Okuma(val ar: String, private val tr: String, private val latin: String, private val kiril: String) {
    /** Dilin okunuşu; Arap harfli dilde null (metnin kendisi okunur). Telefon ikizi `core/rehber/okunus.ts > okunusSec`. */
    fun okunus(dil: String): String? = when {
        dil == "tr" -> tr
        else -> when (yaziTuru(dil)) {
            Character.UnicodeScript.ARABIC -> null
            Character.UnicodeScript.CYRILLIC -> kiril
            else -> latin
        }
    }

    private fun yaziTuru(dil: String) = tvDili(dil).aylar.first().first(Char::isLetter).let { Character.UnicodeScript.of(it.code) }

    companion object {
        fun coz(c: JSONArray, bas: Int = 0) = Okuma(c.getString(bas), c.getString(bas + 1), c.getString(bas + 2), c.getString(bas + 3))
    }
}

/** `tv-okuma.json` (kaynak telefon, `scripts/tv/tv-verisi-uret.js` yazar). SAF. */
class Okumalar(
    val ezan: List<Okuma>,
    val ezanDuasi: Okuma,
    val tesrik: List<Okuma>,
    val sureler: List<EzberSuresi>,
    /** Namaz sözleri: [sözlükteki anlam anahtarı, söz]. */
    val sozler: List<Pair<String, Okuma>>,
    /** Yalnız Türkçe: soru, cevap, künye. */
    val bilgiler: List<Bilgi>,
) {
    companion object {
        fun coz(metin: String): Okumalar {
            val o = JSONObject(metin)
            fun <T> JSONArray.cevir(f: (JSONArray) -> T) = (0 until length()).map { f(getJSONArray(it)) }
            val sureler = o.getJSONArray("sureler")
            return Okumalar(
                ezan = o.getJSONArray("ezan").cevir(Okuma::coz),
                ezanDuasi = Okuma.coz(o.getJSONArray("ezanDuasi")),
                tesrik = o.getJSONArray("tesrik").cevir(Okuma::coz),
                sureler = (0 until sureler.length()).map(sureler::getJSONObject).map {
                    EzberSuresi(it.getInt("no"), Okuma.coz(it.getJSONArray("ad")), it.getJSONArray("ayetler").cevir(Okuma::coz))
                },
                sozler = o.getJSONArray("sozler").cevir { it.getString(0) to Okuma.coz(it, 1) },
                bilgiler = o.getJSONArray("bilgiler").cevir { Bilgi(it.getString(0), it.getString(1), it.getString(2)) },
            )
        }
    }
}

class EzberSuresi(val no: Int, val ad: Okuma, val ayetler: List<Okuma>) {
    fun baslik(dil: String) = ad.okunus(dil) ?: ad.ar
}

private val SOZCUK_SINIRI = Regex(""" |(?<=\p{L})(?=[’']\p{L}{1,3}-)|(?<=\p{L}{3})(?=[ia]ll(?:âh|ez))""")
private val ONEKLER = setOf("ve", "fe", "li", "bi", "yâ")

/**
 * Metnin sözcükleri; yan yana konunca metnin kendisidir. Okunuş, Arapçasında ayrı yazılan yerden bölünür
 * ("yevmi’d-dîn" iki, "ve lâ" bir sözcük), böylece iki satırda aynı sözcük gizlenir.
 */
fun sozcukler(metin: String): List<String> {
    val sinir = SOZCUK_SINIRI.findAll(metin).map { it.range.last + 1 }.toList() + metin.length
    val sonuc = mutableListOf<String>()
    var bas = 0
    for (s in sinir) {
        if (metin.substring(bas, s).trim().lowercase(Locale.ROOT) in ONEKLER) continue
        sonuc += metin.substring(bas, s)
        bas = s
    }
    return sonuc
}

/**
 * Rehberin âyet paketinden (`assets/rehber/ayetler.bin`, `scripts/rehber` yazar) bir dilin meali:
 * `baslik` (yayımcı) ve `ayetler` ("112:1" → metin). Dilin meali yoksa null.
 */
fun mealAc(paket: String, dil: String): JSONObject? {
    // Düzenli ifade kullanılmaz: Android'inki bu uzunlukta (yüz binlerce harf) sessizce eşleşmiyor.
    val b64 = paket.substringBeforeLast('"').substringAfterLast('"')
    val json = GZIPInputStream(Base64.getDecoder().decode(b64).inputStream()).bufferedReader().use { it.readText() }
    return JSONObject(json).getJSONObject("meal").optJSONObject(dil)
}

class Bilgi(val soru: String, val cevap: String, val kunye: String)

object GununBilgisi {
    /** Dilin bilgi havuzu (telefon ikizi `core/icerik/gununBilgisi.ts > bilgiHavuzu`). */
    fun havuz(o: Okumalar, s: TelefonSozlugu, dil: String): List<Bilgi> {
        val sozler = o.sozler.map { (anahtar, soz) ->
            val okunus = soz.okunus(dil) ?: soz.ar
            Bilgi(s.al("gununAyeti.bilgi.neDemek", "soz" to okunus), s.al("rehber.sayfa.anlam.$anahtar"), s.al("rehber.baslik"))
        }
        return if (dil == "tr") sozler + o.bilgiler else sozler
    }

    /** O gün ilk görünen bilgi; her gün sıradaki, havuz bitince başa döner. */
    fun sira(gun: LocalDate, boy: Int): Int = Math.floorMod(gun.toEpochDay(), boy.toLong()).toInt()
}
