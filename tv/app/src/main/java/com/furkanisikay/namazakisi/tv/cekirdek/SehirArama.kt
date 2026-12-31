package com.furkanisikay.namazakisi.tv.cekirdek

import org.json.JSONObject
import java.text.Normalizer
import kotlin.math.abs
import kotlin.math.cos
import kotlin.math.hypot

/** Telefonsuz seçilebilen yer: Türkiye'nin illeri ve ilçeleri, dünyanın şehirleri. */
data class Sehir(
    val ad: String,
    val lat: Double,
    val lng: Double,
    /** ISO 3166-1 alfa-2. */
    val ulke: String,
    /** IANA saat dilimi. */
    val bolge: String,
    /** Nüfus (bin); aynı harflerle başlayanların sırası. */
    val nufus: Int,
    /** İlçenin ili; öbürlerinde null. */
    val il: String? = null,
    /** Yalnız Türkiye illerinde. */
    val plaka: String? = null,
    private val ascii: String = ad,
) {
    val anahtar = SehirArama.anahtar(ad)
    /** "Köln" hem KOLN hem KOELN yazınca bulunur. */
    val anahtar2 = if (ascii == ad) anahtar else SehirArama.anahtar(ascii)
}

/** Şehir listesi, arama ve tahmin. Saf; veri `assets/`ten metin olarak gelir. */
class SehirArama(val sehirler: List<Sehir>) {
    fun eslesen(q: String): List<Sehir> =
        if (q.isEmpty()) sehirler else sehirler.filter { uyar(it.anahtar, q) || uyar(it.anahtar2, q) }

    /** [q]dan sonra gelebilecek harfler; ekranda yalnız bunlar durur. Boşluk sonda. */
    fun harfler(eslesen: List<Sehir>, q: String): List<Char> {
        val h = sortedSetOf<Char>()
        for (s in eslesen) {
            sonraki(s.anahtar, q, h)
            if (s.anahtar2 !== s.anahtar) sonraki(s.anahtar2, q, h)
        }
        return h.filter { it in 'a'..'z' } + if (q.isNotEmpty() && ' ' in h) listOf(' ') else emptyList()
    }

    /** Tam ad, sonra televizyonun ülkesi, sonra nüfus. */
    fun sirala(eslesen: List<Sehir>, q: String, evUlkesi: String?, adet: Int): List<Sehir> =
        eslesen.sortedWith(
            compareByDescending<Sehir> { q.isNotEmpty() && (it.anahtar == q || it.anahtar2 == q) }
                .thenByDescending { it.ulke == evUlkesi }
                .thenByDescending { it.nufus },
        ).distinctBy { Triple(it.ad, it.il, it.ulke) }.take(adet)

    /**
     * Televizyonun saat dilimindeki en olası şehir; dilim listede yoksa null. Dilimin adını taşıyan şehir
     * en kalabalığın yarısı kadarsa o seçilir (Amsterdam, Rotterdam'ın önüne geçer). [ayni]: eski ad ile
     * yeni adı eşleyen karşılaştırma (Asia/Calcutta = Asia/Kolkata).
     */
    fun tahmin(ayni: (String) -> Boolean): Sehir? {
        val dilimler = sehirler.mapTo(HashSet()) { it.bolge }.filter(ayni).toSet()
        val oradakiler = sehirler.filter { it.bolge in dilimler }
        val enBuyuk = oradakiler.maxByOrNull { it.nufus } ?: return null
        val adas = anahtar(enBuyuk.bolge.substringAfterLast('/'))
        return oradakiler.filter { uyar(it.anahtar2, adas) || uyar(it.anahtar, adas) }
            .maxByOrNull { it.nufus }?.takeIf { it.nufus * 2 >= enBuyuk.nufus } ?: enBuyuk
    }

    /** Yaklaşık konuma en yakın yer; [AZAMI_KM]'den uzaksa null. */
    fun enYakin(lat: Double, lng: Double): Sehir? {
        val en = cos(Math.toRadians(lat))
        fun km(s: Sehir): Double {
            val boylam = abs(s.lng - lng).let { if (it > 180) 360 - it else it }
            return hypot(s.lat - lat, boylam * en) * 111.2
        }
        return sehirler.minByOrNull(::km)?.takeIf { km(it) <= AZAMI_KM }
    }

    /** Söylenen söz: önce bütünü, bulunmazsa ilk sözcüğü ("Kadıköy İstanbul"). Bulunamazsa null. */
    fun soylenen(soz: String): String? {
        val k = anahtar(soz)
        return listOf(k, k.substringBefore(' ')).firstOrNull { q -> q.isNotEmpty() && sehirler.any { uyar(it.anahtar, q) || uyar(it.anahtar2, q) } }
    }

    companion object {
        private const val AZAMI_KM = 150
        /** iller.json nüfus taşımaz; öneri sırası için en kalabalık dört il önde, öbür iller ilçelerin önünde. */
        private val IL_SIRASI = mapOf("34" to 15000, "06" to 5800, "35" to 4400, "16" to 3200)
        private const val TR_DILIMI = "Europe/Istanbul"
        private val HARF = mapOf('ı' to "i", 'İ' to "i", 'ß' to "ss", 'æ' to "ae", 'Æ' to "ae", 'ø' to "o", 'Ø' to "o", 'đ' to "d", 'Đ' to "d", 'ł' to "l", 'Ł' to "l", 'œ' to "oe", 'Œ' to "oe", 'þ' to "th")

        /** Telefon ikizi `dunyaSehirleri.ts > aramaAnahtari`: yalnız [a-z0-9] ve tek boşluk. */
        fun anahtar(metin: String): String {
            val sb = StringBuilder()
            var bosluk = false
            for (c in if (metin.all { it.code < 128 }) metin else Normalizer.normalize(metin, Normalizer.Form.NFD)) {
                if (c.code in 0x300..0x36F) continue
                val parca = HARF[c] ?: when (c) {
                    in 'A'..'Z' -> (c + 32).toString()
                    in 'a'..'z', in '0'..'9' -> c.toString()
                    else -> ""
                }
                if (parca.isEmpty()) {
                    bosluk = true
                    continue
                }
                if (bosluk && sb.isNotEmpty()) sb.append(' ')
                bosluk = false
                sb.append(parca)
            }
            return sb.toString()
        }

        private fun uyar(anahtar: String, q: String) = anahtar.startsWith(q) || anahtar.contains(" $q")

        private fun sonraki(k: String, q: String, h: MutableSet<Char>) {
            if (k.startsWith(q)) k.getOrNull(q.length)?.let(h::add)
            if (q.isEmpty()) return
            var i = k.indexOf(" $q")
            while (i >= 0) {
                k.getOrNull(i + 1 + q.length)?.let(h::add)
                i = k.indexOf(" $q", i + 1)
            }
        }

        /** [ilceler] `ilceler.txt`, [dunya] telefonun `dunya.bin`i (biçim: `dunya-sehirleri-uret.js`). Bozuk satır atlanır. */
        fun coz(iller: List<Il>, ilceler: String, dunya: String): SehirArama {
            val sonuc = ArrayList<Sehir>(36_000)
            iller.mapTo(sonuc) { Sehir(it.ad, it.lat, it.lng, "TR", TR_DILIMI, IL_SIRASI[it.plaka] ?: 900, plaka = it.plaka) }
            val ilAdi = iller.associate { it.plaka to it.ad }
            for (satir in ilceler.lineSequence()) {
                val a = satir.split('\t')
                if (a.size < 4) continue
                sonuc += Sehir(a[1], a[2].toDoubleOrNull() ?: continue, a[3].toDoubleOrNull() ?: continue, "TR", TR_DILIMI, 100, il = ilAdi[a[0]])
            }
            var dilimler = emptyList<String>()
            for (satir in dunya.lineSequence()) {
                if (satir.startsWith("#S ")) dilimler = satir.substring(3).split('\t')
                if (satir.isEmpty() || satir[0] == '#') continue
                val a = satir.split('\t')
                if (a.size < 8) continue
                val dilim = a[6].toIntOrNull()?.let(dilimler::getOrNull) ?: continue
                sonuc += Sehir(
                    a[0], a[2].toDoubleOrNull() ?: continue, a[3].toDoubleOrNull() ?: continue, a[4], dilim,
                    a[7].toIntOrNull() ?: 0, ascii = a[1].ifEmpty { a[0] },
                )
            }
            return SehirArama(sonuc)
        }
    }
}

/** Ülke → hesap yöntemi (`assets/ulke-hesap.json`, telefonun ülke varsayılanları). null özet = Türkiye yolu. */
class UlkeHesabi(json: String) {
    private val o = JSONObject(json)

    fun varsayilan(s: Sehir): TvHesap? = oku("ulkeler", s)

    /** İki takvimin eşit sayıldığı ülkede (Azerbaycan) öbür takvim; kişi seçer. */
    fun esit(s: Sehir): TvHesap? = oku("esit", s)

    private fun oku(tablo: String, s: Sehir): TvHesap? {
        val sira = o.getJSONObject(tablo).optJSONArray(s.ulke)?.getInt(if (abs(s.lat) > o.getInt("esik")) 1 else 0) ?: return null
        return if (sira < 0) null else TvHesapCozucu.coz(o.getJSONArray("ozetler").getJSONObject(sira))
    }
}
