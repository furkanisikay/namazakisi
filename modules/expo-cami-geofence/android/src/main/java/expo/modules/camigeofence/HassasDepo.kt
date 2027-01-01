package expo.modules.camigeofence

import android.content.Context
import expo.modules.camigeofence.cekirdek.BasincOrnegi
import expo.modules.camigeofence.cekirdek.HassasBilgi
import org.json.JSONArray
import org.json.JSONObject
import java.security.MessageDigest
import java.util.UUID

/**
 * Hassas yerlerin öğrenilen verisi — ayrı dosya, ayar kaydına ve yedeğe GİRMEZ.
 *
 * Ağ kimlikleri kuruluma özel tuzla özetlenip kısaltılır: kayıttan yönlendiricinin adresi
 * okunamaz, iki telefonun kaydı karşılaştırılamaz. Ağ ADI hiç yazılmaz. Okuma fırlatmaz.
 */
object HassasDepo {
    private const val DOSYA = "namazakisi_cami_hassas"
    private const val TUZ = "tuz"
    private const val YERLER = "yerler"
    private const val ICERIDE = "iceride"
    private const val HALKA = "halka"
    private const val ADAY = "aday"
    private const val UZAKLIK = "uzaklik"
    private const val SIRADA = "sirada"
    private const val HALKA_AZAMI = 12

    /** Doğrulama bekleyen giriş. */
    data class Aday(val yerId: String, val hPa: Double?, val katFarki: Double?, val eylem: String)

    private fun prefs(ctx: Context) = ctx.getSharedPreferences(DOSYA, Context.MODE_PRIVATE)
    private fun nesne(ctx: Context, a: String) = try { JSONObject(prefs(ctx).getString(a, null) ?: "{}") } catch (_: Exception) { JSONObject() }
    private fun dizi(ctx: Context, a: String) = try { JSONArray(prefs(ctx).getString(a, null) ?: "[]") } catch (_: Exception) { JSONArray() }
    private fun yaz(ctx: Context, a: String, deger: Any?) = prefs(ctx).edit().apply { if (deger == null) remove(a) else putString(a, deger.toString()) }.apply()

    @Synchronized
    private fun tuz(ctx: Context): String = prefs(ctx).getString(TUZ, null)
        ?: UUID.randomUUID().toString().also { prefs(ctx).edit().putString(TUZ, it).commit() }

    fun agKimligi(ctx: Context, bssid: String): String =
        MessageDigest.getInstance("SHA-256").digest("${tuz(ctx)}|$bssid".toByteArray()).take(6).joinToString("") { "%02x".format(it) }

    // ------------------------------------------------------------------ yer bilgisi
    fun bilgi(ctx: Context, yerId: String): HassasBilgi = try {
        val o = nesne(ctx, YERLER).optJSONObject(yerId) ?: JSONObject()
        HassasBilgi(
            tanitildiMs = o.optLong("tanitildiMs"),
            izler = izler(o.optJSONArray("izler")),
            digerIzler = izler(o.optJSONArray("digerIzler")),
            katFarki = if (o.has("katFarki")) o.getDouble("katFarki") else null,
            girisSayisi = o.optInt("girisSayisi"),
            hatirlat = o.optBoolean("hatirlat"),
            sorulanTur = if (o.has("sorulanTur")) o.getString("sorulanTur") else null,
        )
    } catch (_: Exception) {
        HassasBilgi()
    }

    private fun izler(a: JSONArray?): List<Map<String, Int>> = if (a == null) emptyList() else
        (0 until a.length()).map { i -> a.getJSONObject(i).let { iz -> iz.keys().asSequence().associateWith { iz.getInt(it) } } }

    /** null → yerin bütün izi silinir. */
    @Synchronized
    fun bilgiYaz(ctx: Context, yerId: String, b: HassasBilgi?) {
        val t = nesne(ctx, YERLER)
        if (b == null) {
            t.remove(yerId)
        } else {
            t.put(
                yerId,
                JSONObject().put("tanitildiMs", b.tanitildiMs).put("girisSayisi", b.girisSayisi).put("hatirlat", b.hatirlat)
                    .put("izler", JSONArray(b.izler.map { JSONObject(it) }))
                    .put("digerIzler", JSONArray(b.digerIzler.map { JSONObject(it) }))
                    .also { o ->
                        b.katFarki?.let { o.put("katFarki", it) }
                        b.sorulanTur?.let { o.put("sorulanTur", it) }
                    },
            )
        }
        yaz(ctx, YERLER, t)
    }

    /** Az önce silinen yerlerin izi yalnız BELLEKTE durur: "Geri alın" denirse yeniden tanıtmak gerekmesin. */
    private val silinenler = HashMap<String, JSONObject>()

    /** Artık hassas olmayan (silinen, kapatılan) yerlerin izi diskte kalmaz. */
    @Synchronized
    fun buda(ctx: Context, hassasIdler: Set<String>) {
        val t = nesne(ctx, YERLER)
        val fazla = t.keys().asSequence().filter { it !in hassasIdler }.toList()
        val donen = hassasIdler.filter { !t.has(it) && it in silinenler }
        if (fazla.isEmpty() && donen.isEmpty()) return
        fazla.forEach { id -> t.optJSONObject(id)?.let { silinenler[id] = it }; t.remove(id) }
        donen.forEach { t.put(it, silinenler.remove(it)) }
        yaz(ctx, YERLER, t)
    }

    // ------------------------------------------------------------------ çevresinde olunan yerler
    fun icerideler(ctx: Context): Set<String> = dizi(ctx, ICERIDE).let { a -> (0 until a.length()).map { a.optString(it) }.toSet() }

    @Synchronized
    fun iceriYaz(ctx: Context, idler: Collection<String>, iceride: Boolean) {
        val eski = icerideler(ctx)
        val yeni = if (iceride) eski + idler else eski - idler.toSet()
        if (yeni == eski) return
        yaz(ctx, ICERIDE, JSONArray(yeni))
        // Çevreden çıkan kişinin basınç geçmişi başka bir yerindir.
        if (yeni.isEmpty()) prefs(ctx).edit().remove(HALKA).remove(ADAY).remove(UZAKLIK).apply()
    }

    // ------------------------------------------------------------------ yoklama belleği
    /** Kurulu alarmın zamanı (0 = yok): sık yeniden kurulum yoklamayı ertelemesin. */
    fun sirada(ctx: Context): Long = prefs(ctx).getLong(SIRADA, 0)
    fun siradaYaz(ctx: Context, ms: Long) = prefs(ctx).edit().putLong(SIRADA, ms).apply()

    fun halka(ctx: Context): List<BasincOrnegi> = dizi(ctx, HALKA).let { a ->
        (0 until a.length()).mapNotNull { i -> a.optJSONArray(i)?.let { BasincOrnegi(it.optLong(0), it.optDouble(1)) } }.filter { !it.hPa.isNaN() }
    }

    @Synchronized
    fun halkayaEkle(ctx: Context, o: BasincOrnegi) =
        yaz(ctx, HALKA, JSONArray((halka(ctx) + o).takeLast(HALKA_AZAMI).map { JSONArray().put(it.zamanMs).put(it.hPa) }))

    fun aday(ctx: Context): Aday? = nesne(ctx, ADAY).takeIf { it.has("yerId") }?.let {
        Aday(it.optString("yerId"), if (it.has("hPa")) it.optDouble("hPa") else null, if (it.has("katFarki")) it.optDouble("katFarki") else null, it.optString("eylem"))
    }

    fun adayYaz(ctx: Context, a: Aday?) = yaz(
        ctx,
        ADAY,
        a?.let { JSONObject().put("yerId", it.yerId).put("eylem", it.eylem).apply { a.hPa?.let { h -> put("hPa", h) }; a.katFarki?.let { k -> put("katFarki", k) } } },
    )

    /** Mescitteyken görülen son benzerlikler (basıncı olmayan telefonda çıkış). */
    fun benzerlikler(ctx: Context): List<Double> = dizi(ctx, UZAKLIK).let { a -> (0 until a.length()).map { a.optDouble(it) } }
    fun benzerlikleriYaz(ctx: Context, l: List<Double>) = yaz(ctx, UZAKLIK, if (l.isEmpty()) null else JSONArray(l.takeLast(2)))
}
