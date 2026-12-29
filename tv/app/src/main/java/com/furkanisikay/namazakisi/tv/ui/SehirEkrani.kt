package com.furkanisikay.namazakisi.tv.ui

import androidx.activity.compose.BackHandler
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.spring
import androidx.compose.foundation.background
import androidx.compose.foundation.focusable
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.focus.focusRequester
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.TransformOrigin
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.input.key.Key
import androidx.compose.ui.input.key.KeyEventType
import androidx.compose.ui.input.key.key
import androidx.compose.ui.input.key.onKeyEvent
import androidx.compose.ui.input.key.type
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.LiveRegionMode
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.liveRegion
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.furkanisikay.namazakisi.tv.R
import com.furkanisikay.namazakisi.tv.cekirdek.Bicim
import com.furkanisikay.namazakisi.tv.cekirdek.Il
import com.furkanisikay.namazakisi.tv.cekirdek.Vakit
import com.furkanisikay.namazakisi.tv.cekirdek.VakitHesabi
import java.text.Collator
import java.time.LocalDate
import java.time.ZoneId
import java.util.Locale
import kotlin.math.abs
import kotlin.math.roundToInt
import kotlin.math.sign

/** Şehir tekerleği: yukarı/aşağı döner (basılı tutunca hızlanır), o şehrin akşamı üstte görünür. */
@Composable
fun SehirEkrani(iller: List<Il>, seciliPlaka: String?, onSec: (Il) -> Unit, onGeri: () -> Unit) {
    BackHandler(onBack = onGeri)
    val dil = stringResource(R.string.dil_kodu)
    val sirali = remember(iller) { iller.sortedWith(compareBy(Collator.getInstance(Locale.forLanguageTag("tr"))) { it.ad }) }
    // Seçim yoksa en kalabalık ilden başlar (İstanbul).
    var sira by remember { mutableIntStateOf(sirali.indexOfFirst { it.plaka == (seciliPlaka ?: "34") }.coerceAtLeast(0)) }
    val konum by animateFloatAsState(sira.toFloat(), spring(stiffness = 700f), label = "tekerlek")
    val sagdanSola = LocalLayoutDirection.current == LayoutDirection.Rtl
    val odak = remember { FocusRequester() }
    IlkOdak(odak)
    fun il(i: Int) = sirali[Math.floorMod(i, sirali.size)]
    val secili = il(sira)
    val aksam = remember(secili) {
        Bicim.saat(VakitHesabi.hesapla(secili.lat, secili.lng, LocalDate.now(), secili.hesap).aksam, ZoneId.systemDefault())
    }
    Box(
        Modifier
            .fillMaxSize()
            .clearAndSetSemantics {
                contentDescription = "${secili.ad}, ${Vakit.AKSAM.ad(dil)} $aksam"
                liveRegion = LiveRegionMode.Polite
            }
            .onKeyEvent { e ->
                val yukari = e.key == Key.DirectionUp
                when {
                    yukari || e.key == Key.DirectionDown -> {
                        if (e.type == KeyEventType.KeyDown) sira += if (yukari) -1 else 1
                        true
                    }
                    e.key == Key.DirectionCenter || e.key == Key.Enter || e.key == Key.NumPadEnter -> {
                        if (e.type == KeyEventType.KeyUp) onSec(secili)
                        true
                    }
                    else -> false
                }
            }
            .focusRequester(odak)
            .focusable(),
    ) {
        Sahne(vakitSahnesi(Vakit.AKSAM), 0)
        val renkler = listOf(Color(0xD106182A), Color(0xD106182A), Color(0x0006182A))
        Box(
            Modifier.width(575.dp).fillMaxHeight()
                .background(Brush.horizontalGradient(if (sagdanSola) renkler.reversed() else renkler))
                .padding(start = 56.dp),
        ) {
            val orta = konum.roundToInt()
            for (i in orta - 4..orta + 4) {
                val d = i - konum
                val yakin = 1 - abs(d).coerceAtMost(1f)
                SahneYazisi(
                    il(i).ad, 36.sp,
                    Modifier.align(Alignment.CenterStart).width(300.dp).graphicsLayer {
                        translationY = (d * 56 + d.sign * abs(d).coerceAtMost(1f) * 18).dp.toPx()
                        scaleX = 1 + .62f * yakin
                        scaleY = scaleX
                        alpha = (.78f + .22f * yakin) * (1 - ((abs(d) - 2.6f) / 1f).coerceIn(0f, 1f))
                        transformOrigin = TransformOrigin(if (sagdanSola) 1f else 0f, .5f)
                    },
                )
            }
        }
        Box(Modifier.align(Alignment.TopEnd).padding(top = 36.dp, end = 56.dp)) {
            SahneYazisi("${Vakit.AKSAM.ad(dil)} $aksam".yerelRakam(), 26.sp, agirlik = FontWeight.SemiBold, buyuk = false)
        }
    }
}
