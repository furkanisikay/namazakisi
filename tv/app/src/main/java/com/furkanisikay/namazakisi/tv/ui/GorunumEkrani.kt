package com.furkanisikay.namazakisi.tv.ui

import androidx.activity.compose.BackHandler
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.focus.focusRequester
import androidx.compose.ui.focus.onFocusChanged
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.TransformOrigin
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.tv.material3.Border
import androidx.tv.material3.ClickableSurfaceDefaults
import androidx.tv.material3.Surface
import com.furkanisikay.namazakisi.tv.R
import com.furkanisikay.namazakisi.tv.cekirdek.AnlikSahne
import com.furkanisikay.namazakisi.tv.cekirdek.Bicim
import com.furkanisikay.namazakisi.tv.veri.Gorunum

fun gorunumAdi(g: Gorunum): Int = when (g) {
    Gorunum.GOK -> R.string.gorunum_gok
    Gorunum.DUNYA -> R.string.gorunum_dunya
    Gorunum.AYET -> R.string.gorunum_ayet
    Gorunum.SADE -> R.string.gorunum_sade
}

/** Dört görünüm; kartta gezdikçe ekranın kendisi değişir. Tamam seçer, geri eskisine döner. */
@Composable
fun GorunumEkrani(g: PanoGirdisi, onBitti: () -> Unit) {
    BackHandler(onBack = onBitti)
    val p = panoAni(g)
    var bakilan by remember { mutableStateOf(g.ayar.gorunum) }
    val odak = remember { FocusRequester() }
    IlkOdak(odak)
    val sagdanSola = LocalLayoutDirection.current == LayoutDirection.Rtl
    Box(Modifier.fillMaxSize().background(Renkler.arkaplan)) {
        if (bakilan == Gorunum.SADE) {
            Box(Modifier.fillMaxSize().graphicsLayer { scaleX = .68f; scaleY = .68f; transformOrigin = TransformOrigin(.5f, 0f) }) { PanoEkrani(g.il, g.uyeler) }
        } else {
            Arkaplan(bakilan, g, p)
            Box(Modifier.fillMaxSize().yaziPerdesi(1f, sagdanSola)) {
                val saat = Bicim.saat(p.simdi, p.bolge)
                val ayet = if (bakilan == Gorunum.AYET) gununAyeti(p.durum.tarih) else null
                if (ayet != null) {
                    UstSatir(g.il.ad, saat)
                    AyetYazisi(ayet, g.ozel, 40.sp, Modifier.padding(start = 56.dp, top = 84.dp).height(250.dp).widthIn(max = 460.dp))
                } else {
                    UstSatir(g.il.ad, Bicim.tarih(p.durum.tarih, stringResource(R.string.dil_kodu)))
                    SaatVeKalan(saat, kalanMetni(p.durum), null)
                }
            }
        }
        Row(
            Modifier.align(Alignment.BottomCenter).fillMaxWidth().padding(start = 48.dp, end = 48.dp, bottom = 27.dp),
            horizontalArrangement = Arrangement.spacedBy(17.dp),
        ) {
            for (x in Gorunum.entries) {
                val ad = stringResource(gorunumAdi(x))
                val sekil = RoundedCornerShape(12.dp)
                Column(Modifier.weight(1f), horizontalAlignment = Alignment.CenterHorizontally) {
                    Surface(
                        onClick = {
                            g.ayar.gorunum = x
                            onBitti()
                        },
                        shape = ClickableSurfaceDefaults.shape(sekil),
                        colors = ClickableSurfaceDefaults.colors(containerColor = Renkler.arkaplan, focusedContainerColor = Renkler.arkaplan),
                        border = ClickableSurfaceDefaults.border(focusedBorder = Border(BorderStroke(3.dp, Color.White), shape = sekil)),
                        scale = ClickableSurfaceDefaults.scale(focusedScale = 1.04f),
                        modifier = Modifier
                            .fillMaxWidth()
                            .aspectRatio(16 / 9f)
                            .then(if (x == g.ayar.gorunum) Modifier.focusRequester(odak) else Modifier)
                            .onFocusChanged { if (it.isFocused) bakilan = x }
                            .semantics { contentDescription = ad },
                    ) { KartResmi(x, g, p) }
                    SahneYazisi(ad, 22.sp, Modifier.padding(top = 9.dp), buyuk = false, enKucuk = .6f)
                }
            }
        }
    }
}

@Composable
private fun KartResmi(x: Gorunum, g: PanoGirdisi, p: PanoAni) = when (x) {
    Gorunum.GOK -> Kucuk(vakitSahnesi(AnlikSahne.gok(p.durum, p.simdi)).kaynak)
    Gorunum.AYET -> Kucuk(R.drawable.sahne_yatsi)
    Gorunum.DUNYA -> Dunya(g.il, p.simdi)
    Gorunum.SADE -> Row(Modifier.fillMaxSize().padding(14.dp), horizontalArrangement = Arrangement.spacedBy(14.dp)) {
        SahneYazisi(Bicim.saat(p.simdi, p.bolge).yerelRakam(), 30.sp, Modifier.weight(1.1f).padding(top = 18.dp))
        Column(Modifier.weight(1f).fillMaxSize(), verticalArrangement = Arrangement.spacedBy(4.dp)) {
            repeat(6) { i -> Box(Modifier.weight(1f).fillMaxWidth().background(if (i == p.durum.aktif.ordinal) Renkler.birincil else Renkler.sinir, RoundedCornerShape(3.dp))) }
        }
    }
}

@Composable
private fun Kucuk(id: Int) {
    resim(id, 4)?.let { Image(it, null, Modifier.fillMaxSize().yonluAyna(), contentScale = ContentScale.Crop) }
}
