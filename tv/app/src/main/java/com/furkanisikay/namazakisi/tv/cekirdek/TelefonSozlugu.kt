package com.furkanisikay.namazakisi.tv.cekirdek

import org.json.JSONArray
import org.json.JSONObject

/**
 * Telefonun sözlüğü (`src/core/dil/sozluk`), televizyonda — SAF. Telefonla ortak ekranların
 * (rehber, hutbe, oruç, teşrik…) metni buradan okunur: ikinci kez çevrilmez. Yalnız televizyona
 * özgü metin `res/values*`'tedir. Nöbetçi: `TelefonSozluguTest` (kullanılan her yol her dilde var).
 */
class TelefonSozlugu(private val kok: JSONObject) {
    constructor(paket: String) : this(JSONObject(paketAc(paket)))

    /** "rehber.sayfa.dugme.basla" → metin; {ad} yerleri [degerler]le dolar. */
    fun al(yol: String, vararg degerler: Pair<String, Any>): String =
        degerler.fold(ust(yol).getString(yol.substringAfterLast('.'))) { m, (ad, deger) -> m.replace("{$ad}", deger.toString()) }

    fun dal(yol: String): JSONObject = ust("$yol.")

    fun liste(yol: String): List<String> {
        val d: JSONArray = ust(yol).getJSONArray(yol.substringAfterLast('.'))
        return (0 until d.length()).map(d::getString)
    }

    private fun ust(yol: String): JSONObject = yol.split('.').dropLast(1).fold(kok, JSONObject::getJSONObject)
}
