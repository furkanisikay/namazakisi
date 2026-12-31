package com.furkanisikay.namazakisi.saat.ui

import androidx.annotation.DrawableRes
import androidx.compose.animation.Crossfade
import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.CubicBezierEasing
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.tween
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.interaction.collectIsPressedAsState
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.drawWithContent
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.drawscope.DrawScope
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.drawscope.scale
import androidx.compose.ui.graphics.drawscope.translate
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.graphics.painter.Painter
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalConfiguration
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.wear.compose.material3.Icon
import com.furkanisikay.namazakisi.saat.R
import com.furkanisikay.namazakisi.saat.cekirdek.SaatPaleti
import com.furkanisikay.namazakisi.saat.cekirdek.SahneKarari

/**
 * Sahne: günün vaktine göre gökyüzü ve cami. Resimler `scripts/saat/sahne-uret.js` ile üretilir;
 * ışıklar ve fener duruma bağlı olduğu için üstüne çizilir. Ölçüler 200 birimlik çizimden gelir.
 */
@DrawableRes
fun gokyuzuResmi(vakit: String): Int = when (vakit) {
    "imsak" -> R.drawable.sahne_imsak
    "gunes" -> R.drawable.sahne_gunes
    "ogle" -> R.drawable.sahne_ogle
    "ikindi" -> R.drawable.sahne_ikindi
    "aksam" -> R.drawable.sahne_aksam
    else -> R.drawable.sahne_yatsi
}

val SAHNE_YAVASLAMA = CubicBezierEasing(0.23f, 1f, 0.32f, 1f)

/** Ekran genişliğinin yüzdesi (çizimdeki `cqw`). */
@Composable
fun yuzde(oran: Float): Dp = LocalConfiguration.current.screenWidthDp.dp * (oran / 100f)

@Composable
fun SahneZemini(gokyuzu: String, kandil: Boolean, fener: Boolean, modifier: Modifier = Modifier, karartma: Float = 0f) {
    val azalt = hareketAzaltilmis()
    // Minare ışıkları bir olayda yanar (Kıldım, camide); boşta hareket yok.
    val isik by animateFloatAsState(if (kandil) 1f else 0f, tween(if (azalt) 0 else 700, easing = SAHNE_YAVASLAMA), label = "kandil")
    val fenerResmi = painterResource(R.drawable.sahne_fener)
    Crossfade(gokyuzu, modifier.fillMaxSize(), tween(if (azalt) 0 else 600), label = "gokyuzu") { v ->
        Image(
            painterResource(gokyuzuResmi(v)),
            contentDescription = null,
            contentScale = ContentScale.Crop,
            modifier = Modifier.fillMaxSize().drawWithContent {
                drawContent()
                val b = size.minDimension / BIRIM
                if (isik > 0f) kandilCiz(b, isik)
                if (fener) resimCiz(fenerResmi, Offset(101.8f * b, 121.6f * b), Size(56.4f * b, 69f * b))
                if (karartma > 0f) drawRect(Color(0xFF03060D), alpha = karartma)
                metinGolgesi()
            },
        )
    }
}

private const val BIRIM = 200f

private fun DrawScope.kandilCiz(b: Float, guc: Float) {
    for (x in listOf(62f, 138f)) for (y in listOf(131.8f, 113.8f)) {
        val m = Offset(x * b, y * b)
        val r = 15f * b
        drawCircle(
            Brush.radialGradient(listOf(Color(0xFFFFD77E).copy(alpha = 0.95f * guc), Color(0x00FFD77E)), m, r),
            r, m,
        )
        for (q in -3..3 step 3) drawCircle(Color(0xFFFFF3C4), 0.7f * b, Offset((x + q) * b, (y - 1.5f) * b), alpha = guc)
    }
}

fun DrawScope.resimCiz(p: Painter, solUst: Offset, boyut: Size, alfa: Float = 1f) {
    translate(solUst.x, solUst.y) { with(p) { draw(boyut, alfa) } }
}

/** Yazının arkasındaki koyuluk: gökyüzü ne kadar parlak olursa olsun yazı okunur. */
private fun DrawScope.metinGolgesi() {
    val m = Offset(size.width / 2, size.height * 0.37f)
    val rx = size.width * 0.64f
    val oran = size.height * 0.37f / rx
    val koyu = Color(0xFF050916)
    scale(1f, oran, m) {
        drawCircle(
            Brush.radialGradient(
                0f to koyu.copy(alpha = 0.62f), 0.6f to koyu.copy(alpha = 0.34f), 1f to koyu.copy(alpha = 0f),
                center = m, radius = rx,
            ),
            rx, m,
        )
    }
}

/**
 * Günün halkası: beş vaktin yayı, kılınan parlak. Alt orta gece yarısıdır, saat yönünde döner;
 * nokta şu anı (ya da taçla gezilen vakti) gösterir. Dekoratiftir, durum yazıda ve listede okunur.
 */
@Composable
fun GunHalkasi(dilimler: List<SahneKarari.Dilim>, noktaAcisi: Float, modifier: Modifier = Modifier) {
    val azalt = hareketAzaltilmis()
    val aci by animateFloatAsState(noktaAcisi, tween(if (azalt) 0 else 600, easing = SAHNE_YAVASLAMA), label = "nokta")
    val parlak = dilimler.map { d ->
        animateFloatAsState(if (d.kilindi) 1f else SONUK_YAY, tween(if (azalt) 0 else 500), label = d.vakit).value
    }
    Canvas(modifier.fillMaxSize().clearAndSetSemantics { }) {
        halkaCiz(
            dilimler, aci, kalinlik = 0.026f,
            yayRengi = { i, d -> renk(SaatPaleti.vakitRengi(d.vakit)).copy(alpha = parlak[i]) },
            noktaRengi = Color(0xFFFFF3CF), noktaZemini = Color(0xFF0B1020),
        )
    }
}

private const val SONUK_YAY = 0.3f

/** @param kalinlik ekran çapına oran */
fun DrawScope.halkaCiz(
    dilimler: List<SahneKarari.Dilim>,
    noktaAcisi: Float,
    kalinlik: Float,
    yayRengi: (Int, SahneKarari.Dilim) -> Color,
    noktaRengi: Color,
    noktaZemini: Color? = null,
) {
    val cap = size.minDimension
    val r = cap * 0.47f
    val solUst = Offset(center.x - r, center.y - r)
    val boyut = Size(r * 2, r * 2)
    dilimler.forEachIndexed { i, d ->
        drawArc(yayRengi(i, d), d.basAci, d.tarama, false, solUst, boyut, style = Stroke(cap * kalinlik, cap = StrokeCap.Round))
    }
    val a = Math.toRadians(noktaAcisi.toDouble())
    val m = Offset(center.x + (r * Math.cos(a)).toFloat(), center.y + (r * Math.sin(a)).toFloat())
    noktaZemini?.let { drawCircle(it, cap * (kalinlik + 0.034f) / 2, m) }
    drawCircle(noktaRengi, cap * (kalinlik + 0.016f) / 2, m)
}

/** Sahne düğmesinin renkleri. */
enum class DugmeTuru(val zemin: Color, val yazi: Color) {
    ANA(Color(SaatPaleti.EYLEM), Color(SaatPaleti.EYLEM_USTU)),
    CAM(Color(0xD1121A2A), Color.White),
}

/**
 * Sahnenin düğmesi. Görünen yükseklik ekranla orantılı, dokunma alanı en az 48 dp'dir.
 * [etiket] yoksa yuvarlak simge düğmesi olur; [altEtiket] simgenin altına küçük yazar.
 */
@Composable
fun SahneDugmesi(
    onClick: () -> Unit,
    aciklama: String,
    modifier: Modifier = Modifier,
    @DrawableRes simge: Int? = null,
    etiket: String? = null,
    altEtiket: String? = null,
    tur: DugmeTuru = DugmeTuru.CAM,
    etkin: Boolean = true,
    enCokGenislik: Dp = yuzde(62f),
) {
    val etkilesim = remember { MutableInteractionSource() }
    val basili by etkilesim.collectIsPressedAsState()
    val olcek by animateFloatAsState(if (basili) 0.94f else 1f, tween(120), label = "basma")
    val boy = yuzde(if (altEtiket != null) 25f else 17f)
    Box(
        contentAlignment = Alignment.Center,
        modifier = modifier
            .heightIn(min = 48.dp).widthIn(min = 48.dp)
            .clickable(etkilesim, indication = null, enabled = etkin, role = Role.Button, onClick = onClick)
            .semantics(mergeDescendants = true) { contentDescription = aciklama },
    ) {
        val sekil = Modifier
            .graphicsLayer { scaleX = olcek; scaleY = olcek; alpha = if (etkin) 1f else 0.5f }
            .background(tur.zemin, CircleShape)
            .clearAndSetSemantics { }
        if (altEtiket != null) {
            Column(
                horizontalAlignment = Alignment.CenterHorizontally,
                verticalArrangement = Arrangement.Center,
                modifier = sekil.size(boy),
            ) {
                simge?.let { Icon(painterResource(it), null, Modifier.size(yuzde(9.5f)), tint = tur.yazi) }
                SigdirilanMetin(altEtiket, enFazla = sabitBoyut(0.056f), renk = tur.yazi, agirlik = FontWeight.SemiBold, modifier = Modifier.width(boy * 0.8f))
            }
        } else if (etiket == null) {
            Box(sekil.size(boy), Alignment.Center) {
                simge?.let { Icon(painterResource(it), null, Modifier.size(yuzde(9.5f)), tint = tur.yazi) }
            }
        } else {
            Row(
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(yuzde(1.6f), Alignment.CenterHorizontally),
                modifier = sekil.height(boy).widthIn(max = enCokGenislik).padding(horizontal = yuzde(6f)),
            ) {
                simge?.let { Icon(painterResource(it), null, Modifier.size(yuzde(9f)), tint = tur.yazi) }
                SigdirilanMetin(
                    etiket, enFazla = sinirliBoyut(0.084f), renk = tur.yazi, agirlik = FontWeight.SemiBold,
                    enAz = sabitBoyut(0.045f), modifier = Modifier.weight(1f, fill = false),
                )
            }
        }
    }
}

/** Ortadaki tek cümle (dua, selam, soru): en çok iki satır, sözcük bölünmez. */
@Composable
fun SahneCumlesi(metin: String, modifier: Modifier = Modifier, boy: Float = 0.12f) {
    SigdirilanMetin(
        metin, enFazla = sinirliBoyut(boy), renk = Color.White, modifier = modifier, agirlik = FontWeight.SemiBold,
        enAz = sabitBoyut(0.05f), enCokSatir = 3, tekSatirTabani = sabitBoyut(boy * 0.8f),
    )
}

/** Bir kez oynayan yumuşak beliriş (0→1). */
@Composable
fun belir(anahtar: Any?): Float {
    val azalt = hareketAzaltilmis()
    val a = remember(anahtar) { Animatable(if (azalt) 1f else 0f) }
    LaunchedEffect(anahtar) { a.animateTo(1f, tween(260, easing = SAHNE_YAVASLAMA)) }
    return a.value
}
