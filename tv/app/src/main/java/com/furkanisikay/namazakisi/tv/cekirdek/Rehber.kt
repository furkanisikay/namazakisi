package com.furkanisikay.namazakisi.tv.cekirdek

import org.json.JSONArray
import org.json.JSONObject
import java.time.LocalDate

/**
 * Rehberin açılacağı yer. [id]: telefonun `NamazId`'si ya da "yanilma" / "kilinis". null = seçim ekranı, süren vaktin namazı.
 * [tur]: tesbihatın türü ("kucuk", "buyuk").
 */
data class RehberHedefi(val id: String, val bolum: Int = 0, val tur: String? = null)

/** 3B rehber sayfasına verilen ayar ve sayfanın sesleri — SAF. Telefon ikizi `NamazRehberiSayfasi.tsx`, `core/rehber`. */
object Rehber {
    /** Telefonun gönderdiği sıra (`core/cihazAgi/yuk.ts > tvDurusu`) → sayfadaki duruş. */
    val DURUSLAR = listOf("niyet", "tekbir", "kiyam", "ruku", "kavme", "secde", "celse", "kade")

    private val FARZLAR = listOf(
        "sabah" to Vakit.IMSAK, "ogle" to Vakit.OGLE, "cuma" to Vakit.OGLE,
        "ikindi" to Vakit.IKINDI, "aksam" to Vakit.AKSAM, "yatsi" to Vakit.YATSI,
    )

    /** Süren vaktin namazı. Kimin kıldığı bilinmez; kılınmışsa da rehber o vakitte açılır. */
    fun namaz(durum: PanoDurumu, kadin: Boolean, bayramMi: (LocalDate) -> Boolean): String = when (durum.aktif) {
        Vakit.GUNES -> if (bayramMi(durum.tarih)) "bayram" else if (durum.cuma && !kadin) "cuma" else "ogle"
        Vakit.OGLE -> if (durum.cuma && !kadin) "cuma" else "ogle"
        else -> FARZLAR.first { it.second == durum.aktif }.first
    }

    /**
     * @param tv televizyona özgü yazılar (`tv/rehber/tv.js > T`).
     * @param sesDosyalari `assets/rehber/ses` içindeki dosya adları ("ruku_1.mp3" → "ruku-1").
     */
    fun ayar(
        dil: String, rtl: Boolean, sozluk: TelefonSozlugu, rakamSifiri: Char, durum: PanoDurumu?, kadin: Boolean,
        bayramMi: (LocalDate) -> Boolean, tesrikMi: (LocalDate, Vakit) -> Boolean, saat: (Long) -> String,
        saklanan: JSONObject, tv: Map<String, String>, sesDosyalari: List<String>,
    ): JSONObject {
        val metin = sozluk.dal("rehber.sayfa").apply { tv["sayilir"]?.let { getJSONObject("yap").put("say", it) } }
        val o = JSONObject()
            .put("dil", dil).put("rtl", rtl).put("baslik", sozluk.al("rehber.baslik"))
            .put("ayarlar", sozluk.al("genel.sekmeler.ayarlar")).put("metin", metin)
            .put("rakamlar", (0..9).map { rakamSifiri + it }.joinToString(""))
            .put("adlar", birlestir(sozluk.dal("kaza.adlar"), sozluk.dal("nafile.adlar"))).put("kucuk", sozluk.dal("kaza.kucuk"))
            .put("sesler", JSONArray(sesDosyalari.map(::sesAdi)))
            .put("ses", sozluk.al("cihaz.durum.turkceTts")).put("hata", sozluk.al("genel.tani.bildir.baslik"))
            .put("kapat", sozluk.al("ortak.kapatin")).put("yeniden", sozluk.al("ortak.tekrarDeneyin"))
            .put("kabul", sozluk.al("samimiyet.kabulDuasi")).put("aciklama", sozluk.dal("nafile.aciklamalar"))
            .put("veri", JSONObject(listOf("oda", "erkek", "kadin", "ayetler", "kare-erkek", "kare-kadin").associateWith { "$it.bin" }))
            .put("yazi", JSONArray())
            .put("tema", JSONObject(mapOf("koyu" to true, "zemin" to "#0F2A30", "yazi" to "#FFFFFF", "soluk" to "#B8C7C9", "cizgi" to "#2A4449")))
            .put("saklanan", JSONObject(saklanan.toString()).put("cins", if (kadin) "kadin" else "erkek").put("ipucu", true).put("film", true))
            .put("tv", JSONObject(tv))
        val saatler = JSONObject()
        if (durum != null) for ((ad, v) in FARZLAR) saatler.put(ad, saat(durum.vakitler.saat(v)))
        val id = if (durum == null) "sabah" else namaz(durum, kadin, bayramMi)
        o.put("simdi", JSONObject().put("id", id).put("suruyor", durum != null && durum.aktif != Vakit.GUNES).put("saat", saatler.optString(id)).put("saatler", saatler))
        if (durum != null) o.put("tesrik", JSONArray(FARZLAR.filter { tesrikMi(durum.tarih, it.second) }.map { it.first }))
        return o
    }

    private fun birlestir(a: JSONObject, b: JSONObject) = JSONObject(a.toString()).also { c -> b.keys().forEach { c.put(it, b.get(it)) } }

    fun sesAdi(dosya: String) = dosya.removeSuffix(".mp3").replace('_', '-')
    fun sesDosyasi(ad: String) = ad.replace('-', '_') + ".mp3"

    /** Hafız kaydı (Husarî); telefon ikizi `core/rehber/kayitAdresi.ts`. Saniyeler yalnız bir parçası okunan âyetlerde. */
    data class Kayit(val no: Int, val bas: Double = 0.0, val son: Double? = null) {
        val adres get() = "https://cdn.islamic.network/quran/audio/64/ar.husary/$no.mp3"
    }

    private val ONCEKI_AYETLER = mapOf(
        1 to 0, 2 to 7, 14 to 1750, 33 to 3533, 47 to 4545, 48 to 4583, 59 to 5126, 78 to 5672, 103 to 6176, 105 to 6188,
        106 to 6193, 107 to 6197, 108 to 6204, 109 to 6207, 110 to 6213, 111 to 6216, 112 to 6221, 113 to 6225, 114 to 6230,
    )
    private val KESIT = mapOf("2:201" to (5.5 to null), "47:19" to (0.0 to 3.65), "2:285+" to (44.7 to null))

    /** "112:1" → kayıt; âyet değilse (dua) null. */
    fun kayit(ses: String): Kayit? {
        val (sure, ayet) = Regex("""^(\d+):(\d+)\+?$""").find(ses)?.destructured ?: return null
        val once = ONCEKI_AYETLER[sure.toInt()] ?: return null
        val (bas, son) = KESIT[ses] ?: (0.0 to null)
        return Kayit(once + ayet.toInt(), bas, son)
    }
}
