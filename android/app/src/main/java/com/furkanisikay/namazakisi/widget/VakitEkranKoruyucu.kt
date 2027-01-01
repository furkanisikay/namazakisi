package com.furkanisikay.namazakisi.widget

import android.content.Context
import android.graphics.Canvas
import android.graphics.DashPathEffect
import android.graphics.LinearGradient
import android.graphics.Paint
import android.graphics.Path
import android.graphics.Shader
import android.graphics.Typeface
import android.icu.text.MeasureFormat
import android.icu.util.Measure
import android.icu.util.MeasureUnit
import android.icu.util.ULocale
import android.service.dreams.DreamService
import android.text.format.DateFormat
import android.view.View
import com.furkanisikay.namazakisi.R
import com.furkanisikay.namazakisi.arayuzDili
import com.furkanisikay.namazakisi.cekirdek.DunyaCizimi
import com.furkanisikay.namazakisi.cekirdek.VakitAni
import com.furkanisikay.namazakisi.cekirdek.VakitKodlari
import com.furkanisikay.namazakisi.cekirdek.saatMetni
import com.furkanisikay.namazakisi.dildeBaglam
import com.furkanisikay.namazakisi.rakamSifiri
import com.furkanisikay.namazakisi.rakamla
import java.text.SimpleDateFormat
import java.util.Date
import kotlin.math.abs
import kotlin.math.max
import kotlin.math.min
import kotlin.math.sin

/**
 * Ekran koruyucu: şarjda boşta duran telefon ve tablette saat, sıradaki vakte kalan ve güneşin
 * günün vakitleri üstündeki yolu. Veri widget'larınkidir ([WidgetVeriDeposu]); kullanıcı sistem
 * ayarlarından seçer. Dakikada bir çizilir, yazı her dakika birkaç piksel kayar (ekran izi kalmasın).
 */
class VakitEkranKoruyucu : DreamService() {
    override fun onAttachedToWindow() {
        super.onAttachedToWindow()
        isInteractive = false
        isFullscreen = true
        setContentView(VakitGokyuzuGorunumu(this) { isScreenBright = it })
    }
}

/** @param parlaklik Gece ekran kısılır, gündüz açılır. */
private class VakitGokyuzuGorunumu(context: Context, private val parlaklik: (Boolean) -> Unit) : View(context) {
    private val boya = Paint(Paint.ANTI_ALIAS_FLAG)
    private val dil = context.arayuzDili()
    private val sifir = context.rakamSifiri()
    private val metin = context.dildeBaglam()
    private val yerel = metin.resources.configuration.locales[0]
    private val dunya = WidgetVeriDeposu.dunya(context)
    private val dakika = Runnable { yenile() }

    override fun onAttachedToWindow() {
        super.onAttachedToWindow()
        yenile()
    }

    override fun onDetachedFromWindow() {
        removeCallbacks(dakika)
        super.onDetachedFromWindow()
    }

    private fun yenile() {
        val simdi = System.currentTimeMillis()
        parlaklik(yukseklik(simdi) > -6)
        invalidate()
        postDelayed(dakika, DK - simdi % DK + 50)
    }

    private fun yukseklik(ms: Long) = dunya?.let { DunyaCizimi.gunesYuksekligi(ms, it.enlem, it.boylam) } ?: -18.0

    override fun onDraw(t: Canvas) {
        val dik = height > width
        // Ölçüler 1280×800 (dikte 800×1280) tasarım birimidir; kalan alan uzun kenara eklenir.
        val olcek = if (dik) min(width / 800f, height / 1280f) else min(width / 1280f, height / 800f)
        val w = width / olcek
        val h = height / olcek
        t.scale(olcek, olcek)
        val simdi = System.currentTimeMillis()
        val derece = yukseklik(simdi)
        val (ust, alt, yer) = gok(derece)
        val ufuk = if (dik) h * .66f else h * .63f
        boya.shader = LinearGradient(0f, 0f, 0f, ufuk + 22, ust, alt, Shader.TileMode.CLAMP)
        t.drawRect(0f, 0f, w, ufuk + 22, boya)
        boya.shader = null
        if (derece < -6) yildizlar(t, w, ufuk, min(.5, (-derece - 6) / 24))

        val vakitler = WidgetVeriDeposu.vakitler(context).sortedBy { it.ms }
        val simdiki = vakitler.lastOrNull { it.ms <= simdi }
        val sonraki = vakitler.firstOrNull { it.ms > simdi }
        val gun = vakitler.filter { it.tarih == (simdiki ?: sonraki)?.tarih }
        val ogle = gun.firstOrNull { it.kod == VakitKodlari.OGLE }
        val gece = derece <= -17
        val parlak = if (gece) 0xFFB9C0B8.toInt() else 0xFFFFFFFF.toInt()
        val sonuk = if (gece) 0xFF858D86.toInt() else 0xD9FFFFFF.toInt()

        // Güneşin yolu öğleye göre ortalanır; uzun yaz günü ve yüksek güneş ekrana sığacak kadar daralır.
        val yarimGun = max(530.0, gun.maxOfOrNull { abs(it.ms - (ogle?.ms ?: it.ms)) / DK.toDouble() }?.times(1.06) ?: 0.0)
        val dereceBoyu = ogle?.let { min(if (dik) 8.0 else 7.4, (ufuk - if (dik) 440 else 250) / max(1.0, yukseklik(it.ms))) } ?: 0.0
        fun x(ms: Long) = (w / 2 + (ms - (ogle?.ms ?: ms)) / DK.toDouble() / yarimGun * w * .47).toFloat()
        fun y(e: Double) = (ufuk - e * dereceBoyu).toFloat()

        if (ogle != null && derece > -2) {
            daire(t, x(simdi), y(derece), 74f, 0x38FFE7A8)
            daire(t, x(simdi), y(derece), 36f, 0xFFFFE08A.toInt())
        }
        boya.color = yer
        t.drawPath(Path().apply {
            moveTo(0f, ufuk)
            quadTo(w * .2f, ufuk - 16, w * .42f, ufuk)
            quadTo(w * .64f, ufuk + 16, w, ufuk - 4)
            lineTo(w, h); lineTo(0f, h); close()
        }, boya)

        val kay = (simdi / DK).toInt()
        t.translate((kay % 5 - 2) * 2f, (kay / 5 % 5 - 2) * 2f)
        if (ogle != null && dunya != null) {
            yol(t, ogle.ms, parlak, ::x, ::y)
            serit(t, gun, simdiki, w, h - if (dik) 150 else 118, gece, parlak, sonuk, ::x) { y(yukseklik(it)) }
        } else if (gun.isNotEmpty()) {
            serit(t, gun, simdiki, w, h - if (dik) 150 else 118, gece, parlak, sonuk, null) { 0f }
        }

        val tarih = SimpleDateFormat(DateFormat.getBestDateTimePattern(yerel, "d MMMM EEEE"), yerel).format(Date(simdi))
        yaz(t, tarih, 56f, 76f, 28f, sonuk, ORTA)
        yaz(t, saatMetni(simdi), 48f, 222f, 164f, parlak, INCE)
        if (sonraki == null) return yaz(t, metin.getString(R.string.widget_uygulamayi_acin), 56f, 300f, 30f, sonuk, ORTA)
        val etiket = dunya?.metin?.get(sonraki.kod)?.kalan ?: VakitKodlari.gorunenAd(sonraki.kod, dil)
        val kalan = sure(((sonraki.ms - simdi + DK - 1) / DK).toInt())
        if (dik) {
            yaz(t, etiket, 56f, 300f, 30f, sonuk, ORTA)
            yaz(t, kalan, 56f, 380f, 72f, parlak, KALIN, en = w - 112)
        } else {
            yaz(t, etiket, w - 56, 76f, 28f, sonuk, ORTA, Paint.Align.RIGHT, w / 2 - 80)
            yaz(t, kalan, w - 56, 168f, 80f, parlak, KALIN, Paint.Align.RIGHT, w / 2 - 110)
        }
    }

    /** "1 sa 23 dk", arayüz dilinin kendi kısaltmasıyla. */
    private fun sure(dk: Int): String {
        val parcalar = listOfNotNull(
            Measure(dk / 60, MeasureUnit.HOUR).takeIf { dk >= 60 },
            Measure(dk % 60, MeasureUnit.MINUTE).takeIf { dk < 60 || dk % 60 > 0 },
        )
        return MeasureFormat.getInstance(ULocale.forLocale(yerel), MeasureFormat.FormatWidth.SHORT).formatMeasures(*parcalar.toTypedArray())
    }

    private fun yildizlar(t: Canvas, w: Float, ufuk: Float, saydamlik: Double) {
        fun rasgele(i: Int, n: Double) = (sin(i * n + 3) * 43758.5).let { (it - kotlin.math.floor(it)).toFloat() }
        for (i in 0 until 46) {
            daire(t, rasgele(i, 12.9) * w, rasgele(i, 78.2) * (ufuk - 40), 1 + i % 3 * .5f, ((saydamlik * 255).toInt() shl 24) or 0xFFFFFF)
        }
    }

    private fun yol(t: Canvas, ogleMs: Long, renk: Int, x: (Long) -> Float, y: (Double) -> Float) {
        val yol = Path()
        for (dk in -720..720 step 6) {
            val ms = ogleMs + dk * DK
            val e = yukseklik(ms)
            if (e <= -20) continue
            if (yol.isEmpty) yol.moveTo(x(ms), y(e)) else yol.lineTo(x(ms), y(e))
        }
        cizgi(t, yol, renk, .5f, 3f, DashPathEffect(floatArrayOf(2f, 10f), 0f))
    }

    private fun serit(
        t: Canvas, gun: List<VakitAni>, simdiki: VakitAni?, w: Float, ust: Float, gece: Boolean, parlak: Int, sonuk: Int,
        x: ((Long) -> Float)?, y: (Long) -> Float,
    ) {
        val adim = (w - 40) / gun.size
        val en = min(132f, adim - 8)
        gun.forEachIndexed { i, v ->
            val secili = v == simdiki
            val orta = (i + .5f) * adim + 20
            if (x != null) {
                val (px, py) = x(v.ms) to y(v.ms)
                cizgi(t, Path().apply { moveTo(px, py); lineTo(px, max(py, ust - 70)); lineTo(orta, ust - 12) }, parlak, .3f, 2f)
                daire(t, px, py, 8f, if (secili) 0xFF66BB6A.toInt() else parlak)
            }
            if (secili) {
                boya.color = if (gece) 0xFF1B4A1F.toInt() else 0xFF2E7D32.toInt()
                t.drawRoundRect(orta - en / 2, ust - 6, orta + en / 2, ust + 82, 20f, 20f, boya)
            }
            val beyaz = 0xFFFFFFFF.toInt()
            yaz(t, VakitKodlari.gorunenAd(v.kod, dil), orta, ust + 28, 25f, if (secili) beyaz else sonuk, ORTA, Paint.Align.CENTER, en - 12)
            yaz(t, saatMetni(v.ms), orta, ust + 66, 34f, if (secili) beyaz else parlak, KALIN, Paint.Align.CENTER, en - 12)
        }
    }

    private fun daire(t: Canvas, x: Float, y: Float, r: Float, renk: Int) {
        boya.color = renk
        t.drawCircle(x, y, r, boya)
    }

    private fun cizgi(t: Canvas, yol: Path, renk: Int, saydamlik: Float, kalinlik: Float, kesik: DashPathEffect? = null) {
        boya.style = Paint.Style.STROKE
        boya.strokeCap = Paint.Cap.ROUND
        boya.strokeWidth = kalinlik
        boya.pathEffect = kesik
        boya.color = (renk and 0xFFFFFF) or ((saydamlik * 255).toInt() shl 24)
        t.drawPath(yol, boya)
        boya.pathEffect = null
        boya.style = Paint.Style.FILL
    }

    /** @param en Yazı buna sığmazsa küçülür (uzun dilde taşmasın). */
    private fun yaz(
        t: Canvas, yazi: String, x: Float, y: Float, boy: Float, renk: Int, bicim: Typeface,
        hiza: Paint.Align = Paint.Align.LEFT, en: Float = Float.MAX_VALUE,
    ) {
        val s = yazi.rakamla(sifir)
        boya.typeface = bicim
        boya.textSize = boy
        boya.fontFeatureSettings = "tnum"
        boya.textAlign = hiza
        boya.color = renk
        val olculen = boya.measureText(s)
        if (olculen > en) boya.textSize = boy * en / olculen
        t.drawText(s, x, y, boya)
    }

    private companion object {
        const val DK = 60_000L
        val INCE: Typeface = Typeface.create("sans-serif-light", Typeface.NORMAL)
        val ORTA: Typeface = Typeface.create("sans-serif-medium", Typeface.NORMAL)
        val KALIN: Typeface = Typeface.create("sans-serif", Typeface.BOLD)

        /** Güneşin yüksekliği → göğün üstü, göğün altı, yer. */
        val GOK = listOf(
            -18.0 to intArrayOf(0xFF05070D.toInt(), 0xFF0A0F1A.toInt(), 0xFF070B09.toInt()),
            -9.0 to intArrayOf(0xFF14234A.toInt(), 0xFF5A4A78.toInt(), 0xFF0C1610.toInt()),
            0.0 to intArrayOf(0xFF26477F.toInt(), 0xFFE08A55.toInt(), 0xFF12241A.toInt()),
            9.0 to intArrayOf(0xFF1D5A94.toInt(), 0xFF7FB0D2.toInt(), 0xFF1A3A25.toInt()),
            26.0 to intArrayOf(0xFF17609F.toInt(), 0xFF8CC0E0.toInt(), 0xFF1F4A2C.toInt()),
        )

        fun gok(derece: Double): List<Int> {
            val i = GOK.indexOfFirst { derece <= it.first }
            if (i == 0) return GOK.first().second.toList()
            if (i < 0) return GOK.last().second.toList()
            val (a, ra) = GOK[i - 1]
            val (b, rb) = GOK[i]
            val k = (derece - a) / (b - a)
            return ra.indices.map { n ->
                listOf(16, 8, 0).fold(0xFF) { renk, kaydir ->
                    val (p, q) = (ra[n] shr kaydir and 0xFF) to (rb[n] shr kaydir and 0xFF)
                    (renk shl 8) or (p + (q - p) * k + .5).toInt()
                }
            }
        }
    }
}
