package expo.modules.countdownnotification.cekirdek

import org.json.JSONObject

/**
 * Resimli bildirim kartının içeriği — SAF (Android import ETMEZ).
 *
 * JS üretir (`src/core/bildirim/bildirimKarti.ts`) ve bildirimin `data.kart` alanına yazar;
 * native'in kendi bildirimleri (cami, sayaç, "Kıldım" onayı) doğrudan kurar. Alan adları ve
 * [GOKLER] / [SEKILLER] kodları JS ile AYNI olmalı.
 */
data class KartVerisi(
    val ust: String,
    val buyuk: String,
    val cumle: String = "",
    val kunye: String = "",
    val gok: String,
    val sekil: String = CAMI_UZAK,
    /** Vaktin geçen payı (0..1). `null` = çubuk yok, güneş gökyüzünün kendi yerinde. */
    val ilerleme: Double? = null,
    /** `bes` şeklinde dolu daire sayısı. */
    val sayi: Int = 0,
    /** Bildirimin kendiliğinden kalkma süresi (dk); 0 = kalkmaz. */
    val omurDk: Int = 0,
    /** Kapalı kartta [ust] sığmazsa yazılan kısa hâli; verilmezse ilk parçası ("İkindi · Camiye…" → "İkindi"). */
    val ustDar: String = ust.substringBefore(" · "),
) {
    companion object {
        /** Varsayılan sahne: ufukta küçük cami. */
        const val CAMI_UZAK = "vakit"
        val GOKLER = setOf("imsak", "kusluk", "ogle", "ikindi", "aksam", "yatsi", "yesil", "seri")
        val SEKILLER = setOf(CAMI_UZAK, "sahur", "iftar", "konum", "cami", "yol", "takvim", "bes", "seri", "camide", "namazda", "teheccud", "tan")

        /** Kart yoksa, bozuksa ya da görünen satırlardan biri boşsa `null` → düz bildirim. */
        fun coz(json: JSONObject?): KartVerisi? {
            if (json == null) return null
            val ust = json.optString("ust").trim()
            val buyuk = json.optString("buyuk").trim()
            if (ust.isEmpty() || buyuk.isEmpty()) return null
            val pay = json.optDouble("ilerleme", Double.NaN)
            return KartVerisi(
                ust = ust,
                buyuk = buyuk,
                cumle = json.optString("cumle").trim(),
                kunye = json.optString("kunye").trim(),
                gok = json.optString("gok").takeIf { it in GOKLER } ?: "yesil",
                sekil = json.optString("sekil").takeIf { it in SEKILLER } ?: CAMI_UZAK,
                ilerleme = if (pay.isNaN()) null else pay.coerceIn(0.0, 1.0),
                sayi = json.optInt("sayi", 0).coerceIn(0, 5),
                omurDk = json.optInt("omurDk", 0).coerceAtLeast(0),
            )
        }

        /** Bildirim gövdesi: ilk satır cümle, kalanı künye ("— Buhârî…" / "- Nisâ…" öneksiz). */
        fun govdeyiBol(govde: String): Pair<String, String> {
            val temiz = govde.trim()
            val i = temiz.indexOf('\n')
            if (i < 0) return temiz to ""
            return temiz.substring(0, i).trim() to temiz.substring(i).trim().replace(Regex("^[—-]\\s*"), "")
        }

        /** Cümle sonu; ardından küçük harf gelirse kısaltmadır ("15 Min. bis"). Çince ve Japoncada boşluk yoktur. */
        private val CUMLE_SONU = Regex("(?<=[.!?؟۔।။።។])\\s+(?=[^\\p{Ll}])|(?<=[。！？])(?=.)")

        /**
         * Açık karta sığdırmak için denenecek (cümle, künye) çiftleri: önce tamamı, sonra birer TAM cümle
         * eksiği. Cümle BAŞTAN eksilir: sondaki çağrı ("namaza ara ver") kalır, durumu büyük satır zaten
         * söyler. Künye sondan eksilir; künyesi olan cümleye (ayet, hadis) dokunulmaz.
         */
        fun kisaltmalar(cumle: String, kunye: String): List<Pair<String, String>> {
            val sinirlar = CUMLE_SONU.findAll(kunye.ifEmpty { cumle }).toList()
            return listOf(cumle to kunye) + if (kunye.isEmpty()) {
                sinirlar.map { cumle.substring(it.range.last + 1) to "" }
            } else {
                sinirlar.reversed().map { cumle to kunye.substring(0, it.range.first) }
            }
        }

        /** Sayaç kimliğinin sonundaki vakit (`<önek><tarih>_<vakit>`) → gökyüzü. */
        fun sayacGogu(tema: String, id: String): String = when (tema) {
            "iftar" -> "aksam"
            "sahur" -> "yatsi"
            "seri" -> "seri"
            // Vakit çıkarken: imsak güneşe, öğle ikindiye doğru kapanır; kendi göğünde kalır.
            else -> vakitGogu(id.substringAfterLast('_'))
        }

        private val VAKIT_SAYACI = Regex("^sayac_(\\d{4}-\\d{2}-\\d{2})_(imsak|ogle|ikindi|aksam|yatsi)$")

        /** Namaz vakti sayacının (`sayac_<tarih>_<vakit>`) "Kıldım" hedefi; başka sayaçta `null`. */
        fun sayacVakti(id: String): Pair<String, String>? =
            VAKIT_SAYACI.find(id)?.destructured?.let { (tarih, vakit) -> tarih to vakit }

        fun vakitGogu(vakit: String): String = when (vakit) {
            "imsak", "sabah" -> "imsak"
            "gunes" -> "kusluk"
            "ogle", "ikindi", "aksam", "yatsi" -> vakit
            else -> "yesil"
        }
    }
}
