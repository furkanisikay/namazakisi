package com.furkanisikay.namazakisi.cekirdek

import org.json.JSONObject

/**
 * Yaşayan seri çizelgesi — SAF (JVM testi: SeriCizelgesiTest). TEK BEYİN JS'tedir
 * (`src/domain/services/yasayanSeriCizelgesi.ts`): seriyi, vakitleri ve metinleri o hesaplar;
 * native yalnız `an <= şimdi` olan SON girişi çizer, çizelge biterse son girişte kalır.
 */
enum class SeriHali(val kod: String, val simge: SeriSimgeHali) {
    CANLI("canli", SeriSimgeHali.CANLI),
    AKSAM("aksam", SeriSimgeHali.CANLI),
    KORUNDU("korundu", SeriSimgeHali.CANLI),
    BUZLU("buzlu", SeriSimgeHali.BUZLU),
    COZULUYOR("cozuluyor", SeriSimgeHali.COZULEN),
}

/** Uygulama simgesinin hâli; [takmaAd] manifest'teki `activity-alias` adıdır. */
enum class SeriSimgeHali(val takmaAd: String) {
    CANLI("MainActivity"), BUZLU("SimgeBuzlu"), COZULEN("SimgeCozulen"),
}

data class SeriGirisi(
    val anMs: Long,
    val hal: SeriHali,
    val sayi: Int,
    val kilinan: Int,
    val satir: String,
    val altSatir: String?,
)

object SeriCizelgesi {
    /** Bozuk ya da boş çizelge `null`dır (eski geçerli yük üstüne yazılmaz). */
    fun coz(ham: String?): List<SeriGirisi>? = try {
        val dizi = JSONObject(ham ?: "").getJSONArray("girisler")
        (0 until dizi.length()).map { i ->
            val g = dizi.getJSONObject(i)
            SeriGirisi(
                anMs = g.getLong("an"),
                hal = SeriHali.values().firstOrNull { it.kod == g.optString("hal") } ?: SeriHali.CANLI,
                sayi = g.getInt("sayi"),
                kilinan = g.getInt("kilinan").coerceIn(0, 5),
                satir = g.getString("satir"),
                altSatir = g.optString("altSatir").ifEmpty { null },
            )
        }.sortedBy { it.anMs }.ifEmpty { null }
    } catch (_: Exception) {
        null
    }

    fun simdiki(cizelge: List<SeriGirisi>, simdiMs: Long): SeriGirisi =
        cizelge.lastOrNull { it.anMs <= simdiMs } ?: cizelge.first()

    fun sonrakiMs(cizelge: List<SeriGirisi>, simdiMs: Long): Long? =
        cizelge.firstOrNull { it.anMs > simdiMs }?.anMs
}
