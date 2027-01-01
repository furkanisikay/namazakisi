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
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.ui.Modifier
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.focus.focusRequester
import androidx.compose.ui.graphics.Color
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
import com.furkanisikay.namazakisi.tv.cekirdek.Bicim
import com.furkanisikay.namazakisi.tv.cekirdek.Il
import com.furkanisikay.namazakisi.tv.cekirdek.VakitHesabi
import java.time.Instant
import java.time.ZoneId

class Dugme(val metin: String, val ikon: Int?, val onClick: () -> Unit)

/** Tek soruluk ekran: sahne, büyük cümle, bir satır açıklama, düğmeler (ilki önerilen; [esit] ise hiçbiri öne çıkmaz). */
@OptIn(ExperimentalLayoutApi::class)
@Composable
fun SoruSahnesi(sahne: SahneTarifi, baslik: String, alt: String?, dugmeler: List<Dugme>, onGeri: (() -> Unit)?, esit: Boolean = false, ust: String? = null) {
    if (onGeri != null) BackHandler(onBack = onGeri)
    val simdi = remember { Saat.simdi() }
    val odak = remember { FocusRequester() }
    IlkOdak(odak, baslik, dugmeler.size)
    Box(Modifier.fillMaxSize()) {
        Sahne(sahne, simdi)
        Column(
            Modifier
                .fillMaxSize()
                .yaziPerdesi(1f, LocalLayoutDirection.current == LayoutDirection.Rtl)
                .padding(start = 56.dp, top = 84.dp, end = 56.dp, bottom = 35.dp),
        ) {
            Column(Modifier.weight(1f).padding(bottom = 16.dp).semantics { liveRegion = LiveRegionMode.Polite }) {
                if (ust != null) SahneYazisi(ust, 30.sp, Modifier.widthIn(max = 370.dp), satir = 2, renk = Color(0xFFFFD98A), agirlik = FontWeight.Medium, buyuk = false, enKucuk = .7f)
                SahneYazisi(baslik, 66.sp, Modifier.weight(1f, fill = false).widthIn(max = 540.dp), satir = 3)
                if (alt != null) {
                    Spacer(Modifier.height(14.dp))
                    SahneYazisi(alt, 28.sp, Modifier.widthIn(max = 440.dp), satir = 5, agirlik = FontWeight.Medium, buyuk = false, enKucuk = .7f)
                }
            }
            FlowRow(horizontalArrangement = Arrangement.spacedBy(14.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                dugmeler.forEachIndexed { i, d ->
                    SahneDugmesi(d.metin, d.ikon, d.onClick, if (i == 0) Modifier.focusRequester(odak) else Modifier, ana = i == 0 && !esit)
                }
            }
        }
    }
}

/** Bu konumda bugünlerde vakit oluşuyor mu (`VakitHesabi.olusuyor`); gün değişince yeniden bakılır. */
@Composable
fun vakitOlusuyor(il: Il): Boolean {
    val simdi by simdiyiIzle()
    val bugun = Instant.ofEpochMilli(simdi).atZone(ZoneId.systemDefault()).toLocalDate()
    return remember(il, bugun) { VakitHesabi.olusuyor(il, bugun) }
}

/** Güneşin doğmadığı ya da batmadığı günlerde panonun yerine: şehir, saat, tarih ve başka konum yolları. */
@Composable
fun VakitYokEkrani(il: Il, dugmeler: List<Dugme>) {
    val simdi by simdiyiIzle()
    val bolge = ZoneId.systemDefault()
    val tarih = Bicim.tarih(Instant.ofEpochMilli(simdi).atZone(bolge).toLocalDate(), stringResource(R.string.dil_kodu))
    SoruSahnesi(
        SahneTarifi(R.drawable.sahne_yatsi), stringResource(R.string.vakit_olusmuyor),
        "${il.ad}\n${Bicim.saat(simdi, bolge).yerelRakam()}\n${tarih.yerelRakam()}", dugmeler, onGeri = null,
    )
}
