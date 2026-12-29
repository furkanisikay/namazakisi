package com.furkanisikay.namazakisi.ortak.rekat

import kotlin.math.abs
import kotlin.math.acos
import kotlin.math.max
import kotlin.math.min
import kotlin.math.sqrt

/**
 * Rekât sayacının SAF çekirdeği: telefon (`android/app`) ve saat (`wear/`) AYNI dosyayı derler.
 * Swift ikizi `modules/expo-siri-kisayollari/ios/RekatSayaci.swift`; ikisi de
 * `rekat-ornekleri.json` kayıtlarında aynı olayları aynı örnekte üretir.
 *
 * Fikir: iki durgun an arasında hız sıfırdır, dikey ivmenin çift integrali YÜKSEKLİK farkını verir.
 * Beden bir rekâtta bir kez yere iner, bir kez kalkar. Ham ölçüm saklanmaz.
 */
enum class SayacYeri { CEP, BILEK }

enum class SayacOlayTuru { INDI, TEK_SECDE, REKAT, FAZLA, BITTI }

data class SayacOlayi(val tur: SayacOlayTuru, val rekat: Int)

/** Büyüyen, kutulamasız `double` dizisi (örnek başına nesne üretilmez). */
private class Dizi(kapasite: Int) {
    var d = DoubleArray(kapasite)
    var n = 0
    fun ekle(x: Double) {
        if (n == d.size) d = d.copyOf(n * 2)
        d[n++] = x
    }
}

class RekatSayaci(
    private var beklenen: Int,
    sira: List<Int> = emptyList(),
    private val yer: SayacYeri = SayacYeri.CEP,
    /** Kendiliğinden izlemede ilk rekât, iki secde kesin görülmeden sayılmaz (sandalyeden kalkış). */
    private var kati: Boolean = false,
) {
    private val sira = ArrayDeque(sira)
    private val esik = if (yer == SayacYeri.BILEK) 0.42 else 0.25

    // Yerçekimi yönü (tamamlayıcı süzgeç, cihaz ekseninde birim vektör).
    private var gx = 0.0
    private var gy = 0.0
    private var gz = 0.0
    private var gVar = false

    private var t = 0.0
    private var taban = 0.0
    private var ai = 0.0
    private var wi = 0.0
    private var sakin = 0.0
    private var hareket = false
    private var hs = 0.0
    private val izDt = Dizi(512)
    private val izAv = Dizi(512)
    private var kalkisBas = 0.0

    private var ayaktaMi = true
    var rekat = 1
        private set
    private var indiAn = 0.0
    private var rx = 0.0
    private var ry = 0.0
    private var rz = 0.0
    private var refVar = false

    // Cep: inişten sonraki açı izi ve durgun parçalar.
    private val aciAn = Dizi(400)
    private val aciDeger = Dizi(400)
    private var sonrakiAci = 0.0
    private class Parca(var a: Double, var s: Double)
    private val parcalar = ArrayList<Parca>()

    // Bilek: iniş sonrası in-çık-in izi.
    private var y0 = 0.0
    private var dip = 0.0
    private var tepe = 0.0
    private var asama = 0
    private var ikiIndi = false
    private var oturBas = 0.0
    private var yukari = 0.0
    private var yukariAn = 0.0

    private var ilkOturus = 0.0

    val yerde get() = !ayaktaMi
    val sure get() = t
    val siradaVar get() = sira.isNotEmpty()

    /** Ham ölçüm: ivme m/s² (yerçekimi dahil), dönüş rad/s. */
    fun ornek(dt: Double, ax: Double, ay: Double, az: Double, wx: Double, wy: Double, wz: Double): SayacOlayi? {
        val n = sqrt(ax * ax + ay * ay + az * az)
        if (dt <= 0.0 || n < 1e-6) return null
        val ux = ax / n
        val uy = ay / n
        val uz = az / n
        if (!gVar) {
            gx = ux; gy = uy; gz = uz; gVar = true
        } else {
            val cx = gy * wz - gz * wy
            val cy = gz * wx - gx * wz
            val cz = gx * wy - gy * wx
            gx += cx * dt; gy += cy * dt; gz += cz * dt
            val k = if (abs(n - 9.81) < .6) .02 else .001
            gx += (ux - gx) * k; gy += (uy - gy) * k; gz += (uz - gz) * k
            val m = sqrt(gx * gx + gy * gy + gz * gz)
            gx /= m; gy /= m; gz /= m
        }
        return ekle(dt, ax * gx + ay * gy + az * gz - 9.81, sqrt(wx * wx + wy * wy + wz * wz))
    }

    private fun aci(): Double = acos(max(-1.0, min(1.0, rx * gx + ry * gy + rz * gz))) * 57.2958

    private fun ekle(dt: Double, hamAv: Double, w: Double): SayacOlayi? {
        // Algılayıcının ölçek ve sapma hatası yalnız durgunken öğrenilir; düşülmezse yükseklik kayar.
        if (wi < .35 && abs(ai) < .8) taban += (hamAv - taban) * min(1.0, dt)
        val av = hamAv - taban
        t += dt
        val u = min(1.0, dt / .08)
        ai += (av - ai) * u
        wi += (w - wi) * u
        val gv = if (hareket && hs > 1.6) 2.0 else 1.0
        val durgun = abs(ai) < .4 * gv && wi < .45 * gv
        hs = if (hareket) hs + dt else 0.0
        sakin = if (durgun) sakin + dt else 0.0
        if (!durgun && !hareket) {
            hareket = true
            izDt.n = 0; izAv.n = 0
            kalkisBas = t
        }
        if (hareket && izDt.n < AZAMI_IZ) { izDt.ekle(dt); izAv.ekle(av) }
        if (ayaktaMi && sakin > 1) {
            val k = min(1.0, dt)
            if (refVar) { rx += (gx - rx) * k; ry += (gy - ry) * k; rz += (gz - rz) * k }
            else { rx = gx; ry = gy; rz = gz; refVar = true }
        }
        if (yer == SayacYeri.CEP && !ayaktaMi && refVar) aciIzle(dt, durgun)
        if (!hareket || sakin < .25) return null
        hareket = false
        // Dakikalarca süren kesintisiz hareket (yürüyüş) namaz hareketi değildir.
        if (izDt.n >= AZAMI_IZ) return null
        return hareketBitti()
    }

    private fun aciIzle(dt: Double, durgun: Boolean) {
        if (t >= sonrakiAci && aciAn.n < 400) { sonrakiAci = t + .1; aciAn.ekle(t); aciDeger.ekle(aci()) }
        if (!durgun) return
        val a = aci()
        val s = parcalar.lastOrNull()
        if (s != null && abs(s.a - a) < ACI_FARK / 2) { s.s += dt; s.a += (a - s.a) * .02 }
        else {
            if (s != null && s.s < .2) parcalar.removeAt(parcalar.size - 1)
            parcalar.add(Parca(a, dt))
        }
    }

    private fun hareketBitti(): SayacOlayi? {
        var vv = 0.0
        var sure = 0.0
        for (i in 0 until izDt.n) { vv += izAv.d[i] * izDt.d[i]; sure += izDt.d[i] }
        val oncekiAsama = asama
        val oncekiOtur = oturBas
        var x = 0.0
        var y = 0.0
        var ts = t - sure
        for (i in 0 until izDt.n) {
            val d = izDt.d[i]
            x += (izAv.d[i] - vv / sure) * d
            y += x * d
            ts += d
            if (yer == SayacYeri.BILEK && !ayaktaMi) tara(x * d, ts)
        }
        if (yer == SayacYeri.BILEK && ayaktaMi) {
            // Tekbir: el kulağa kalkıp iner; yere iniş değildir.
            if (y > .35) { yukari = y; yukariAn = t; return null }
            if (y < -esik && yukari > 0 && t - yukariAn < 8) {
                val net = y + yukari
                yukari = 0.0
                // El kaldırmadan sonra bile bu kadar derin iniş secdedir (rükûdan kalkarken el kaldıran).
                if (net > -.2 || (net > -esik && y > -.65)) return null
            }
        }
        if (ayaktaMi && y < -esik) {
            ayaktaMi = false
            indiAn = t
            parcalar.clear(); aciAn.n = 0; aciDeger.n = 0
            y0 = 0.0; dip = 0.0; asama = 0; ikiIndi = false; oturBas = t
            return SayacOlayi(SayacOlayTuru.INDI, rekat)
        }
        if (ayaktaMi || y <= esik) return null
        ayaktaMi = true
        val iki = if (yer == SayacYeri.BILEK) ikiIndi else ikiSecde(max(kalkisBas, t - 2.2))
        if (!iki && (kati || t - indiAn < 14)) return SayacOlayi(SayacOlayTuru.TEK_SECDE, rekat)
        kati = false
        val otur = if (yer == SayacYeri.BILEK) (if (oncekiAsama >= 3) kalkisBas - oncekiOtur else 0.0) else cepteOturus()
        if (beklenen > 0 && rekat >= beklenen && otur >= sonOturusEsigi()) {
            val e = SayacOlayi(SayacOlayTuru.BITTI, beklenen)
            rekat = 1
            ilkOturus = 0.0
            sira.removeFirstOrNull()?.let { beklenen = it }
            return e
        }
        if (rekat == 2 && otur > 4) ilkOturus = otur
        rekat++
        return SayacOlayi(if (beklenen in 1 until rekat) SayacOlayTuru.FAZLA else SayacOlayTuru.REKAT, rekat)
    }

    /** Son oturuş, kişinin kendi ilk oturuşuna göre uzundur; sabit süre hızlı kılanı yanıltır. */
    private fun sonOturusEsigi() = if (beklenen == 2) 7.0 else if (ilkOturus > 0) 1.5 * ilkOturus else 15.0

    private fun cepteOturus(): Double = parcalar.fold(0.0) { m, p -> if (p.a > 30 && p.s > m) p.s else m }

    /** Uyluk secdede dik, oturuşta yatıktır; arada bir tepe varsa iki secde yapılmıştır. */
    private fun ikiSecde(son: Double): Boolean {
        var enAz = Double.POSITIVE_INFINITY
        var fark = 0.0
        var tp = Double.NEGATIVE_INFINITY
        for (i in 0 until aciAn.n) {
            if (aciAn.d[i] > son) break
            val a = aciDeger.d[i]
            if (a - enAz > fark) { fark = a - enAz; tp = a }
            if (fark > ACI_FARK && tp - a > ACI_FARK) return true
            if (a < enAz) enAz = a
        }
        return false
    }

    /** Elin yerdeki yüksekliği: 1 = secdeden doğruldu, 2 = yeniden indi, 3 = yeniden doğruldu. */
    private fun tara(x: Double, ts: Double) {
        y0 += x
        if (asama % 2 == 0) {
            if (y0 < dip) dip = y0
            if (y0 - dip > ZIKZAK) { asama++; tepe = y0; oturBas = ts }
        } else {
            if (y0 > tepe) tepe = y0
            if (tepe - y0 > ZIKZAK) {
                // Ayaktaki boya çıkıp inen el oturmuyordur: secde izi baştan aranır.
                if (tepe - dip > OTURUS_TAVANI) asama = 0 else if (++asama == 2) ikiIndi = true
                dip = y0
            }
        }
    }

    /** Ayağa kalkmadan bitirildi mi (telefon cepten çıktı, kişi tesbihatta oturuyor)? */
    fun oturaraktanTamamMi(): Boolean = !ayaktaMi && beklenen > 0 && rekat == beklenen &&
        (if (yer == SayacYeri.BILEK) asama >= 3 else ikiSecde(t))

    private companion object {
        const val AZAMI_IZ = 6000
        const val ACI_FARK = 7.0
        const val ZIKZAK = .09
        const val OTURUS_TAVANI = .6
    }
}
