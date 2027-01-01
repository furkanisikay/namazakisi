package com.furkanisikay.namazakisi.tv.ui

import android.content.res.Resources
import android.graphics.BitmapFactory
import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.FastOutSlowInEasing
import androidx.compose.animation.core.tween
import androidx.compose.foundation.Image
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.text.BasicText
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.ColorFilter
import androidx.compose.ui.graphics.ImageBitmap
import androidx.compose.ui.graphics.Shadow
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.graphics.luminance
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.AnnotatedString
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.Font
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.rememberTextMeasurer
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.Constraints
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.TextUnit
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.em
import androidx.compose.ui.unit.sp
import androidx.tv.material3.ClickableSurfaceDefaults
import androidx.tv.material3.LocalContentColor
import androidx.tv.material3.Surface
import androidx.tv.material3.Text
import com.furkanisikay.namazakisi.tv.R

/** Büyük saat ve başlıklar (Inter Display, OFL-1.1); içinde olmayan harfler sistem yazısına düşer. */
val BuyukYazi = FontFamily(Font(R.font.inter_display, FontWeight.SemiBold))

/** Yazı sahnenin üstünde okunsun. */
private val GOLGE = Shadow(Color(0x73050C1C), blurRadius = 24f)

/** Bitişik yazılarda (Arapça, Hintçe) harf aralığı harfleri koparır; yalnız Latin/Yunan/Kiril daralır. */
private fun daraltilir(metin: String) = metin.all { it.code < 0x530 || it.code in 0x1E00..0x206F }

fun sahneYazisi(
    metin: String,
    boy: TextUnit,
    agirlik: FontWeight = FontWeight.SemiBold,
    buyuk: Boolean = true,
    golge: Boolean = true,
) = TextStyle(
    fontFamily = if (buyuk) BuyukYazi else FontFamily.Default,
    fontSize = boy,
    fontWeight = agirlik,
    letterSpacing = if (buyuk && daraltilir(metin)) (-0.03).em else 0.em,
    lineHeight = 1.08.em,
    fontFeatureSettings = "tnum",
    shadow = if (golge) GOLGE else null,
)

/**
 * Sahne üstü yazı: [boy]'dan başlar, [satir] satıra ve kutunun genişliğine sığana dek küçülür;
 * sözcük ortasından bölmez (uzun dillerde "அமைப்புக/ள்").
 */
@Composable
fun SahneYazisi(
    metin: String,
    boy: TextUnit,
    modifier: Modifier = Modifier,
    satir: Int = 1,
    renk: Color = Color.White,
    agirlik: FontWeight = FontWeight.SemiBold,
    buyuk: Boolean = true,
    hiza: TextAlign = TextAlign.Start,
    enKucuk: Float = .38f,
    susle: (String) -> AnnotatedString = ::AnnotatedString,
) {
    val olcer = rememberTextMeasurer(4)
    BoxWithConstraints(modifier) {
        val en = constraints.maxWidth
        val enBoy = constraints.maxHeight
        val yogunluk = LocalDensity.current
        // Saat her dakika değişir, eni değişmez: rakamlar aynı sayılır, yeniden ölçülmez.
        val kalip = metin.map { if (it.isDigit()) '0' else it }.joinToString("")
        val oran = remember(kalip, boy, satir, en, enBoy, yogunluk) {
            generateSequence(1f) { it * .94f }.takeWhile { it > enKucuk }.firstOrNull { o ->
                val s = olcer.measure(metin, sahneYazisi(metin, boy * o, agirlik, buyuk), maxLines = satir, constraints = Constraints(maxWidth = en))
                !s.hasVisualOverflow && s.multiParagraph.intrinsics.minIntrinsicWidth <= en && s.size.height <= enBoy
            } ?: enKucuk
        }
        BasicText(
            susle(metin), style = sahneYazisi(metin, boy * oran, agirlik, buyuk, golge = renk.luminance() > .5f).copy(color = renk, textAlign = hiza),
            maxLines = satir, overflow = TextOverflow.Ellipsis,
        )
    }
}

/** Sahne üstündeki düğme: koyu saydam hap, odakta beyaza döner ve büyür. [metin] yoksa yuvarlak. */
@Composable
fun SahneDugmesi(
    metin: String?,
    ikon: Int?,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
    ana: Boolean = false,
    aciklama: String? = metin,
) {
    Surface(
        onClick = onClick,
        shape = ClickableSurfaceDefaults.shape(CircleShape),
        colors = ClickableSurfaceDefaults.colors(
            containerColor = if (ana) Color(0xFF2F8F4E) else Color(0x940C1426),
            contentColor = Color.White,
            focusedContainerColor = Color.White,
            focusedContentColor = ODAK_YAZISI,
        ),
        scale = ClickableSurfaceDefaults.scale(focusedScale = 1.04f),
        modifier = modifier.semantics { aciklama?.let { contentDescription = it } },
    ) {
        Row(
            Modifier.heightIn(min = 52.dp).padding(horizontal = if (metin == null) 15.dp else 14.dp, vertical = 8.dp),
            horizontalArrangement = Arrangement.spacedBy(8.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            if (ikon != null) Ikon(ikon, LocalContentColor.current, 22.dp)
            // Harf aralığı temadan gelmesin: Almanca gibi uzun etiketler gereksiz genişlemesin.
            if (metin != null) Text(
                metin, fontSize = 21.sp, letterSpacing = 0.sp, lineHeight = 23.sp, fontWeight = FontWeight.SemiBold, maxLines = 1,
                softWrap = false, overflow = TextOverflow.Ellipsis,
            )
        }
    }
}

/** Sırayla beliren yazı: alttan 13 dp yükselip görünür. "Animasyonları kaldır" açıksa hemen yerindedir. */
@Composable
fun Modifier.belir(gecikmeMs: Int = 0): Modifier {
    val azalt = hareketAzaltilmis()
    val a = remember { Animatable(if (azalt) 1f else 0f) }
    LaunchedEffect(Unit) { a.animateTo(1f, tween(900, gecikmeMs, FastOutSlowInEasing)) }
    return graphicsLayer {
        alpha = a.value
        translationY = (1 - a.value) * 13.dp.toPx()
    }
}

val ODAK_YAZISI = Color(0xFF0D1A2B)

@Composable
fun Ikon(kaynak: Int, renk: Color, boyut: Dp, modifier: Modifier = Modifier) {
    Image(painterResource(kaynak), contentDescription = null, colorFilter = ColorFilter.tint(renk), modifier = modifier.size(boyut))
}

/** Ekran açılınca odağı verir; öğe henüz yerleşmediyse sistemin ilk öğesinde kalır. */
@Composable
fun IlkOdak(odak: FocusRequester, vararg anahtar: Any?) {
    LaunchedEffect(odak, *anahtar) { odak.dene() }
}

fun FocusRequester.dene() {
    try {
        requestFocus()
    } catch (_: IllegalStateException) {
    }
}

/** Resmi çizileceği boya yakın açar (tam ekran 8 MB, galeri kartı 0,5 MB). */
fun resimAc(kaynak: Resources, id: Int, ornek: Int = 1): ImageBitmap? = BitmapFactory.decodeResource(
    kaynak, id,
    BitmapFactory.Options().apply { inSampleSize = ornek; inScaled = false },
)?.asImageBitmap()
