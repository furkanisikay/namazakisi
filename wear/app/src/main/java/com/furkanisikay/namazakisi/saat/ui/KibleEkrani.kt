package com.furkanisikay.namazakisi.saat.ui

import android.icu.text.MeasureFormat
import android.icu.text.NumberFormat
import android.icu.util.Measure
import android.icu.util.MeasureUnit
import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.AnimationSpec
import androidx.compose.animation.core.LinearEasing
import androidx.compose.animation.core.Spring
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.snap
import androidx.compose.animation.core.spring
import androidx.compose.animation.core.tween
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxScope
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.PathMeasure
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.StrokeJoin
import androidx.compose.ui.graphics.drawscope.DrawScope
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.drawscope.rotate
import androidx.compose.ui.graphics.drawscope.scale
import androidx.compose.ui.graphics.drawscope.withTransform
import androidx.compose.ui.graphics.painter.Painter
import androidx.compose.ui.graphics.vector.PathParser
import androidx.compose.ui.platform.LocalConfiguration
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.util.lerp
import androidx.wear.compose.material3.Icon
import com.furkanisikay.namazakisi.saat.R
import com.furkanisikay.namazakisi.saat.cekirdek.KibleKarari
import kotlin.math.abs
import kotlin.math.cos
import kotlin.math.roundToInt
import kotlin.math.sin
import kotlinx.coroutines.delay

/** Kıble ekranının durumları — her biri tek bir net mesaj ya da pusula. */
sealed interface KibleGorunumu {
    data object Bekleniyor : KibleGorunumu
    /** Telefondan hiç veri gelmedi. */
    data object YukYok : KibleGorunumu
    /** Telefon konum göndermedi (konum kapalı ya da eski telefon sürümü). */
    data object KonumYok : KibleGorunumu
    /** Saatte pusula sensörü yok: açı yine yazılır (kuzeye göre derece yalan değildir). */
    data class SensorYok(val kibleAcisi: Double, val konumAdi: String) : KibleGorunumu
    data class Olculuyor(val kibleAcisi: Double, val konumAdi: String) : KibleGorunumu
    data class Pusula(
        val kibleAcisi: Double,
        val konumAdi: String,
        /** Kıblenin saate göre açısı (çizim için sarılmamış). */
        val hedefCizim: Double,
        val hizali: Boolean,
        /** TalkBack — 10°'lik adımlarla değişir. */
        val erisim: String,
        /** Büyük satır: "Sağa 35°" (5°'lik adım, `KibleKarari.donusMetni`). */
        val donus: String,
        val egimIpucu: Boolean,
        val kalibrasyon: Boolean,
        val uzaklikKm: Int,
    ) : KibleGorunumu
}

/*
 * Ekran metinleri SÖZLEŞMEDİR: kare hattı (`scripts/saat-kare-hatti.sh`, `08-kible`)
 * içerik açıklamasından "sensörü bulunmuyor" ile sensörsüz emülatörü ayırt eder
 * (`R.string.kible_sensor_yok`, Türkçe metin değişmedi; hat Türkçe cihaz dilinde koşmalı).
 */

/**
 * Kıble: ortadaki seccade altın bir okun gövdesidir ve Kâbe'yi gösterir. Tepedeki mihrap baktığınız
 * yöndür; aradaki sarı yol ne kadar ve hangi yöne döneceğinizi gösterir. Kâbe mihraba gelince
 * ekran bir kez yeşile döner, seccade büyür, saat bir kez titrer.
 *
 * Hareket yalnız bilekle ve olayla olur; bilek dururken hiçbir şey kıpırdamaz. Pusula güvenilmezken
 * ok yerine geniş alan çizilir ve yeşil yanmaz (kesin olmayan yön kesin gösterilmez).
 */
@Composable
fun KibleEkrani(
    g: KibleGorunumu,
    /** Titreşimle yönlendirme (saat W3, fikir 6) açık mı? */
    yonlendirme: Boolean = false,
    onYonlendirme: (() -> Unit)? = null,
    /** "Telefonda açın" (saat W3, fikir 4) — ayrıntılı kıble/harita telefonda. */
    onTelefondaAc: (() -> Unit)? = null,
) {
    SaatTemasi {
        Box(Modifier.fillMaxSize().background(ZEMIN)) {
            when (g) {
                KibleGorunumu.Bekleniyor, is KibleGorunumu.Olculuyor -> {
                    val metin = stringResource(R.string.kible_olculuyor)
                    KibleSahnesi { b, seccade, _ ->
                        yuva(b)
                        drawArc(ALTIN, -90f, 80f, false, Offset(-YARICAP * b, -YARICAP * b), Size(2 * YARICAP * b, 2 * YARICAP * b), style = Stroke(7 * b, cap = StrokeCap.Round))
                        seccadeCiz(seccade, b, 0.2f, 5f, 0.9f)
                    }
                    KibleYazisi(0.72f, metin) { SigdirilanMetin(metin, sinirliBoyut(0.09f), Color.White, agirlik = FontWeight.SemiBold) }
                }
                KibleGorunumu.YukYok -> Engel(stringResource(R.string.kible_yuk_yok), konum = false, onTelefondaAc = onTelefondaAc)
                KibleGorunumu.KonumYok -> Engel(stringResource(R.string.kible_komplikasyon_konum_yok), konum = true, onTelefondaAc = onTelefondaAc)
                is KibleGorunumu.SensorYok -> Engel(
                    stringResource(R.string.kible_sensor_yok), konum = false, onTelefondaAc = onTelefondaAc,
                    alt = stringResource(R.string.kible_kuzeyden, derece(g.kibleAcisi)),
                )
                is KibleGorunumu.Pusula -> PusulaIcerigi(g, yonlendirme, onYonlendirme, onTelefondaAc)
            }
        }
    }
}

@Composable
private fun BoxScope.PusulaIcerigi(g: KibleGorunumu.Pusula, yonlendirme: Boolean, onYonlendirme: (() -> Unit)?, onTelefondaAc: (() -> Unit)?) {
    val azalt = hareketAzaltilmis()
    // Sensör ≈ 15 Hz gelir; her örnekte açı sıçramasın diye çizim açısı kısa, aşmasız bir yayla
    // hedefe süzülür. Değer sarılmamış (`enKisaYol`) olduğu için 359 → 1 geçişinde dolaşmaz.
    val yay: AnimationSpec<Float> = if (azalt) snap() else spring(dampingRatio = Spring.DampingRatioNoBouncy, stiffness = Spring.StiffnessMediumLow)
    // `State` olarak kalır: değer yalnız çizimde okunur → her karede metinler değil çizim yenilenir.
    val hedef = animateFloatAsState(g.hedefCizim.toFloat(), yay, label = "kibleHedef")
    val hiza = animateFloatAsState(if (g.hizali) 1f else 0f, if (azalt) snap() else tween(300, easing = SAHNE_YAVASLAMA), label = "kibleHiza")
    val sekiz = remember { PathParser().parsePathString("M0 0C-7 -13 -26 -13 -26 0C-26 13 -7 13 0 0C7 -13 26 -13 26 0C26 13 7 13 0 0Z").toPath() }
    val tur = remember { Animatable(0f) }
    var uzadi by remember { mutableStateOf(false) }
    LaunchedEffect(g.kalibrasyon) {
        uzadi = false
        tur.snapTo(0f)
        if (g.kalibrasyon) {
            // Bilek hareketini üç kez gösterir, sonra durur; düzelmediyse telefonu önerir.
            if (azalt) delay(KALIBRASYON_MS) else tur.animateTo(3f, tween(KALIBRASYON_MS.toInt(), easing = LinearEasing))
            uzadi = true
        }
    }

    KibleSahnesi(hiza = { hiza.value }) { b, seccade, kabe ->
        val isaretli = isaretli(hedef.value)
        if (g.kalibrasyon) {
            yuva(b)
            genisAlan(b, isaretli)
            kabeCiz(kabe, b, isaretli, 0f)
            sekizCiz(b, sekiz, tur.value % 1f)
        } else {
            val h = hiza.value
            if (h < 1f) {
                yuva(b, 1f - h)
                yolCiz(b, isaretli, 1f - h)
            }
            rotate(isaretli * (1f - h), Offset.Zero) {
                if (h < 1f) okCiz(b, 1f - h)
                seccadeCiz(seccade, b, lerp(0.25f, 0.42f, h), lerp(10.5f, 15f, h), 1f)
            }
            kabeCiz(kabe, b, isaretli * (1f - h), h)
        }
    }

    val aciklama = stringResource(R.string.kible_erisim, g.erisim, derece(g.kibleAcisi), g.konumAdi)
    when {
        g.kalibrasyon -> {
            val metin = stringResource(R.string.kible_kalibrasyon)
            if (uzadi && onTelefondaAc != null) {
                TelefondaAcin(onTelefondaAc, metin)
            } else {
                KibleYazisi(0.72f, metin) {
                    SigdirilanMetin(metin, sinirliBoyut(0.08f), Color.White, agirlik = FontWeight.SemiBold, enCokSatir = 2, enAz = sabitBoyut(0.05f))
                }
            }
        }
        g.hizali -> KibleYazisi(0.71f, aciklama, genislik = 0.64f) {
            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(yuzde(1f))) {
                Icon(painterResource(R.drawable.ic_tamam), null, Modifier.size(yuzde(9f)), tint = Color.White)
                SigdirilanMetin(stringResource(R.string.kible_hizali), sinirliBoyut(0.09f), Color.White, agirlik = FontWeight.SemiBold)
            }
            SigdirilanMetin(kmMetni(g.uzaklikKm), sinirliBoyut(0.07f), Color.White, agirlik = FontWeight.Medium)
        }
        else -> {
            val metin = if (g.egimIpucu) stringResource(R.string.kible_egim) else g.donus
            KibleYazisi(0.765f, if (g.egimIpucu) "$metin. $aciklama" else aciklama, genislik = 0.62f) {
                SigdirilanMetin(
                    metin, sinirliBoyut(if (g.egimIpucu) 0.07f else 0.115f), Color.White, agirlik = FontWeight.SemiBold, stil = RAKAM,
                    enAz = sabitBoyut(0.045f), enCokSatir = if (g.egimIpucu) 2 else 1,
                )
            }
            if (onYonlendirme != null && !g.egimIpucu) TitresimDugmesi(yonlendirme, onYonlendirme)
        }
    }
}

/** Yazı tek düğümdür; açıklama yalnız 10°'lik adımda değişir (`liveRegion` yok). */
@Composable
private fun BoxScope.KibleYazisi(ust: Float, aciklama: String, genislik: Float = 0.74f, icerik: @Composable () -> Unit) {
    Column(
        horizontalAlignment = Alignment.CenterHorizontally,
        modifier = Modifier
            .align(Alignment.TopCenter)
            .padding(top = LocalConfiguration.current.screenHeightDp.dp * ust)
            .fillMaxWidth(genislik)
            .clearAndSetSemantics { contentDescription = aciklama },
    ) { icerik() }
}

/** Yön gösterilemiyor: nedeni resim ve tek cümleyle, çözümü düğmeyle. */
@Composable
private fun BoxScope.Engel(metin: String, konum: Boolean, onTelefondaAc: (() -> Unit)?, alt: String? = null) {
    val igne = remember { PathParser().parsePathString("M0 26C-16 6 -20 -2 -20 -10A20 20 0 0 1 20 -10C20 -2 16 6 0 26Z").toPath() }
    KibleSahnesi(y0 = 44f) { b, seccade, _ ->
        if (konum) {
            scale(b, b, Offset.Zero) {
                drawPath(igne, ALTIN)
                drawCircle(ZEMIN, 7.5f, Offset(0f, -10f))
            }
        } else {
            rotate(-16f, Offset.Zero) { seccadeCiz(seccade, b, 0.3f, 0f, 1f) }
        }
    }
    KibleYazisi(0.375f, listOfNotNull(metin, alt).joinToString(". "), genislik = 0.78f) {
        SigdirilanMetin(metin, sinirliBoyut(0.075f), Color.White, agirlik = FontWeight.SemiBold, enCokSatir = 4, enAz = sabitBoyut(0.05f), tekSatirTabani = sabitBoyut(0.065f))
        if (alt != null) SigdirilanMetin(alt, sinirliBoyut(0.06f), Color(0xFFCFD5DE), Modifier.padding(top = yuzde(1.5f)))
    }
    if (onTelefondaAc != null) TelefondaAcin(onTelefondaAc, stringResource(R.string.kible_telefonda_ac))
}

@Composable
private fun BoxScope.TelefondaAcin(onClick: () -> Unit, aciklama: String) {
    AltSira { SahneDugmesi(onClick, aciklama, etiket = stringResource(R.string.telefonda_acin), tur = DugmeTuru.ANA) }
}

/**
 * Titreşimle yönlendirme: yönün altında küçük simge, dokunma alanı 48 dp. Açık/kapalı simgeden
 * (dalgalı / çizili) ve ekran okuyucu açıklamasından okunur.
 */
@Composable
private fun BoxScope.TitresimDugmesi(acik: Boolean, onDokun: () -> Unit) {
    val aciklama = stringResource(if (acik) R.string.kible_titresim_acik else R.string.kible_titresim_kapali)
    Box(
        contentAlignment = Alignment.BottomCenter,
        modifier = Modifier
            .align(Alignment.BottomCenter)
            .size(48.dp)
            .clickable(null, null, role = Role.Button, onClick = onDokun)
            .semantics { contentDescription = aciklama },
    ) {
        Icon(
            painterResource(if (acik) R.drawable.ic_titresim else R.drawable.ic_titresim_kapali),
            contentDescription = null,
            modifier = Modifier.padding(bottom = yuzde(3.5f)).size(yuzde(7.5f)),
            tint = if (acik) ALTIN else Color(0xFF9AA3B2),
        )
    }
}

// --- Çizim. Birim: ekranın 200'de biri; başlangıç noktası seccadenin ortası. ---

private val ZEMIN = Color(0xFF060A14)
private val ALTIN = Color(0xFFFFD257)
private const val Y0 = 82f
private const val YARICAP = 60f
private const val KR = 17f
private const val KALIBRASYON_MS = 6_000L

@Composable
private fun KibleSahnesi(
    y0: Float = Y0,
    hiza: () -> Float = { 0f },
    ciz: DrawScope.(birim: Float, seccade: Painter, kabe: Painter) -> Unit,
) {
    val seccade = painterResource(R.drawable.sahne_seccade)
    val kabe = painterResource(R.drawable.sahne_kabe)
    val yuvarlak = LocalConfiguration.current.isScreenRound
    Canvas(Modifier.fillMaxSize()) {
        val b = size.minDimension / 200f
        val h = hiza()
        if (h > 0f) {
            drawRect(Brush.radialGradient(listOf(Color(0xFF2F9A5B), Color(0xFF0B4A28)), center, size.maxDimension * 0.6f), alpha = h)
            val halka = Stroke(8 * b)
            if (yuvarlak) drawCircle(Color(0xFFB9F7CB), 96 * b, alpha = h, style = halka)
            else drawRect(Color(0xFFB9F7CB), Offset(4 * b, 4 * b), Size(size.width - 8 * b, size.height - 8 * b), alpha = h, style = halka)
        }
        withTransform({ translate(size.width / 2, y0 * b) }) { ciz(b, seccade, kabe) }
    }
}

/** Halka izi ve tepedeki mihrap: baktığınız yer, Kâbe'nin oturacağı yuva. */
private fun DrawScope.yuva(b: Float, alfa: Float = 1f) {
    drawCircle(Color.White, YARICAP * b, Offset.Zero, alpha = 0.14f * alfa, style = Stroke(3 * b))
    scale(b, b, Offset.Zero) {
        drawCircle(ZEMIN, 18f, Offset(0f, 1f - YARICAP), alpha = alfa)
        drawPath(MIHRAP_DIS, Color.White, alpha = alfa)
        drawPath(MIHRAP_IC, ZEMIN, alpha = alfa)
        drawPath(MIHRAP_CIZGI, Color.White, alpha = alfa, style = Stroke(1.4f))
        drawPath(MIHRAP_UC, Color.White, alpha = alfa)
    }
}

/** Mihraptan Kâbe'ye en kısa yol: kalın sarı yay, üstünde dönüş yönünü gösteren ok başları. */
private fun DrawScope.yolCiz(b: Float, isaretli: Float, alfa: Float) {
    val son = abs(isaretli) - 19f
    val yon = if (isaretli >= 0) 1f else -1f
    if (son <= 18f) return
    drawArc(
        ALTIN, -90f + yon * 15f, yon * (son - 15f), false, Offset(-YARICAP * b, -YARICAP * b), Size(2 * YARICAP * b, 2 * YARICAP * b),
        alpha = alfa, style = Stroke(9.5f * b, cap = StrokeCap.Round),
    )
    var q = 20f
    while (q < son - 1f) {
        rotate(yon * q, Offset.Zero) {
            val uc = Offset(yon * 1.5f * b, -YARICAP * b)
            for (d in listOf(-3f, 3f)) {
                drawLine(Color(0xFF3A2600), Offset(-yon * 2f * b, (d - YARICAP) * b), uc, 2.2f * b, StrokeCap.Round, alpha = alfa)
            }
        }
        q += 12f
    }
}

private fun DrawScope.okCiz(b: Float, alfa: Float) = scale(b, b, Offset.Zero) {
    drawPath(OK, ALTIN, alpha = alfa)
    drawPath(OK, ALTIN, alpha = alfa, style = Stroke(3f, join = StrokeJoin.Round))
}

private fun DrawScope.seccadeCiz(p: Painter, b: Float, olcek: Float, y: Float, alfa: Float) {
    val s = Size(116f * olcek * b, 176f * olcek * b)
    resimCiz(p, Offset(-s.width / 2, y * b - s.height / 2), s, alfa)
}

private fun DrawScope.kabeCiz(p: Painter, b: Float, aci: Float, hale: Float) {
    val z = Math.toRadians(aci.toDouble())
    val m = Offset((YARICAP * sin(z)).toFloat() * b, -(YARICAP * cos(z)).toFloat() * b)
    if (hale > 0f) {
        val r = 46f * b
        val c = Color(0xFFFFF2B8)
        drawCircle(Brush.radialGradient(0f to c.copy(alpha = 0.9f * hale), 0.45f to c.copy(alpha = 0.315f * hale), 1f to c.copy(alpha = 0f), center = m, radius = r), r, m)
    }
    drawCircle(ZEMIN, (KR + 2.5f) * b, m, alpha = 1f - hale)
    drawCircle(Color(0xFFFFF3D2), KR * b, m)
    resimCiz(p, m + Offset(-15.3f * b, -12.6f * b), Size(30.6f * b, 27f * b))
}

/** Pusula güvenilmezken kıble tek çizgi değil geniş bir alandır. */
private fun DrawScope.genisAlan(b: Float, aci: Float) {
    val r = (YARICAP + 7f) * b
    drawArc(
        Brush.radialGradient(0f to ALTIN.copy(alpha = 0.1f), 0.45f to ALTIN.copy(alpha = 0.35f), 1f to ALTIN.copy(alpha = 0.95f), center = Offset.Zero, radius = r),
        aci - 90f - 32f, 64f, true, Offset(-r, -r), Size(2 * r, 2 * r),
    )
}

/** Havada çizilecek 8 ve üstünde ilerleyen küçük saat. */
private fun DrawScope.sekizCiz(b: Float, yol: Path, oran: Float) = scale(b * 0.85f, b * 0.85f, Offset.Zero) {
    drawCircle(ZEMIN, 34f, Offset.Zero, alpha = 0.9f)
    drawPath(yol, Color.White, alpha = 0.45f, style = Stroke(3f))
    val olcu = PathMeasure().apply { setPath(yol, false) }
    val n = olcu.getPosition(olcu.length * oran)
    drawRoundRect(Color.White, n + Offset(-7f, -8f), Size(14f, 16f), CornerRadius(4.5f))
    drawRoundRect(ZEMIN, n + Offset(-4.5f, -5.5f), Size(9f, 11f), CornerRadius(2.5f))
}

/** Sivri kemer (mihrap): alt orta (0, [y]), yarı en [w], boy [h]. */
private fun kemer(y: Float, w: Float, h: Float): Path {
    val t = y - h
    val u = t + w * 1.15f
    return Path().apply {
        moveTo(-w, y)
        lineTo(-w, u)
        cubicTo(-w, u - w * 0.62f, -w * 0.42f, u - w * 0.92f, 0f, t)
        cubicTo(w * 0.42f, u - w * 0.92f, w, u - w * 0.62f, w, u)
        lineTo(w, y)
        close()
    }
}

private const val KW = 13f
private val MIHRAP_DIS = kemer(-YARICAP + KW, KW, KW * 2.1f)
private val MIHRAP_IC = kemer(-YARICAP + KW + 0.5f, KW - 3.4f, KW * 1.62f)
private val MIHRAP_CIZGI = kemer(-YARICAP + KW + 0.5f, KW - 6.6f, KW * 1.16f)
private val MIHRAP_UC = Path().apply {
    moveTo(-6f, -YARICAP - KW - 8.5f)
    lineTo(6f, -YARICAP - KW - 8.5f)
    lineTo(0f, -YARICAP - KW - 2f)
    close()
}
private val OK = Path().apply {
    moveTo(-18f, 33.5f)
    lineTo(-18f, -12.5f)
    lineTo(-31f, -12.5f)
    lineTo(0f, -38.5f)
    lineTo(31f, -12.5f)
    lineTo(18f, -12.5f)
    lineTo(18f, 33.5f)
    close()
}

/** Sarılmamış açı → en kısa yol: + sağ, − sol, [-180, 180). */
private fun isaretli(aci: Float): Float = Math.floorMod((aci * 100).roundToInt() + 18_000, 36_000) / 100f - 180f

private fun derece(aci: Double): Int = aci.roundToInt() % 360

/** "2.400 km": birim ve ayraç cihaz dilinden. */
@Composable
private fun kmMetni(km: Int): String {
    val yerel = LocalConfiguration.current.locales[0]
    return remember(km, yerel) {
        MeasureFormat.getInstance(yerel, MeasureFormat.FormatWidth.SHORT, NumberFormat.getIntegerInstance(yerel))
            .format(Measure(km, MeasureUnit.KILOMETER))
    }
}
