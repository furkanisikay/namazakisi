package com.furkanisikay.namazakisi.tv.ui

import androidx.activity.compose.BackHandler
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.widthIn
import androidx.compose.runtime.Composable
import androidx.compose.runtime.remember
import androidx.compose.ui.Modifier
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.focus.focusRequester
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.semantics.LiveRegionMode
import androidx.compose.ui.semantics.liveRegion
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp

class Dugme(val metin: String, val ikon: Int?, val onClick: () -> Unit)

/** Tek soruluk ekran: sahne, büyük cümle, bir satır açıklama, düğmeler (ilki önerilen). */
@OptIn(ExperimentalLayoutApi::class)
@Composable
fun SoruSahnesi(sahne: SahneTarifi, baslik: String, alt: String?, dugmeler: List<Dugme>, onGeri: (() -> Unit)?) {
    if (onGeri != null) BackHandler(onBack = onGeri)
    val simdi = remember { Saat.simdi() }
    val odak = remember { FocusRequester() }
    IlkOdak(odak, baslik, dugmeler.size)
    Box(Modifier.fillMaxSize()) {
        Sahne(sahne, simdi)
        Column(
            Modifier
                .fillMaxSize()
                .yaziPerdesi(0f, LocalLayoutDirection.current == LayoutDirection.Rtl)
                .padding(start = 56.dp, top = 84.dp, end = 56.dp, bottom = 35.dp),
        ) {
            Column(Modifier.weight(1f).semantics { liveRegion = LiveRegionMode.Polite }) {
                SahneYazisi(baslik, 66.sp, Modifier.weight(1f, fill = false).widthIn(max = 540.dp), satir = 3)
                if (alt != null) {
                    Spacer(Modifier.height(14.dp))
                    SahneYazisi(alt, 28.sp, Modifier.widthIn(max = 500.dp), satir = 4, agirlik = FontWeight.Medium, buyuk = false, enKucuk = .7f)
                }
            }
            FlowRow(horizontalArrangement = Arrangement.spacedBy(14.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                dugmeler.forEachIndexed { i, d ->
                    SahneDugmesi(d.metin, d.ikon, d.onClick, if (i == 0) Modifier.focusRequester(odak) else Modifier, ana = i == 0)
                }
            }
        }
    }
}
