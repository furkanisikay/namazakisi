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

    private inline fun <reified T : Enum<T>> enumOku(anahtar: String, yoksa: T): T =
        enumValues<T>().firstOrNull { it.name == p.getString(anahtar, null) } ?: yoksa
}
