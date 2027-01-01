package com.furkanisikay.namazakisi.cekirdek

import org.json.JSONObject
import kotlin.math.PI
import kotlin.math.abs
import kotlin.math.acos
import kotlin.math.asin
import kotlin.math.atan
import kotlin.math.atan2
import kotlin.math.cos
import kotlin.math.exp
import kotlin.math.floor
import kotlin.math.max
import kotlin.math.min
import kotlin.math.pow
import kotlin.math.sin
import kotlin.math.sqrt
import kotlin.math.tan

/**
 * "Vakit size geliyor" dünya kutusunun saf çekirdeği: ne söylenir ([DunyaKarari]) ve dünya nasıl
 * görünür ([DunyaCizimi]). Swift ikizi `WidgetKarari.swift` "Dünya kutusu" bölümü; ortak örnek
 * `src/test/resources/dunya-ornek.json`.
 */
data class DunyaMetni(val ad: String, val icin: String, val kalan: String, val kildim: String, val kilindi: String)

/** @param farkDk Vaktin şehre, kullanıcıdan kaç dakika sonra girdiği ([DunyaKarari.SIRA] sırasıyla; doğuda eksi). */
data class DunyaSehri(val ad: String, val enlem: Double, val boylam: Double, val farkDk: List<Int>)

data class DunyaVerisi(
    val enlem: Double,
    val boylam: Double,
    val siz: String,
    val dua: String,
    val metin: Map<String, DunyaMetni>,
    val sehirler: List<DunyaSehri>,
) {
    companion object {
        /** Vakit yükünün `dunya` alanı (`dunyaYuku.ts`); bozuksa istisna atar, okuyan yakalar. */
        fun coz(o: JSONObject): DunyaVerisi {
            val metin = o.getJSONObject("metin")
            val sehirler = o.getJSONArray("sehirler")
            return DunyaVerisi(
                enlem = o.getDouble("enlem"),
                boylam = o.getDouble("boylam"),
                siz = o.getString("siz"),
                dua = o.getString("dua"),
                metin = DunyaKarari.SIRA.associateWith { kod ->
                    val m = metin.getJSONObject(kod)
                    DunyaMetni(m.getString("ad"), m.getString("icin"), m.getString("kalan"), m.getString("kildim"), m.getString("kilindi"))
                },
                sehirler = (0 until sehirler.length()).map { i ->
                    val s = sehirler.getJSONObject(i)
                    val f = s.getJSONArray("f")
                    DunyaSehri(s.getString("ad"), s.getDouble("e"), s.getDouble("b"), DunyaKarari.SIRA.indices.map(f::getInt))
                },
            )
        }
    }
}

/**
 * @param kilinacak Kılınmamış aktif vakit; varsa sayaç onun çıkışına sayar ve "Kıldım" görünür.
 * @param kilinan Kılınmış aktif vakit; düğmenin yerinde duayı gösterir.
 * @param hedef Sayacın saydığı giriş.
 * @param isik Işığın izlediği vakit girişi.
 * @param sehir Işığın en son vardığı şehir.
 */
data class DunyaHali(
    val kilinacak: VakitAni?,
    val kilinan: VakitAni?,
    val hedef: VakitAni,
    val isik: VakitAni,
    val sehir: DunyaSehri?,
)

object DunyaKarari {
    val SIRA = listOf(VakitKodlari.SABAH, VakitKodlari.GUNES, VakitKodlari.OGLE, VakitKodlari.IKINDI, VakitKodlari.AKSAM, VakitKodlari.YATSI)

    /** Yeni giren vaktin ışığı bu kadar süre kullanıcının üstünden batıya izlenir. */
    const val IZLEME_DK = 30
    private const val BATI_SEHRI_DK = 25
    private const val DK = 60_000L

    /** Çizimin yenileneceği an: vakit sınırı ya da bu aralık, hangisi önceyse. */
    const val YENILEME_DK = 25

    fun hal(vakitler: List<VakitAni>, simdiMs: Long, veri: DunyaVerisi?, kilindiMi: (VakitAni) -> Boolean): DunyaHali? {
        val durum = VakitCizelgesi.durumHesapla(vakitler, simdiMs)
        val sirali = vakitler.sortedBy { it.ms }
        val sonrakiGiris = sirali.firstOrNull { it.ms > simdiMs } ?: return null
        val aktif = durum.aktif
        val kilindi = aktif != null && kilindiMi(aktif)
        val kilinacak = aktif?.takeIf { !kilindi }
        val hedef = if (kilinacak != null) sonrakiGiris else durum.sonraki ?: return null
        val isik = aktif?.takeIf { simdiMs - it.ms < IZLEME_DK * DK } ?: sonrakiGiris
        return DunyaHali(kilinacak, aktif?.takeIf { kilindi }, hedef, isik, veri?.let { sehir(it, isik, simdiMs) })
    }

    fun doguda(s: DunyaSehri, veri: DunyaVerisi): Boolean = normDerece(s.boylam - veri.boylam) > 0

    private fun sehir(veri: DunyaVerisi, isik: VakitAni, simdiMs: Long): DunyaSehri? {
        val k = SIRA.indexOf(isik.kod)
        val girdi = simdiMs >= isik.ms
        return veri.sehirler.mapNotNull { s ->
            val gecenDk = (simdiMs - isik.ms) / DK.toDouble() - s.farkDk[k]
            val dogu = normDerece(s.boylam - veri.boylam)
            val uygun = if (girdi) dogu < 0 && gecenDk < BATI_SEHRI_DK else dogu > 1
            if (gecenDk >= 0 && uygun) s to gecenDk else null
        }.minByOrNull { it.second }?.first
    }
}

/** Kamera: `e`/`b` İstanbul'a göre ayar, `u` uzaklık (dünya yarıçapı), `eg` eğim, `f` dikey görüş (derece). */
enum class DunyaBoyu(val e: Double, val b: Double, val u: Double, val eg: Double, val f: Double) {
    SERIT(20.0, 4.0, 1.5, 40.5, 17.0),
    KUCUK(20.0, -5.0, 1.5, 40.5, 33.0),
    GENIS(15.0, 0.0, 1.5, 40.5, 33.0),
    BUYUK(17.0, -1.0, 1.6, 36.0, 46.0),
}

private const val RD = PI / 180

private fun normDerece(x: Double): Double = ((x + 180) % 360 + 360) % 360 - 180

private fun yumusak(a: Double, b: Double, x: Double): Double {
    val t = ((x - a) / (b - a)).coerceIn(0.0, 1.0)
    return t * t * (3 - 2 * t)
}

private class V3(val x: Double, val y: Double, val z: Double) {
    operator fun times(k: Double) = V3(x * k, y * k, z * k)
    operator fun plus(o: V3) = V3(x + o.x, y + o.y, z + o.z)
    operator fun minus(o: V3) = V3(x - o.x, y - o.y, z - o.z)
    fun nokta(o: V3) = x * o.x + y * o.y + z * o.z
}

private fun yon(enlem: Double, boylam: Double) =
    V3(cos(enlem * RD) * cos(boylam * RD), cos(enlem * RD) * sin(boylam * RD), sin(enlem * RD))

/**
 * Bir anın dünyası. Güneşin yeri o andan hesaplanır, ışık kullanıcının GERÇEK vaktinde üstünden
 * geçecek biçimde hizalanır ([kayma]); hesap yöntemi farkı bu yüzden çizgiyi kaydırmaz.
 */
class DunyaCizimi(
    private val boy: DunyaBoyu,
    private val w: Int,
    private val h: Int,
    veri: DunyaVerisi,
    hal: DunyaHali,
    simdiMs: Long,
) {
    private val k = DunyaKarari.SIRA.indexOf(hal.isik.kod)
    private val gunes = Gunes(simdiMs)
    /** Güneşin, vakit kullanıcıya girdiği andaki yüksekliği: çizginin biçimi hesap yönteminden bağımsız kalır. */
    private val yukseklik: Double
    private val kayma: Double
    private val goz: V3
    private val ileri: V3
    private val ust: V3
    private val sag: V3
    private val fov = tan(boy.f * RD / 2)

    init {
        val vakitte = Gunes(hal.isik.ms)
        yukseklik = asin(vakitte.yon.nokta(yon(veri.enlem, veri.boylam)))
        kayma = vakitte.saatAcisi(veri.boylam) - vakitte.vakitAcisi(k, veri.enlem * RD, yukseklik)
        val kalanDk = (hal.isik.ms - simdiMs) / 60_000.0
        val uzak = hal.sehir?.let { normDerece(it.boylam - veri.boylam) } ?: 31.0
        val b = boy.b + veri.boylam + 8 + if (kalanDk > 0) ((uzak - 17) * .6).coerceIn(0.0, 19.0) else -min(12.0, -kalanDk * .2)
        val e = (veri.enlem - 41 + boy.e).coerceIn(-55.0, 45.0)
        val y = yon(e, b)
        val kuzey = V3(-sin(e * RD) * cos(b * RD), -sin(e * RD) * sin(b * RD), cos(e * RD))
        goz = y * boy.u
        ileri = y * -cos(boy.eg * RD) + kuzey * sin(boy.eg * RD)
        ust = y * sin(boy.eg * RD) + kuzey * cos(boy.eg * RD)
        sag = V3(-sin(b * RD), cos(b * RD), 0.0)
    }

    /** Yerin resimdeki noktası; ufkun ardındaysa `null`. */
    fun yer(enlem: Double, boylam: Double): Pair<Float, Float>? {
        val p = yon(enlem, boylam)
        val v = p - goz
        if (v.nokta(p) > 0) return null
        val z = v.nokta(ileri) * fov / (h / 2.0)
        return (w / 2 + v.nokta(sag) / z).toFloat() to (h / 2 - v.nokta(ust) / z).toFloat()
    }

    /**
     * @param karo Dünya resminin i. dilimi ([KARO_EN]×[KARO_BOY]; üst yarı gündüz, alt yarı gece ışıkları).
     *   Bellek için dilimler tek tek istenir.
     */
    fun ciz(karo: (Int) -> IntArray?): IntArray {
        val sw = w * ORNEK
        val sh = h * ORNEK
        val dilim = ByteArray(sw * sh)
        val top = FloatArray(w * h * 3)
        val gerekli = BooleanArray(KARO_SAYISI)
        for (j in 0 until sh) for (i in 0 until sw) {
            val y = isin(i, j, sw, sh)
            val p = kesisim(y)
            if (p == null) {
                dilim[j * sw + i] = -1
                gok(y, top, (j / ORNEK * w + i / ORNEK) * 3)
            } else {
                val d = (floor((atan2(p.y, p.x) / RD + 180) / KARO_DERECE).toInt()).coerceIn(0, KARO_SAYISI - 1)
                dilim[j * sw + i] = d.toByte()
                gerekli[d] = true
            }
        }
        for (d in 0 until KARO_SAYISI) {
            if (!gerekli[d]) continue
            val resim = karo(d) ?: continue
            for (j in 0 until sh) for (i in 0 until sw) {
                if (dilim[j * sw + i].toInt() != d) continue
                val y = isin(i, j, sw, sh)
                yuzey(y, kesisim(y) ?: continue, d, resim, top, (j / ORNEK * w + i / ORNEK) * 3)
            }
        }
        return IntArray(w * h) { n ->
            val koyu = karartma((n % w + .5) / w, (n / w + .5) / h)
            fun kanal(c: Int, zemin: Double): Int {
                val renk = min(1.0, top[n * 3 + c] / (ORNEK * ORNEK).toDouble())
                return ((renk * (1 - koyu) + zemin * koyu) * 255 + .5).toInt()
            }
            (0xFF shl 24) or (kanal(0, .004) shl 16) or (kanal(1, .012) shl 8) or kanal(2, .039)
        }
    }

    /** Yazının altı: sayaç ve saat ufka değil koyu göğe basar. */
    private fun karartma(x: Double, y: Double): Double = when (boy) {
        DunyaBoyu.SERIT ->
            if (x < .56) .85 * (1 - ((x - .22) / .24).coerceIn(0.0, 1.0)) else .8 * ((x - .66) / .34).coerceIn(0.0, 1.0)
        DunyaBoyu.BUYUK -> .7 * max(0.0, 1 - y / .35)
        DunyaBoyu.GENIS -> .7 * max(0.0, 1 - y / .5)
        DunyaBoyu.KUCUK -> max(.7 * max(0.0, 1 - y / .5), .8 * max(0.0, (y - .7) / .3))
    }

    private fun isin(i: Int, j: Int, sw: Int, sh: Int): V3 {
        val qx = (2 * (i + .5) / sw - 1) * sw / sh * fov
        val qy = (1 - 2 * (j + .5) / sh) * fov
        val v = ileri + sag * qx + ust * qy
        return v * (1 / sqrt(v.nokta(v)))
    }

    private fun kesisim(y: V3): V3? {
        val b = goz.nokta(y)
        val d = b * b - goz.nokta(goz) + 1
        if (d < 0 || -b - sqrt(d) < 0) return null
        return goz + y * (-b - sqrt(d))
    }

    private fun gok(y: V3, t: FloatArray, o: Int) {
        val b = goz.nokta(y)
        val en = sqrt(max(0.0, goz.nokta(goz) - b * b))
        val hale = if (b < 0) exp(-(en - 1) * 34) else 0.0
        val u = goz - y * b
        val s = yumusak(-.35, .4, u.nokta(gunes.yon) / sqrt(u.nokta(u)))
        val q = y * 210.0
        val h = V3(floor(q.x), floor(q.y), floor(q.z))
        val n = sin(h.x * 12.9 + h.y * 78.2 + h.z * 37.7) * 43758.5
        // Yıldız gözün ortasındaki yuvarlak benektir; göz bütünüyle boyanırsa üçgen görünür.
        val m = q - h - V3(.5, .5, .5)
        val yildiz = yumusak(.997, 1.0, n - floor(n)) * (1 - yumusak(.1, .5, sqrt(m.nokta(m)))) * .9 * (1 - hale)
        t[o] += (.008 + (.05 + .25 * s) * hale + .8 * yildiz).toFloat()
        t[o + 1] += (.014 + (.10 + .48 * s) * hale + .85 * yildiz).toFloat()
        t[o + 2] += (.035 + (.26 + .74 * s) * hale + yildiz).toFloat()
    }

    private fun yuzey(y: V3, p: V3, d: Int, resim: IntArray, t: FloatArray, o: Int) {
        val f = asin(p.z.coerceIn(-1.0, 1.0))
        val boylam = atan2(p.y, p.x) / RD
        val px = 1 + (boylam + 180 - d * KARO_DERECE) / KARO_DERECE * (KARO_EN - 2) - .5
        val py = ((90 - f / RD) / 180 * YARIM - .5).coerceIn(0.0, YARIM - 1.001)
        val x0 = px.toInt().coerceIn(0, KARO_EN - 2)
        val y0 = py.toInt()
        val ax = px - x0
        val ay = py - y0
        fun ornek(satir: Int, kaydir: Int): Double {
            val n = (satir + y0) * KARO_EN + x0
            fun v(q: Int) = (resim[q] shr kaydir and 0xFF) / 255.0
            return (v(n) * (1 - ax) + v(n + 1) * ax) * (1 - ay) + (v(n + KARO_EN) * (1 - ax) + v(n + KARO_EN + 1) * ax) * ay
        }
        val sn = p.nokta(gunes.yon)
        val gz = yumusak(-.10, .16, sn)
        val gunduz = .25 + 1.15 * max(sn, 0.0) + .18 * gz
        val kirmizi = ornek(0, 16)
        val mavi = ornek(0, 0)
        var r = kirmizi.let { (it * .035 + .004) * (1 - gz) + it * gunduz * gz }
        var g = ornek(0, 8).let { (it * .055 + .008) * (1 - gz) + it * gunduz * gz }
        var b = mavi.let { (it * .12 + .02) * (1 - gz) + it * gunduz * gz }
        val il = max(0.0, ornek(YARIM, 0) - .05)
        val sehirIsigi = il.pow(1.15) * 2.2 * (1 - gz)
        val alaca = exp(-((sn - .015) / .055).pow(2)) * .10
        r += sehirIsigi + .95 * alaca
        g += .72 * sehirIsigi + .38 * alaca
        b += .38 * sehirIsigi + .12 * alaca
        // Vaktin ışığı: çizgi değil, önü yumuşak giren ve ardında sönen bir tan.
        val m = normDerece(gunes.saatAcisi(boylam) - gunes.vakitAcisi(k, f, yukseklik) - kayma) * 4
        val ty = yumusak(-16.0, 14.0, m) * exp(-max(m, 0.0) / 34)
        val on = exp(-((m - 5) / 9).pow(2))
        val yer = .35 + 1.1 * .33 * (r + g + b)
        // Koyu suda turuncu ışık kahverengi lekeye döner.
        val su = 1 - (.55 + .4 * gz) * yumusak(1.1, 1.7, mavi / (kirmizi + .02))
        val isik = (ty * (.17 + .36 * yer) + on * (.15 + .20 * yer)) * (1 - .1 * gz) * su
        val uyanan = il.pow(.85) * 2.6 * ty * (1 - gz)
        val hava = (1 + y.nokta(p)).coerceIn(0.0, 1.0).pow(4) * (.10 + .45 * gz)
        t[o] += (r + isik + uyanan + .25 * hava).pow(.92).toFloat()
        t[o + 1] += (g + .70 * isik + .80 * uyanan + .5 * hava).pow(.92).toFloat()
        t[o + 2] += (b + .32 * isik + .46 * uyanan + hava).pow(.92).toFloat()
    }

    /** Güneşin yeri (düşük duyarlıklı gök almanağı; resim için bir dakikadan iyi). */
    private class Gunes(ms: Long) {
        private val gun = ms / 86_400_000.0 - 10957.5
        private val dek: Double
        private val altBoylam: Double
        val yon: V3

        init {
            val g = (357.529 + .98560028 * gun) * RD
            val q = 280.459 + .98564736 * gun
            val l = (q + 1.915 * sin(g) + .020 * sin(2 * g)) * RD
            val egim = 23.439 * RD
            dek = asin(sin(egim) * sin(l))
            val zaman = normDerece(q - atan2(cos(egim) * sin(l), cos(l)) / RD)
            altBoylam = normDerece(180 - (ms / 86_400_000.0 - floor(ms / 86_400_000.0)) * 360 - zaman)
            yon = yon(dek / RD, altBoylam)
        }

        /** Güneşin öğleden bu yana aldığı yol (derece). */
        fun saatAcisi(boylam: Double) = normDerece(boylam - altBoylam)

        /** Vaktin girdiği saat açısı; açılar yalnız çizginin biçimini verir, yerini kayma. */
        fun vakitAcisi(k: Int, enlem: Double, yukseklik: Double): Double {
            if (k == 2) return 0.0
            val a = if (k == 3) atan(1 / (1 + tan(abs(enlem - dek)))) else yukseklik
            val h = acos(((sin(a) - sin(enlem) * sin(dek)) / (cos(enlem) * cos(dek))).coerceIn(-1.0, 1.0)) / RD
            return if (k < 2) -h else h
        }
    }

    companion object {
        /** Güneşin ufuktan yüksekliği (derece; ufkun altında eksi). */
        fun gunesYuksekligi(ms: Long, enlem: Double, boylam: Double): Double =
            asin(Gunes(ms).yon.nokta(yon(enlem, boylam)).coerceIn(-1.0, 1.0)) / RD

        const val KARO_SAYISI = 16
        const val KARO_EN = 258
        const val KARO_BOY = 4096
        private const val YARIM = KARO_BOY / 2
        private const val KARO_DERECE = 360.0 / KARO_SAYISI
        private const val ORNEK = 2
    }
}
