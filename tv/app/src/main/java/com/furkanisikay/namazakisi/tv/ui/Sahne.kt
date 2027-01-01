package com.furkanisikay.namazakisi.tv.ui

import androidx.compose.animation.Crossfade
import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.LinearEasing
import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.tween
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.ImageBitmap
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.drawscope.DrawScope
import androidx.compose.ui.graphics.drawscope.clipPath
import androidx.compose.ui.graphics.drawscope.scale
import androidx.compose.ui.graphics.drawscope.translate
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.graphics.vector.PathParser
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.unit.IntOffset
import androidx.compose.ui.unit.IntSize
import androidx.compose.ui.unit.LayoutDirection
import com.furkanisikay.namazakisi.tv.R
import com.furkanisikay.namazakisi.tv.cekirdek.AyEvresi
import com.furkanisikay.namazakisi.tv.cekirdek.Vakit
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import kotlin.math.abs

/**
 * Arka plan sahneleri. Durgun kısım resimdir (`scripts/tv/sahne-uret.js` çizer); ay, kandil,
 * mahya, seccade, sahurda yanan pencereler ve kuşlar üstüne canlı çizilir. Canlı çizimin ölçüsü
 * resimle aynı 640×360 birimdir; sahne değişirse ikisi birlikte değişir.
 */
enum class CanliCizim { YOK, AY, KANDIL, SAHUR, CUMA, BAYRAM }

data class SahneTarifi(val kaynak: Int, val canli: CanliCizim = CanliCizim.YOK)

fun vakitSahnesi(v: Vakit, kandil: Boolean = false): SahneTarifi = when (v) {
    Vakit.IMSAK -> SahneTarifi(R.drawable.sahne_imsak, CanliCizim.AY)
    Vakit.GUNES -> SahneTarifi(R.drawable.sahne_gunes)
    Vakit.OGLE -> SahneTarifi(R.drawable.sahne_ogle)
    Vakit.IKINDI -> SahneTarifi(R.drawable.sahne_ikindi)
    Vakit.AKSAM -> SahneTarifi(R.drawable.sahne_aksam)
    Vakit.YATSI -> SahneTarifi(R.drawable.sahne_yatsi, CanliCizim.AY)
}.let { if (kandil) it.copy(canli = CanliCizim.KANDIL) else it }

fun odaResmi(v: Vakit): Int = when (v) {
    Vakit.IMSAK -> R.drawable.oda_imsak
    Vakit.GUNES -> R.drawable.oda_gunes
    Vakit.OGLE -> R.drawable.oda_ogle
    Vakit.IKINDI -> R.drawable.oda_ikindi
    Vakit.AKSAM -> R.drawable.oda_aksam
    Vakit.YATSI -> R.drawable.oda_yatsi
}

/** Son görünen sahne: ekran değişince yenisi açılana dek bu durur, araya boş kare girmez. */
private var sonSahne: Pair<SahneTarifi, ImageBitmap>? = null

/**
 * Sahneyi çizer; tarif değişince 1,1 sn'de yenisine geçer. Resim arka planda açılır, o ana dek
 * eski sahne durur. Sağdan sola dillerde ayna çizilir: yazı hep sahnenin boş yanındadır.
 */
@Composable
fun Sahne(tarif: SahneTarifi, simdiMs: Long, modifier: Modifier = Modifier, ornek: Int = 1) {
    val kaynaklar = LocalContext.current.resources
    val azalt = hareketAzaltilmis()
    var gosterilen by remember { mutableStateOf(sonSahne) }
    LaunchedEffect(tarif) {
        val eldeki = gosterilen?.takeIf { it.first.kaynak == tarif.kaynak }?.second
        gosterilen = (eldeki ?: withContext(Dispatchers.IO) { resimAc(kaynaklar, tarif.kaynak, ornek) })?.let { tarif to it }
        if (ornek == 1) sonSahne = gosterilen
    }
    Crossfade(gosterilen, modifier.fillMaxSize().background(GECE), tween(if (azalt) 0 else 1100), label = "sahne") { g ->
        if (g != null) {
            Box(Modifier.fillMaxSize().yonluAyna()) {
                Image(g.second, null, Modifier.fillMaxSize(), contentScale = ContentScale.Crop)
                CanliKatman(g.first.canli, simdiMs, azalt)
            }
        }
    }
}

@Composable
fun Modifier.yonluAyna(): Modifier =
    if (LocalLayoutDirection.current == LayoutDirection.Rtl) graphicsLayer { scaleX = -1f } else this

@Composable
private fun CanliKatman(canli: CanliCizim, simdiMs: Long, azalt: Boolean) {
    val ayna = LocalLayoutDirection.current == LayoutDirection.Rtl
    // Ay günde bir değişir; saniyelik çizimde yeniden kurulmaz.
    val evre = remember(simdiMs / 3_600_000) { AyEvresi.evre(simdiMs) }
    when (canli) {
        CanliCizim.YOK -> Unit
        CanliCizim.AY -> Canvas(Modifier.fillMaxSize()) { birimle { ay(505f, 64f, 14f, evre, ayna) } }
        CanliCizim.KANDIL -> Canvas(Modifier.fillMaxSize()) { birimle { kandiller() } }
        CanliCizim.SAHUR -> {
            val yanan = remember { Animatable(if (azalt) SAHUR_ISIKLARI.size.toFloat() else 0f) }
            LaunchedEffect(Unit) { yanan.animateTo(SAHUR_ISIKLARI.size.toFloat(), tween(SAHUR_ISIKLARI.size * 380, easing = LinearEasing)) }
            Canvas(Modifier.fillMaxSize()) {
                birimle {
                    ay(300f, 66f, 15f, evre, ayna)
                    SAHUR_ISIKLARI.forEachIndexed { i, (x, y, w) -> pencere(x, y, w, (yanan.value - i).coerceIn(0f, 1f)) }
                }
            }
        }
        CanliCizim.CUMA -> Kuslar(CUMA_KUSLARI, Color(0xFFFBFFF0), azalt)
        CanliCizim.BAYRAM -> Kuslar(BAYRAM_KUSLARI, Color.White, azalt)
    }
}

@Composable
private fun Kuslar(kuslar: List<Triple<Float, Float, Float>>, renk: Color, azalt: Boolean) {
    val o = if (azalt) null else rememberInfiniteTransition(label = "kus")
        .animateFloat(0f, 1f, infiniteRepeatable(tween(14_000), RepeatMode.Reverse), label = "kus")
    Canvas(Modifier.fillMaxSize()) {
        val x = o?.value ?: 0f
        birimle {
            for ((kx, ky, k) in kuslar) translate(kx + 18 * x, ky - 8 * x) { scale(k, k, Offset.Zero) { drawPath(KUS, renk) } }
        }
    }
}

private inline fun DrawScope.birimle(crossinline ciz: DrawScope.() -> Unit) =
    scale(size.width / 640f, size.height / 360f, Offset.Zero) { ciz() }

private fun DrawScope.hale(x: Float, y: Float, r: Float, renk: Color, saydam: Float) = drawCircle(
    Brush.radialGradient(listOf(renk.copy(alpha = saydam), renk.copy(alpha = 0f)), Offset(x, y), r), r, Offset(x, y),
)

/** Ayın o günkü biçimi: büyürken sağ, küçülürken sol yanı aydınlık (kuzey yarım küre). */
private fun DrawScope.ay(x: Float, y: Float, r: Float, evre: Double, ayna: Boolean) {
    val aydinlik = ((1 - kotlin.math.cos(2 * Math.PI * evre)) / 2).toFloat()
    hale(x, y, r * 4.6f, Color(0xFFCFD9FF), .3f * aydinlik.coerceAtLeast(.25f))
    drawCircle(Color(0xFF2A3766), r, Offset(x, y))
    val sagda = (evre < .5) != ayna
    val ic = abs(2 * aydinlik - 1) * r
    val yol = Path().apply {
        moveTo(x, y - r)
        arcTo(Rect(Offset(x, y), r), -90f, if (sagda) 180f else -180f, false)
        val elips = Rect(x - ic, y - r, x + ic, y + r)
        arcTo(elips, 90f, if ((aydinlik > .5f) == sagda) 180f else -180f, false)
        close()
    }
    drawPath(yol, Color(0xFFFFF3CF))
}

private fun DrawScope.kandiller() {
    for (x in floatArrayOf(352f, 558f)) for (y in floatArrayOf(163f, 114f)) {
        hale(x, y, 34f, Color(0xFFFFD77E), .75f)
        for (d in floatArrayOf(-8f, -4f, 0f, 4f, 8f)) drawCircle(Color(0xFFFFF3C4), 1.1f, Offset(x + d, y - 3))
    }
}

private fun DrawScope.pencere(x: Float, y: Float, w: Float, a: Float) {
    if (a <= 0f) return
    hale(x + w / 2, y + 6, 24f, Color(0xFFFFC765), .55f * a)
    drawRect(Color(0xFFFFD98A), Offset(x, y), Size(w, 12f), a)
    drawRect(Color(0xFF8A5A24), Offset(x + w / 2 - .5f, y), Size(1f, 12f), a)
}

/**
 * Oda: dört seccade sırayla serilir. [ilerleme] 0 (hepsi rulo) – 1 (hepsi serili); geri sayımla
 * ilerler. Açık seccadeler tek resimdir, serilen kısım kadarı gösterilir; önünde rulo durur.
 */
@Composable
fun Oda(vakit: Vakit, ilerleme: Float, modifier: Modifier = Modifier) {
    val kaynaklar = LocalContext.current.resources
    var oda by remember { mutableStateOf<ImageBitmap?>(null) }
    var seccade by remember { mutableStateOf<ImageBitmap?>(null) }
    LaunchedEffect(vakit) {
        withContext(Dispatchers.IO) { resimAc(kaynaklar, odaResmi(vakit)) to resimAc(kaynaklar, R.drawable.seccadeler) }
            .let { oda = it.first; seccade = it.second }
    }
    Canvas(modifier.fillMaxSize().background(GECE).yonluAyna()) {
        val hedef = IntSize(size.width.toInt(), size.height.toInt())
        (oda ?: sonSahne?.second)?.let { drawImage(it, dstOffset = IntOffset.Zero, dstSize = hedef) }
        val resim = seccade ?: return@Canvas
        SECCADELER.forEachIndexed { i, (ox, oy) ->
            val t = ((ilerleme - i * .23f) / .23f).coerceIn(0f, 1f)
            val a = if (t < .5f) 2 * t * t else 1 - (-2 * t + 2) * (-2 * t + 2) / 2
            val vv = 82 - 164 * a
            fun nokta(u: Float, v: Float): Offset {
                val s = 520 / (520 - (oy + .84f * v))
                return Offset((320 + (ox + .84f * u) * s) * size.width / 640, (166 + 51 * s) * size.height / 360)
            }
            if (a > 0f) {
                val alan = Path().apply {
                    listOf(nokta(-60f, vv), nokta(60f, vv), nokta(60f, 90f), nokta(-60f, 90f))
                        .forEachIndexed { k, n -> if (k == 0) moveTo(n.x, n.y) else lineTo(n.x, n.y) }
                    close()
                }
                clipPath(alan) { drawImage(resim, dstOffset = IntOffset.Zero, dstSize = hedef) }
            }
            if (a < 1f) rulo(nokta(-53f, vv), nokta(53f, vv), ((1 - a) * 7 + 1.2f) * size.height / 360)
        }
    }
}

private fun DrawScope.rulo(sol: Offset, sag: Offset, k: Float) {
    drawOval(Color(0x59000000), Offset(sol.x - k, sol.y - k * .1f), Size(sag.x - sol.x + 2 * k, k * 1.5f))
    drawRect(
        Brush.verticalGradient(0f to Color(0xFFB8303F), .4f to Color(0xFF8A1B2B), 1f to Color(0xFF4B0D18), startY = sol.y - k, endY = sol.y + k),
        Offset(sol.x, sol.y - k), Size(sag.x - sol.x, 2 * k),
    )
    for (u in listOf(sol, sag)) {
        drawOval(Color(0xFFD9AB5C), Offset(u.x - k * .45f, u.y - k), Size(k * .9f, 2 * k))
        drawOval(Color(0xFF5D1220), Offset(u.x - k * .28f, u.y - k * .65f), Size(k * .56f, k * 1.3f))
    }
}

/** Yazının bastığı yer: sol üstte yumuşak gölge, menü açıkken altta koyulan perde. */
fun Modifier.yaziPerdesi(menu: Float, saga: Boolean): Modifier = drawBehind {
    val r = size.width * .73f
    val m = Offset(if (saga) size.width * .82f else size.width * .18f, size.height * .27f)
    drawRect(Brush.radialGradient(0f to Color(0x6B050C1C), 1f to Color(0x00050C1C), center = m, radius = r * .62f))
    if (menu > 0f) {
        val ust = size.height * .48f
        drawRect(
            Brush.verticalGradient(
                0f to Color(0x00060B18), .45f to Color(0xFF060B18).copy(alpha = .62f * menu), 1f to Color(0xFF060B18).copy(alpha = .86f * menu),
                startY = ust, endY = size.height,
            ),
            Offset(0f, ust), Size(size.width, size.height - ust),
        )
    }
}

val GECE = Color(0xFF0A1022)
private val KUS = PathParser().parsePathString("M0 0C-4 -6 -10 -8 -15 -6C-10 -5 -6 -2 -3 3C-1 5 2 5 4 3C5 -1 9 -5 15 -7C9 -8 3 -5 0 0Z").toPath()
private val CUMA_KUSLARI = listOf(Triple(372f, 92f, .62f), Triple(392f, 80f, .5f), Triple(400f, 104f, .42f), Triple(540f, 84f, .45f))
private val BAYRAM_KUSLARI = listOf(Triple(384f, 70f, .6f), Triple(404f, 58f, .45f), Triple(520f, 64f, .5f))
private val SECCADELER = listOf(0f to 84f, -104f to 258f, 0f to 258f, 104f to 258f)
private val SAHUR_ISIKLARI = listOf(
    Triple(26.36f, 217f, 12.58f), Triple(538.88f, 233f, 10.88f), Triple(610.04f, 287f, 10.54f), Triple(556.8f, 281f, 10.88f),
    Triple(538.88f, 209f, 10.88f), Triple(47.08f, 241f, 12.58f), Triple(258.16f, 265f, 8.16f), Triple(210.2f, 273f, 11.22f),
    Triple(244.72f, 289f, 8.16f), Triple(138.6f, 279f, 9.86f), Triple(592.68f, 287f, 10.54f), Triple(556.8f, 257f, 10.88f),
    Triple(47.08f, 217f, 12.58f), Triple(520.96f, 209f, 10.88f), Triple(210.2f, 225f, 11.22f), Triple(191.72f, 225f, 11.22f),
    Triple(173.24f, 273f, 11.22f), Triple(556.8f, 233f, 10.88f), Triple(627.4f, 239f, 10.54f), Triple(67.8f, 217f, 12.58f),
)

/** Ezan okunurken minarenin şerefesinden yayılan ses. Minare bütün vakit sahnelerinde aynı yerdedir. */
@Composable
fun SesHalkalari() {
    if (hareketAzaltilmis()) return
    val o by rememberInfiniteTransition(label = "ses").animateFloat(0f, 1f, infiniteRepeatable(tween(3600, easing = LinearEasing)), label = "ses")
    Canvas(Modifier.fillMaxSize().yonluAyna()) {
        birimle {
            for (i in 0..2) {
                val t = (o + i / 3f) % 1f
                drawCircle(Color(0xFFFFD98A).copy(alpha = .5f * (1 - t)), 5f + 44f * t, Offset(553f, 112f), style = Stroke(1.6f))
            }
        }
    }
}

/**
 * Mahya: iki minare arasındaki ipte beş kandil; her dört rekâtta biri yanar. Yanan kandil
 * yavaşça parlar. Ölçü sahneyle aynı 640×360 birimdir.
 */
@Composable
fun Mahya(yanan: Int) {
    val azalt = hareketAzaltilmis()
    val isik by animateFloatAsState(yanan.toFloat(), tween(if (azalt) 0 else 900), label = "mahya")
    Canvas(Modifier.fillMaxSize().yonluAyna()) {
        birimle {
            drawPath(MAHYA_IPI, Color(0xFF8A93B8), style = Stroke(1f))
            for (i in 0 until 5) {
                val u = (i + .5f) / 5
                val x = 352 + 201 * u
                val y = 84 + 44 * u * (1 - u)
                val a = (isik - i).coerceIn(0f, 1f)
                drawLine(Color(0xFF8A93B8), Offset(x, y), Offset(x, y + 8), 1f)
                drawCircle(Color(0xFF26335F), 6f, Offset(x, y + 13))
                if (a > 0f) {
                    hale(x, y + 13, 26f, Color(0xFFFFC35A), .55f * a)
                    drawCircle(Color(0xFFFFE7A6).copy(alpha = a), 6.5f, Offset(x, y + 13))
                }
            }
        }
    }
}

private val MAHYA_IPI = PathParser().parsePathString("M352 84Q452.5 106 553 84").toPath()
