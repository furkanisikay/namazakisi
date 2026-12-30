package com.furkanisikay.namazakisi.ortak.rekat

/**
 * İvme ve dönüş akışlarını zaman damgasıyla birleştirir ve en çok ~60 Hz'e seyreltir — SAF.
 *
 * Bekletmeli (batch) ölçümde iki algılayıcının örnekleri ayrı öbekler hâlinde gelebilir; ivme,
 * kendi anından yeni bir dönüş gelene dek bekler. Örnek başına nesne üretilmez.
 */
class OrnekEslestirici(
    private val ornek: (dt: Double, ax: Double, ay: Double, az: Double, wx: Double, wy: Double, wz: Double) -> Unit,
) {
    private class Kuyruk {
        val an = LongArray(KAPASITE)
        val v = FloatArray(KAPASITE * 3)
        var bas = 0
        var n = 0
        fun ekle(t: Long, x: Float, y: Float, z: Float) {
            val i = (bas + n) % KAPASITE
            an[i] = t; v[i * 3] = x; v[i * 3 + 1] = y; v[i * 3 + 2] = z
            n++
        }
        fun at() { bas = (bas + 1) % KAPASITE; n-- }
    }

    private val ivmeler = Kuyruk()
    private val donusler = Kuyruk()
    private var wx = 0.0
    private var wy = 0.0
    private var wz = 0.0
    private var sonDonus = 0L
    private var sonIvme = 0L
    private var son = 0L
    private var sx = 0.0
    private var sy = 0.0
    private var sz = 0.0
    private var sn = 0

    /** Kip geçişinde iki dinleyici kısa süre birlikte açıktır: aynı örnek ikinci kez gelirse atılır. */
    fun ivme(t: Long, x: Float, y: Float, z: Float) {
        if (t <= sonIvme) return
        sonIvme = t
        if (ivmeler.n == KAPASITE) islet()
        ivmeler.ekle(t, x, y, z)
        bosalt()
    }

    fun donus(t: Long, x: Float, y: Float, z: Float) {
        if (t <= sonDonus) return
        // İvme hiç gelmiyorsa kuyruk taşmasın.
        if (donusler.n == KAPASITE) donusler.at()
        donusler.ekle(t, x, y, z)
        sonDonus = t
        bosalt()
    }

    /** Ölçüm kipi değişti: bekleyenler işlenir, araya giren boşluk süre sayılmaz. */
    fun sifirla() {
        while (ivmeler.n > 0) islet()
        donusler.n = 0
        son = 0L
        sn = 0; sx = 0.0; sy = 0.0; sz = 0.0
    }

    private fun bosalt() {
        while (ivmeler.n > 0 && ivmeler.an[ivmeler.bas] <= sonDonus) islet()
    }

    private fun islet() {
        val i = ivmeler.bas
        val t = ivmeler.an[i]
        while (donusler.n > 0 && donusler.an[donusler.bas] <= t) {
            val d = donusler.bas * 3
            wx = donusler.v[d].toDouble(); wy = donusler.v[d + 1].toDouble(); wz = donusler.v[d + 2].toDouble()
            donusler.at()
        }
        sx += ivmeler.v[i * 3]; sy += ivmeler.v[i * 3 + 1]; sz += ivmeler.v[i * 3 + 2]; sn++
        ivmeler.at()
        val fark = if (son == 0L) BOSLUK_DT else (t - son) / 1e9
        if (fark < EN_KISA_DT) return
        son = t
        val n = sn.toDouble()
        ornek(if (fark > 1.0) BOSLUK_DT else fark, sx / n, sy / n, sz / n, wx, wy, wz)
        sn = 0; sx = 0.0; sy = 0.0; sz = 0.0
    }

    private companion object {
        const val KAPASITE = 2048
        const val EN_KISA_DT = 0.015
        const val BOSLUK_DT = 0.02
    }
}
