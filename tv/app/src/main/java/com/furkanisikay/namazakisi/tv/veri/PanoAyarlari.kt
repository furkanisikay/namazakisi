package com.furkanisikay.namazakisi.tv.veri

import android.content.Context
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableLongStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import org.json.JSONObject

enum class Gorunum { GOK, DUNYA, AYET, SADE }

/** Ekranı televizyonun kendi uykusuna bırakmadan ne kadar açık tutalım. */
enum class EkranAcik { BIR_SAAT, AKSAMA_KADAR, TELEVIZYON }

/** Kumandayla değiştirilen tercihler; yazılan değer çizime hemen yansır. */
class PanoAyarlari(context: Context) {
    private val p = context.applicationContext.getSharedPreferences("namazakisi_tv_ayar", Context.MODE_PRIVATE)

    private var _gorunum by mutableStateOf(enumOku("gorunum", Gorunum.GOK))
    var gorunum: Gorunum
        get() = _gorunum
        set(v) { _gorunum = v; p.edit().putString("gorunum", v.name).apply() }

    private var _ekranAcik by mutableStateOf(enumOku("ekran_acik", EkranAcik.BIR_SAAT))
    var ekranAcik: EkranAcik
        get() = _ekranAcik
        set(v) { _ekranAcik = v; p.edit().putString("ekran_acik", v.name).apply() }

    private var _vakitSahnesi by mutableStateOf(p.getBoolean("vakit_sahnesi", true))
    /** Vakit girince ekran o vaktin sahnesine döner. */
    var vakitSahnesi: Boolean
        get() = _vakitSahnesi
        set(v) { _vakitSahnesi = v; p.edit().putBoolean("vakit_sahnesi", v).apply() }

    private var _geceKisilsin by mutableStateOf(p.getBoolean("gece_kisilsin", true))
    var geceKisilsin: Boolean
        get() = _geceKisilsin
        set(v) { _geceKisilsin = v; p.edit().putBoolean("gece_kisilsin", v).apply() }

    private var _rehberKadin by mutableStateOf(p.getBoolean("rehber_kadin", false))
    var rehberKadin: Boolean
        get() = _rehberKadin
        set(v) { _rehberKadin = v; p.edit().putBoolean("rehber_kadin", v).apply() }

    /** Rehber sayfasının sakladığı tercihler (sûreler, ses, tesbihat…). */
    var rehberTercihi: JSONObject
        get() = JSONObject(p.getString("rehber_tercihi", null) ?: "{}")
        set(v) = p.edit().putString("rehber_tercihi", v.toString()).apply()

    private var _sahur by mutableStateOf(p.getBoolean("sahur", false))
    /** Ramazan gecesi imsaka [SAHUR_ONCESI_MS] kala ekran açılır. */
    var sahur: Boolean
        get() = _sahur
        set(v) { _sahur = v; p.edit().putBoolean("sahur", v).apply() }

    private var _acilis by mutableStateOf(p.getBoolean("acilis", false))
    /** Televizyon yeniden başlayınca vakitler [ACILIS_MS] görünür. */
    var acilis: Boolean
        get() = _acilis
        set(v) { _acilis = v; p.edit().putBoolean("acilis", v).apply() }

    private var _kible by mutableStateOf(if (p.contains("kible")) p.getInt("kible", 0) else null)
    /** Kıblenin odadaki yönü (`KibleYonu`); ayarlanmadıysa null. */
    var kible: Int?
        get() = _kible
        set(v) { _kible = v; p.edit().apply { if (v == null) remove("kible") else putInt("kible", v) }.apply() }

    /** Kişinin kapattığı "vakit girdi" sahnesinin giriş anı; yalnız bu oturumda geçerli. */
    var kapatilanMs by mutableLongStateOf(0L)

    /** "Vakit girince açılsın mı?" bir kez kendiliğinden sorulur. */
    var izinSoruldu: Boolean
        get() = p.getBoolean("izin_soruldu", false)
        set(v) = p.edit().putBoolean("izin_soruldu", v).apply()

    /** Birlikte kılınan vakit. Kimin kıldığı yazılmaz; bağlı telefonlar kendi sahibine sorar. */
    fun birlikteYaz(gun: String, vakit: String, ms: Long) =
        p.edit().putString("birlikte", JSONObject().put("gun", gun).put("vakit", vakit).put("ms", ms).toString()).apply()

    /** Son üç saatte birlikte kılınan vakit; daha eskisi artık sorulmaz. */
    fun sonBirlikte(simdiMs: Long): JSONObject? = p.getString("birlikte", null)
        ?.let { JSONObject(it) }?.takeIf { simdiMs - it.getLong("ms") in 0..3 * 3_600_000L }

    companion object {
        const val SAHUR_ONCESI_MS = 45 * 60_000L
        const val ACILIS_MS = 10_000L
    }

    private inline fun <reified T : Enum<T>> enumOku(anahtar: String, yoksa: T): T =
        enumValues<T>().firstOrNull { it.name == p.getString(anahtar, null) } ?: yoksa
}
