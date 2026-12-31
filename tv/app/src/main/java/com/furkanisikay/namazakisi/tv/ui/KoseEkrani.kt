package com.furkanisikay.namazakisi.tv.ui

import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clipToBounds
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import com.furkanisikay.namazakisi.tv.R
import com.furkanisikay.namazakisi.tv.cekirdek.AnlikSahne
import com.furkanisikay.namazakisi.tv.cekirdek.Bicim

/** Köşe penceresi: sıradaki vakit ve kalan süre. Boyutu sistem belirler, yazı pencereye oranlıdır. */
@Composable
fun KoseEkrani(g: PanoGirdisi) {
    val dil = stringResource(R.string.dil_kodu)
    val p = panoAni(g)
    val sagdanSola = LocalLayoutDirection.current == LayoutDirection.Rtl
    BoxWithConstraints(Modifier.fillMaxSize().clipToBounds()) {
        val en = maxWidth
        fun sp(oran: Float) = oran * en.value
        Sahne(
            vakitSahnesi(AnlikSahne.gok(p.durum, p.simdi)), p.simdi / 3_600_000 * 3_600_000,
            Modifier.graphicsLayer {
                scaleX = 1.5f
                scaleY = 1.5f
                translationX = size.width * if (sagdanSola) -.12f else .12f
                translationY = -size.height * .12f
            },
            ornek = 2,
        )
        val yogunluk = LocalDensity.current
        Column(Modifier.padding(start = en * .06f, top = en * .05f, end = 6.dp)) {
            with(yogunluk) {
                SahneYazisi(p.durum.gorunenAd(p.durum.siradaki, dil), sp(.085f).dp.toSp())
                SahneYazisi(Bicim.kalanDakika(p.durum.kalanMs, dil).yerelRakam(), sp(.125f).dp.toSp())
            }
        }
    }
}
