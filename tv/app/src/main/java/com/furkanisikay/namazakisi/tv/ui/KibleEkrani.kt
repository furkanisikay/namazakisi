package com.furkanisikay.namazakisi.tv.ui

import androidx.activity.compose.BackHandler
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.tween
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.widthIn
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.focus.focusRequester
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.drawscope.DrawScope
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.drawscope.rotate
import androidx.compose.ui.graphics.drawscope.scale
import androidx.compose.ui.graphics.drawscope.translate
import androidx.compose.ui.graphics.vector.PathParser
import androidx.compose.ui.input.key.Key
import androidx.compose.ui.input.key.KeyEventType
import androidx.compose.ui.input.key.key
import androidx.compose.ui.input.key.onPreviewKeyEvent
import androidx.compose.ui.input.key.type
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.LiveRegionMode
import androidx.compose.ui.semantics.liveRegion
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.furkanisikay.namazakisi.tv.R
import com.furkanisikay.namazakisi.tv.cekirdek.KibleYonu
import com.furkanisikay.namazakisi.tv.cekirdek.Vakit
import com.furkanisikay.namazakisi.tv.veri.PanoAyarlari

/**
 * Misafire kıble. Televizyonda pusula yok (telefonun pusulasını da televizyon şaşırtır): kişi bir
 * kez seccadeyi kumandayla çevirir, sonra hep durur. Çevrilmeden yön söylenmez, yalnız sorulur.
 */
@Composable
fun KibleEkrani(ayar: PanoAyarlari, onGeri: () -> Unit) {
    BackHandler(onBack = onGeri)
    var aci by remember { mutableIntStateOf(ayar.kible ?: 0) }
    var belli by remember { mutableStateOf(ayar.kible != null) }
    val odak = remember { FocusRequester() }
    IlkOdak(odak)
    val donus by animateFloatAsState(aci.toFloat(), tween(if (hareketAzaltilmis()) 0 else 260), label = "seccade")
    val sagdanSola = LocalLayoutDirection.current == LayoutDirection.Rtl
    Box(
        Modifier.fillMaxSize().onPreviewKeyEvent { e ->
            // Yön odanın yönüdür: sağ tuş her dilde saat yönünde çevirir.
            val yon = when (e.key) { Key.DirectionRight -> 1; Key.DirectionLeft -> -1; else -> return@onPreviewKeyEvent false }
            if (e.type == KeyEventType.KeyDown) {
                // İlk basış yalnız oku gösterir: kıblesi televizyon tarafında olan da kaydedebilsin.
                if (belli) aci += yon * KibleYonu.ADIM
                belli = true
            }
            true
        },
    ) {
        Sahne(vakitSahnesi(Vakit.YATSI), 0)
        Canvas(Modifier.fillMaxSize().background(Color(0xB8060A1C))) {
            scale(size.width / 640f, size.height / 360f, Offset.Zero) { translate(left = if (sagdanSola) 160f else 480f) { odaPlani(donus, belli) } }
        }
        Column(Modifier.fillMaxSize().padding(start = 56.dp, top = 76.dp, end = 56.dp, bottom = 35.dp)) {
            Column(Modifier.weight(1f).widthIn(max = 450.dp).semantics { liveRegion = LiveRegionMode.Polite }) {
                SahneYazisi(stringResource(if (belli) yonMetni(KibleYonu.bul(aci)) else R.string.kible_soru), 58.sp, Modifier.weight(1f, fill = false), satir = 3)
                Spacer(Modifier.height(12.dp))
                if (belli) SahneYazisi(stringResource(R.string.kible_bakarken), 26.sp, agirlik = FontWeight.Medium, buyuk = false, enKucuk = .7f)
                Spacer(Modifier.height(12.dp))
                SahneYazisi(stringResource(R.string.kible_cevirin), 24.sp, renk = Color.White.copy(alpha = .8f), agirlik = FontWeight.Medium, satir = 3, buyuk = false, enKucuk = .7f)
            }
            SahneDugmesi(stringResource(R.string.tamam), R.drawable.ic_tamam, {
                if (belli) {
                    ayar.kible = Math.floorMod(aci, 360)
                    onGeri()
                } else {
                    belli = true
                }
            }, Modifier.focusRequester(odak), ana = true)
        }
    }
}

private fun yonMetni(y: KibleYonu) = when (y) {
    KibleYonu.ON -> R.string.kible_on
    KibleYonu.SAG_ON -> R.string.kible_sag_on
    KibleYonu.SAG -> R.string.kible_sag
    KibleYonu.SAG_ARKA -> R.string.kible_sag_arka
    KibleYonu.ARKA -> R.string.kible_arka
    KibleYonu.SOL_ARKA -> R.string.kible_sol_arka
    KibleYonu.SOL -> R.string.kible_sol
    KibleYonu.SOL_ON -> R.string.kible_sol_on
}

/** Odanın kuş bakışı: üstte televizyon, altta koltuk, ortada kıbleye dönen seccade. Ortası x = 0. */
private fun DrawScope.odaPlani(derece: Float, belli: Boolean) {
    fun kutu(renk: Color, x: Float, y: Float, en: Float, boy: Float, kose: Float) = drawRoundRect(renk, Offset(x, y), Size(en, boy), CornerRadius(kose))
    kutu(Color(0xFFE9DCC3), -126f, 43f, 252f, 273f, 20f)
    drawRoundRect(Color.White, Offset(-126f, 43f), Size(252f, 273f), CornerRadius(20f), Stroke(3f))
    kutu(Color(0xFF14202F), -66f, 53f, 132f, 11f, 4f)
    drawPath(ISIK, Color(0x477FB6D6))
    for ((x, y, en, boy) in KOLTUK) kutu(Color(0xFF6D8A78), x, y, en, boy, 12f)
    rotate(derece, Offset(0f, 180f)) {
        translate(top = 180f) {
            kutu(Color(0xFF1F7A5C), -25f, -43f, 50f, 87f, 3f)
            drawRoundRect(Color(0xFFFFD98A), Offset(-20f, -38f), Size(40f, 77f), CornerRadius(2f), Stroke(2f))
            drawPath(MIHRAP, Color(0x8CFFD98A))
            if (belli) drawPath(OK_UCU, Color(0xFFC8402F))
        }
    }
}

private fun yol(d: String): Path = PathParser().parsePathString(d).toPath()
private val ISIK = yol("M-63 65L-107 140H107L63 65Z")
private val MIHRAP = yol("M-12 27V-17C-12 -28 -4 -32 0 -37C4 -32 12 -28 12 -17V27Z")
private val OK_UCU = yol("M0 -80L17 -54H-17Z")
private val KOLTUK = listOf(listOf(-70f, 268f, 140f, 38f), listOf(-77f, 250f, 23f, 56f), listOf(54f, 250f, 23f, 56f))
