package com.furkanisikay.namazakisi.tv.ui

import androidx.activity.compose.BackHandler
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.tween
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.focus.focusRequester
import androidx.compose.ui.focus.onFocusChanged
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.LiveRegionMode
import androidx.compose.ui.semantics.liveRegion
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.furkanisikay.namazakisi.tv.R
import com.furkanisikay.namazakisi.tv.cekirdek.AnlikSahne
import com.furkanisikay.namazakisi.tv.cekirdek.Bicim
import com.furkanisikay.namazakisi.tv.cekirdek.Izleme
import com.furkanisikay.namazakisi.tv.cekirdek.PanoDurumu
import com.furkanisikay.namazakisi.tv.cekirdek.tvDili
import java.util.Locale

/** Çizginin boyu: en uzun süre ve biraz sonrası. */
private const val CIZGI_MS = 160 * 60_000L

/** Film açmadan önce: süre seçilir, bitince vakte ne kaldığı cümleyle ve zaman çizgisinde görünür. */
@Composable
fun IzlemeEkrani(g: PanoGirdisi, onBirlikte: (PanoDurumu) -> Unit, onGeri: () -> Unit) {
    BackHandler(onBack = onGeri)
    val dil = stringResource(R.string.dil_kodu)
    val p = panoAni(g)
    var secili by remember { mutableIntStateOf(1) }
    val odak = remember { FocusRequester() }
    val birlikteOdagi = remember { FocusRequester() }
    IlkOdak(odak)
    val sureMs = Izleme.DAKIKALAR[secili] * 60_000L
    val s = Izleme.karar(p.durum, p.simdi, Izleme.DAKIKALAR[secili])
    val ad = if (s.vakit == p.durum.aktif) namazAdi(s.vakit) else s.vakit.ad(dil)
    val kalan = Bicim.kalanDakika(s.kalanMs, dil)
    // Türkçede cümle ortasındaki vakit adı küçük harfle yazılır.
    val ortada = if (dil == "tr") ad.lowercase(Locale("tr")) else ad
    val cumle = when (s.hal) {
        Izleme.Hal.KALIYOR -> stringResource(R.string.izle_kaliyor, ortada, kalan)
        Izleme.Hal.CIKIYOR -> stringResource(R.string.izle_cikiyor, ad)
        Izleme.Hal.VAR -> stringResource(R.string.izle_var, ortada, kalan)
        Izleme.Hal.GIRIYOR -> stringResource(R.string.izle_giriyor, ad)
    }
    Box(Modifier.fillMaxSize()) {
        Sahne(vakitSahnesi(AnlikSahne.gok(p.durum, p.simdi)), p.simdi)
        Column(
            Modifier.fillMaxSize().yaziPerdesi(1f, LocalLayoutDirection.current == LayoutDirection.Rtl)
                .padding(start = 56.dp, top = 48.dp, end = 56.dp, bottom = 35.dp),
        ) {
            Column(Modifier.weight(1f).widthIn(max = 450.dp).semantics { liveRegion = LiveRegionMode.Polite }) {
                SahneYazisi(cumle.yerelRakam(), 56.sp, Modifier.weight(1f, fill = false), satir = 3)
                s.kerahatMs?.let {
                    SahneYazisi("${stringResource(R.string.pano_kerahat_vakti)} ${Bicim.saat(it, p.bolge)}".yerelRakam(), 28.sp, renk = Color(0xFFFFD98A), buyuk = false, enKucuk = .7f)
                }
            }
            ZamanCizgisi(p, sureMs, dikkat = s.once)
            Spacer(Modifier.height(24.dp))
            Row(horizontalArrangement = Arrangement.spacedBy(14.dp)) {
                Izleme.DAKIKALAR.forEachIndexed { i, dk ->
                    SahneDugmesi(
                        (if (dk < 60) tvDili(dil).dakikaSesli(dk) else tvDili(dil).saatSesli(dk / 60)).yerelRakam(), null,
                        { if (s.once) birlikteOdagi.dene() else onGeri() },
                        (if (i == secili) Modifier.focusRequester(odak) else Modifier).onFocusChanged { if (it.isFocused) secili = i },
                        ana = i == secili,
                    )
                }
                if (s.once) SahneDugmesi(stringResource(R.string.birlikte_kilalim), R.drawable.ic_birlikte, { onBirlikte(p.durum) }, Modifier.focusRequester(birlikteOdagi))
            }
        }
    }
}

@Composable
private fun ZamanCizgisi(p: PanoAni, sureMs: Long, dikkat: Boolean) {
    val dil = stringResource(R.string.dil_kodu)
    val oran by animateFloatAsState(sureMs / CIZGI_MS.toFloat(), tween(if (hareketAzaltilmis()) 0 else 450), label = "film")
    val girisler = Izleme.girisler(p.durum, p.simdi, p.simdi + CIZGI_MS)
    BoxWithConstraints(Modifier.fillMaxWidth().height(116.dp)) {
        val en = maxWidth
        Canvas(Modifier.fillMaxSize().yonluAyna()) {
            val y = 34.dp.toPx()
            val boy = 44.dp.toPx()
            val kose = CornerRadius(12.dp.toPx())
            drawRoundRect(Color(0x33FFFFFF), Offset(0f, y), Size(size.width, boy), kose)
            drawRoundRect(if (dikkat) Color(0xFFE08A3C) else Color(0xFF2F8F4E), Offset(0f, y), Size(size.width * oran, boy), kose)
            for ((_, ms) in girisler) {
                val x = size.width * (ms - p.simdi) / CIZGI_MS
                drawLine(Color(0xFFFFD98A), Offset(x, 26.dp.toPx()), Offset(x, y + boy + 6.dp.toPx()), 3.dp.toPx())
            }
        }
        Row(Modifier.fillMaxWidth(sureMs / CIZGI_MS.toFloat()).height(112.dp).padding(horizontal = 12.dp, vertical = 41.dp), horizontalArrangement = Arrangement.SpaceBetween) {
            SahneYazisi(Bicim.saat(p.simdi, p.bolge).yerelRakam(), 24.sp, buyuk = false)
            SahneYazisi(Bicim.saat(p.simdi + sureMs, p.bolge).yerelRakam(), 24.sp, buyuk = false)
        }
        // Yan yana düşen iki vakit üst üste binmesin: sırayla üstte ve altta.
        girisler.forEachIndexed { i, (v, ms) ->
            val x = (en * ((ms - p.simdi) / CIZGI_MS.toFloat()) - 8.dp).coerceIn(0.dp, en - 200.dp)
            SahneYazisi(
                "${p.durum.gorunenAd(v, dil)} ${Bicim.saat(ms, p.bolge)}".yerelRakam(), 22.sp,
                Modifier.offset(x = x, y = if (i % 2 == 0) 0.dp else 87.dp).widthIn(max = 200.dp).background(Color(0x940C1426), RoundedCornerShape(8.dp)).padding(horizontal = 8.dp), buyuk = false,
            )
        }
    }
}
