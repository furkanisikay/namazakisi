package com.furkanisikay.namazakisi.tv.veri

import android.content.Context
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import com.furkanisikay.namazakisi.tv.cekirdek.An
import com.furkanisikay.namazakisi.tv.cekirdek.EzanSecimi
import org.json.JSONObject
import java.time.LocalDate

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

    /** Kişinin kapattığı anlar (`An.anahtar`): akşam kapatılan soru televizyon yeniden açılınca da sorulmaz. */
    var kapatilanlar: Set<String> by mutableStateOf(p.getString("kapatilanlar", "")!!.split('|').toSet())
        private set
    fun kapat(an: An) {
        kapatilanlar = (kapatilanlar + an.anahtar).toList().takeLast(KAPATILAN_SINIRI).toSet()
        p.edit().putString("kapatilanlar", kapatilanlar.joinToString("|")).apply()
    }

    private var _ezan by mutableStateOf(enumOku("ezan", EzanSecimi.YOK))
    /** Vakit girince okunacak ezan; seçilmedikçe ses çıkmaz. */
    var ezan: EzanSecimi
        get() = _ezan
        set(v) { _ezan = v; ezanSoruldu = true; p.edit().putString("ezan", v.name).apply() }

    private var _ezanSoruldu by mutableStateOf(p.getBoolean("ezan_soruldu", false))
    var ezanSoruldu: Boolean
        get() = _ezanSoruldu
        private set(v) { _ezanSoruldu = v; p.edit().putBoolean("ezan_soruldu", v).apply() }

    private var _orucSor by mutableStateOf(p.getBoolean("oruc_sor", true))
    /** Pazartesi, perşembe ve arefeden önceki akşam "yarın oruçlu musunuz?" */
    var orucSor: Boolean
        get() = _orucSor
        set(v) { _orucSor = v; p.edit().putBoolean("oruc_sor", v).apply() }

    private var _oruclar by mutableStateOf(p.getStringSet("oruclar", null).orEmpty())
    /** "Evet" denen gün; geçmiş günler her yazmada düşer. */
    fun orucEkle(gun: LocalDate) {
        _oruclar = _oruclar.filterTo(HashSet()) { it >= LocalDate.now().toString() } + gun.toString()
        p.edit().putStringSet("oruclar", _oruclar).apply()
    }
    fun orucluMu(gun: LocalDate) = gun.toString() in _oruclar

    /** Bu Ramazan gecesi kılınan teravih (dörder rekât); televizyon kapanıp açılsa da kaldığı yerden sürer. */
    private var _teravih by mutableStateOf(p.getString("teravih", "")!!)
    fun teravih(gun: LocalDate): Int = _teravih.split('|').let { if (it[0] == gun.toString()) it[1].toInt() else 0 }
    fun teravihYaz(gun: LocalDate, dortluk: Int) {
        _teravih = "$gun|$dortluk"
        p.edit().putString("teravih", _teravih).apply()
    }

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
        private const val KAPATILAN_SINIRI = 20
    }

    private inline fun <reified T : Enum<T>> enumOku(anahtar: String, yoksa: T): T =
        enumValues<T>().firstOrNull { it.name == p.getString(anahtar, null) } ?: yoksa
}
