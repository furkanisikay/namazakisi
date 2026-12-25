package expo.modules.countdownnotification

import android.content.Context
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.LinearGradient
import android.graphics.Paint
import android.graphics.Path
import android.graphics.RectF
import android.graphics.Shader
import androidx.core.graphics.PathParser
import expo.modules.countdownnotification.cekirdek.KartVerisi

/**
 * Bildirim kartının sağındaki sahne: vaktin ya da konunun hazır resmi (`sahne_*.webp`, kaynağı
 * `scripts/bildirim-sahneleri/`), resmi olmayan şekil tuvalde çizilir (ufuk, cami, güneş/hilal). Gökyüzü ŞEFFAF
 * kalır, arkadaki geçiş düzende çizilir → kart uzayınca resim bozulmaz. Ölçüler dp.
 */
internal object KartSahnesi {
    const val EN = 200f
    const val DAR_BOY = 48f
    const val GENIS_BOY = 150f

    /** Bildirim paketi sınırı: resim en çok bu yoğunlukta çizilir. */
    private const val EN_COK_YOGUNLUK = 2.5f
    private const val KOSE = 16f
    private const val DAR_RESIM_EN = 96f

    /** İkindi bu paydan sonra çınar altından gün batımına geçer. */
    private const val IKINDI_SONU = .55

    private const val SARI = 0xFFFFE08A.toInt()
    private const val AY = 0xFFFFF3BF.toInt()
    private const val PENCERE = 0xFFFFD98A.toInt()

    /** Gökyüzü → güneş rengi, ufuk (siluet) rengi. */
    private val RENKLER = mapOf(
        "imsak" to (0xFFF3A56B.toInt() to 0xFF1B1740.toInt()),
        "kusluk" to (0xFFFFE39A.toInt() to 0xFF2A4034.toInt()),
        "ogle" to (0xFFFFF0A8.toInt() to 0xFF0D3B4D.toInt()),
        "ikindi" to (0xFFFFE2A6.toInt() to 0xFF4C1D08.toInt()),
        "aksam" to (0xFFFFB36B.toInt() to 0xFF240B31.toInt()),
        "yatsi" to (0xFFFFF3BF.toInt() to 0xFF070A20.toInt()),
        "yesil" to (0xFFFFF0B8.toInt() to 0xFF08271B.toInt()),
        "seri" to (0xFFFFB03B.toInt() to 0xFF1C070A.toInt()),
    )

    fun ciz(context: Context, kart: KartVerisi, genis: Boolean, rtl: Boolean): Bitmap {
        val boy = if (genis) GENIS_BOY else DAR_BOY
        val olcek = context.resources.displayMetrics.density.coerceAtMost(EN_COK_YOGUNLUK)
        val bmp = Bitmap.createBitmap((EN * olcek).toInt(), (boy * olcek).toInt(), Bitmap.Config.ARGB_8888)
        val tuval = Canvas(bmp)
        tuval.scale(olcek, olcek)
        if (rtl) tuval.scale(-1f, 1f, EN / 2, 0f)
        // Kartın dış köşesiyle aynı yuvarlaklık (iç kenar düz kalsın diye sola taşırılır).
        tuval.clipPath(Path().apply { addRoundRect(-KOSE, -KOSE, EN, boy, KOSE, KOSE, Path.Direction.CW) })
        val resim = resim(kart)?.let { BitmapFactory.decodeResource(context.resources, it) }
        if (resim == null) {
            Cizim(tuval, boy, genis, rtl, kart).hepsi()
        } else {
            // Kapalı satıra resmin alt yarısı girer: yapı ufukta durur, gökyüzü kesilir.
            val en = if (genis) EN else DAR_RESIM_EN
            tuval.drawBitmap(resim, null, RectF(EN - en, boy - en * resim.height / resim.width, EN, boy), Paint(Paint.FILTER_BITMAP_FLAG))
        }
        return bmp
    }

    private fun resim(kart: KartVerisi): Int? = when (kart.sekil) {
        "sahur" -> R.drawable.sahne_sahur
        "iftar" -> R.drawable.sahne_iftar
        "konum" -> R.drawable.sahne_konum
        "cami", "camide" -> R.drawable.sahne_cami
        "teheccud" -> R.drawable.sahne_teheccud
        "tan" -> R.drawable.sahne_tan
        KartVerisi.CAMI_UZAK, "namazda" -> when (kart.gok) {
            "imsak" -> R.drawable.sahne_imsak
            "ogle" -> R.drawable.sahne_ogle
            "ikindi" -> if ((kart.ilerleme ?: .0) < IKINDI_SONU) R.drawable.sahne_ikindi else R.drawable.sahne_ikindi_son
            "aksam" -> R.drawable.sahne_aksam
            "yatsi" -> R.drawable.sahne_yatsi
            else -> null
        }
        else -> null
    }

    private class Cizim(
        private val t: Canvas,
        private val h: Float,
        private val genis: Boolean,
        private val rtl: Boolean,
        private val kart: KartVerisi,
    ) {
        private val firca = Paint(Paint.ANTI_ALIAS_FLAG)
        private val renk = RENKLER.getValue(kart.gok)
        private val merkez = EN - 52f
        private val s = if (genis) 1.35f else 0.7f

        fun hepsi() {
            if (kart.gok == "aksam" || kart.gok == "imsak") ufukKizilligi()
            if (kart.gok == "imsak" || kart.gok == "yatsi") yildizlar()
            when (kart.sekil) {
                "seri" -> alev()
                "bes" -> besVakit()
                "takvim" -> takvim()
                else -> manzara()
            }
        }

        private fun manzara() {
            gokCismi()
            zemin()
            when (kart.sekil) {
                "yol" -> {
                    cami(merkez + 14, h * .84f, s * .85f, true)
                    patika()
                }
                else -> cami(merkez + 6, h * .86f, s * .9f, gece())
            }
        }

        private fun gece() = kart.gok == "imsak" || kart.gok == "yatsi" || kart.gok == "aksam"

        /**
         * Gündüz güneş, gece hilal. Güneş gerçek yönünde alçalır: öğlede yüksekten hafifçe,
         * ikindide ufka doğru; akşam vaktinde güneş batmıştır, hilal çıkar.
         */
        private fun gokCismi() {
            val p = (kart.ilerleme ?: .3).toFloat()
            if (gece()) {
                hilal(merkez - if (genis) 28 else 34, h * .27f, if (genis) 14f else 7.5f)
                return
            }
            if (kart.gok == "yesil") return
            val (bas, son) = when (kart.gok) {
                "ikindi" -> .28f to .84f
                "kusluk" -> .52f to .24f
                else -> .17f to .34f
            }
            val y = h * (bas + (son - bas) * p)
            // Açık kartta yazı alanı (kart_genis: sağdan 100dp) hâlenin solunda biter.
            val x = merkez - if (genis) 22 else 32
            val r = if (genis) 15f else 8f
            daire(x, y, r * 1.6f, renk.first, .25f)
            daire(x, y, r, renk.first)
        }

        private fun ufukKizilligi() {
            firca.shader = LinearGradient(0f, h * .35f, 0f, h * .9f, 0x00FFB36B, 0x8CFFB36B.toInt(), Shader.TileMode.CLAMP)
            firca.alpha = 255
            // Yatayda da yumuşasın diye sola doğru küçülen bir elips.
            t.drawOval(EN * .12f, h * .4f, EN * 1.5f, h * 1.6f, firca)
            firca.shader = null
        }

        private fun zemin() = yol("M0 ${h}C${EN * .3f} $h ${EN * .42f} ${h * .87f} ${EN * .62f} ${h * .85f}S${EN * .9f} ${h * .84f} $EN ${h * .78f}V${h}Z", renk.second)

        private fun yildizlar() {
            YILDIZ.forEachIndexed { i, (x, y) -> daire(EN * x, h * y, if (i % 3 == 0) 1.4f else .9f, Color.WHITE, .85f) }
        }

        private fun hilal(x: Float, y: Float, r: Float) {
            yol(
                "M${x + r * .3f} ${y - r}A$r $r 0 1 0 ${x + r} ${y + r * .35f}A${r * .8f} ${r * .8f} 0 0 1 ${x + r * .3f} ${y - r}Z",
                AY,
            )
        }

        private fun cami(x: Float, y: Float, olcek: Float, isikli: Boolean) = yerinde(x, y, olcek) {
            yol("M-22 0V-14H-17C-17 -28 -6 -33 0 -39C6 -33 17 -28 17 -14H22V0Z", renk.second)
            yol("M-1 -46h2v8h-2z", renk.second)
            for (a in floatArrayOf(-31f, 28f)) {
                yol("M$a 0V-45l1.5 -9l1.5 9V0Z", renk.second)
                yol("M${a - 1.5f} -34h6v2.5h-6z", renk.second)
            }
            if (isikli) for (a in floatArrayOf(-13f, -3f, 7f)) yol("M$a 0v-8a3 3 0 0 1 6 0v8z", PENCERE)
        }

        private fun patika() {
            cizgi(SARI, if (genis) 3.2f else 2f)
            firca.pathEffect = android.graphics.DashPathEffect(floatArrayOf(.5f, if (genis) 7f else 5f), 0f)
            t.drawPath(PathParser.createPathFromPathData("M${EN * .42f} ${h * .97f}Q${EN * .56f} ${h * .8f} ${merkez + 10} ${h * .9f}"), firca)
            firca.pathEffect = null
        }

        private fun alev() {
            daire(merkez, h * .55f, h * .42f, 0xFFFF8A2B.toInt(), .25f)
            yerinde(merkez, h * .9f, h / 62f * if (genis) .68f else .85f) {
                yol("M0 -50C5 -37 20 -30 20 -12A20 20 0 0 1 -20 -12C-20 -22 -14 -28 -10 -34C-9 -27 -6 -23 -2 -21C-4 -32 -3 -42 0 -50Z", 0xFFFF9A2E.toInt())
                yol("M0 -26C3 -18 10 -14 10 -6A10 10 0 0 1 -10 -6C-10 -12 -6 -16 -4 -20C-3 -15 -1 -13 1 -13C0 -17 -1 -22 0 -26Z", 0xFFFFE45C.toInt())
            }
        }

        /** Beş daire (açık kartta en altta, yazının altındaki şeritte): kılınan dolu ve işaretli, kalan boş halka. */
        private fun besVakit() {
            val r = if (genis) 11f else 6.5f
            val ara = if (genis) 28f else 16.5f
            for (i in 0 until 5) {
                val x = EN - (if (genis) 28f else 15f) - (4 - i) * ara
                val y = if (genis) h - 25f else h * .5f
                if (i < kart.sayi) {
                    daire(x, y, r, SARI)
                    tik(x, y, r, 0xFF3B2A00.toInt())
                } else {
                    cizgi(SARI, 1.8f)
                    t.drawCircle(x, y, r - 1, firca)
                }
            }
        }

        private fun takvim() {
            val en = if (genis) 150f else 88f
            val boy = if (genis) 16f else 11f
            val x = EN - en - 16
            val y = if (genis) h - 33f else h * .4f
            dolu(0x47FFFFFF)
            t.drawRoundRect(x, y, x + en, y + boy, boy / 2, boy / 2, firca)
            dolu(SARI)
            t.drawRoundRect(x + en * .42f, y - 4, x + en * .87f, y + boy + 4, 5f, 5f, firca)
            val r = boy * .62f
            daire(x + en * .2f, y + boy / 2, r, 0xFF5FE0A0.toInt())
            tik(x + en * .2f, y + boy / 2, r, 0xFF003A1E.toInt())
        }

        /** Onay işareti sağdan sola kartta TERS çizilmez (sahne aynalanır, işaret aynalanmaz). */
        private fun tik(x: Float, y: Float, r: Float, renk: Int) {
            t.save()
            if (rtl) t.scale(-1f, 1f, x, 0f)
            cizgi(renk, r * .24f)
            t.drawPath(PathParser.createPathFromPathData("M${x - r * .45f} ${y}l${r * .32f} ${r * .36f}l${r * .6f} ${-r * .72f}"), firca)
            t.restore()
        }

        private inline fun yerinde(x: Float, y: Float, olcek: Float, ciz: () -> Unit) {
            t.save()
            t.translate(x, y)
            t.scale(olcek, olcek)
            ciz()
            t.restore()
        }

        private fun dolu(renk: Int, saydam: Float = 1f) {
            firca.style = Paint.Style.FILL
            firca.color = renk
            if (saydam < 1f) firca.alpha = (saydam * 255).toInt()
        }

        private fun cizgi(renk: Int, kalinlik: Float) {
            firca.style = Paint.Style.STROKE
            firca.strokeCap = Paint.Cap.ROUND
            firca.strokeJoin = Paint.Join.ROUND
            firca.strokeWidth = kalinlik
            firca.color = renk
        }

        private fun yol(veri: String, renk: Int) {
            dolu(renk)
            t.drawPath(PathParser.createPathFromPathData(veri), firca)
        }

        private fun daire(x: Float, y: Float, r: Float, renk: Int, saydam: Float = 1f) {
            dolu(renk, saydam)
            t.drawCircle(x, y, r, firca)
        }
    }

    private val YILDIZ = listOf(.3f to .2f, .42f to .46f, .6f to .12f, .72f to .3f, .94f to .2f, .9f to .46f, .82f to .1f)
}
