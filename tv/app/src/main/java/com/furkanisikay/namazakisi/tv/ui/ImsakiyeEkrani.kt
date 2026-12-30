package com.furkanisikay.namazakisi.tv.ui

import androidx.activity.compose.BackHandler
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.focusable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicText
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.focus.focusRequester
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.input.key.Key
import androidx.compose.ui.input.key.KeyEventType
import androidx.compose.ui.input.key.key
import androidx.compose.ui.input.key.onPreviewKeyEvent
import androidx.compose.ui.input.key.type
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.LiveRegionMode
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.liveRegion
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.furkanisikay.namazakisi.tv.R
import com.furkanisikay.namazakisi.tv.cekirdek.Bicim
import com.furkanisikay.namazakisi.tv.cekirdek.Vakit
import com.furkanisikay.namazakisi.tv.cekirdek.VakitHesabi
import com.furkanisikay.namazakisi.tv.cekirdek.tvDili
import java.time.Instant
import java.time.LocalDate
import java.time.ZoneId

private class ImsakiyeGunu(val gun: LocalDate, val imsak: String, val iftar: String)

/** Ramazan'ın 27. gecesi: 26. günün akşamı. */
private const val KADIR = 25

/** Buzdolabındaki imsakiyenin televizyondaki hâli: bütün ay tek ekranda, sağda seçili gün. */
@Composable
fun ImsakiyeEkrani(g: PanoGirdisi, onGeri: () -> Unit) {
    BackHandler(onBack = onGeri)
    val dil = stringResource(R.string.dil_kodu)
    val simdi = remember { Saat.simdi() }
    val bolge = ZoneId.systemDefault()
    val bugun = Instant.ofEpochMilli(simdi).atZone(bolge).toLocalDate()
    val aralik = g.imsakiye(bugun) ?: return
    val gunler = remember(g.il, aralik) {
        generateSequence(aralik.start) { it.plusDays(1) }.takeWhile { it <= aralik.endInclusive }.map {
            val v = VakitHesabi.hesapla(g.il.lat, g.il.lng, it, g.il.hesap)
            ImsakiyeGunu(it, Bicim.saat(v.imsak, bolge), Bicim.saat(v.aksam, bolge))
        }.toList()
    }
    var secili by remember { mutableIntStateOf(gunler.indexOfFirst { it.gun == bugun }.coerceAtLeast(0)) }
    // Son hücre bayramdır.
    val satir = (gunler.size + 3) / 3
    val sagdanSola = LocalLayoutDirection.current == LayoutDirection.Rtl
    val odak = remember { FocusRequester() }
    IlkOdak(odak)
    val s = gunler[secili]
    val gunAdi = stringResource(R.string.imsakiye_gun, secili + 1).yerelRakam()
    val tarih = Bicim.tarih(s.gun, dil).yerelRakam()
    val imsakAdi = Vakit.IMSAK.ad(dil)
    val iftarAdi = stringResource(R.string.imsakiye_iftar)
    val kadirAdi = stringResource(R.string.imsakiye_kadir)
    val kadir = kadirAdi.takeIf { secili == KADIR }

    Box(Modifier.fillMaxSize()) {
        Sahne(SahneTarifi(R.drawable.sahne_sahur), simdi)
        Row(
            Modifier
                .fillMaxSize()
                .background(Color(0xB8060A1C))
                .onPreviewKeyEvent { e ->
                    val adim = when (e.key) {
                        Key.DirectionDown -> 1
                        Key.DirectionUp -> -1
                        Key.DirectionRight -> if (sagdanSola) -satir else satir
                        Key.DirectionLeft -> if (sagdanSola) satir else -satir
                        else -> return@onPreviewKeyEvent false
                    }
                    if (e.type == KeyEventType.KeyDown) secili = (secili + adim).coerceIn(gunler.indices)
                    true
                }
                .focusRequester(odak)
                .focusable()
                .clearAndSetSemantics {
                    liveRegion = LiveRegionMode.Polite
                    contentDescription = listOfNotNull(gunAdi, tarih, kadir, "$imsakAdi ${s.imsak}", "$iftarAdi ${s.iftar}").joinToString()
                }
                .padding(start = 40.dp, top = 30.dp, end = 48.dp, bottom = 30.dp),
            horizontalArrangement = Arrangement.spacedBy(20.dp),
        ) {
            Row(Modifier.weight(1f).fillMaxHeight(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                for (k in 0 until 3) {
                    Column(Modifier.weight(1f).fillMaxHeight(), verticalArrangement = Arrangement.spacedBy(3.dp)) {
                        Row(Modifier.fillMaxWidth().height(26.dp).padding(horizontal = 8.dp)) {
                            Spacer(Modifier.weight(1f))
                            SahneYazisi(imsakAdi, 17.sp, Modifier.width(SAAT_ENI).padding(end = 6.dp), renk = SOLUK, buyuk = false, enKucuk = .5f)
                            SahneYazisi(iftarAdi, 17.sp, Modifier.width(SAAT_ENI), renk = SOLUK, buyuk = false, enKucuk = .5f)
                        }
                        for (r in 0 until satir) {
                            val i = k * satir + r
                            val yer = Modifier.weight(1f).fillMaxWidth()
                            when {
                                i < gunler.size -> Hucre(i, gunler[i], dil, secili = i == secili, bugun = gunler[i].gun == bugun, gecti = gunler[i].gun < bugun, yer)
                                i == gunler.size -> Box(yer.padding(horizontal = 10.dp), contentAlignment = Alignment.CenterStart) {
                                    SahneYazisi("${stringResource(R.string.imsakiye_bayram)} ${kisaTarih(aralik.endInclusive.plusDays(1), dil)}".yerelRakam(), 19.sp, renk = ALTIN, buyuk = false, enKucuk = .5f)
                                }
                                else -> Spacer(yer)
                            }
                        }
                    }
                }
            }
            Column(Modifier.width(200.dp).fillMaxHeight()) {
                SahneYazisi(g.il.ad, 22.sp, buyuk = false, enKucuk = .7f)
                Spacer(Modifier.height(14.dp))
                SahneYazisi(gunAdi, 46.sp, satir = 2)
                SahneYazisi(tarih, 21.sp, satir = 2, buyuk = false, enKucuk = .7f)
                Box(Modifier.height(40.dp), contentAlignment = Alignment.CenterStart) {
                    // Listedeki altın satırın adı: her zaman tarihiyle yazar.
                    if (gunler.size > KADIR) SahneYazisi(kadir ?: "$kadirAdi, ${kisaTarih(gunler[KADIR].gun, dil)}".yerelRakam(), if (kadir != null) 25.sp else 19.sp, renk = ALTIN, buyuk = false, enKucuk = .6f)
                }
                for ((ad, saat) in listOf(imsakAdi to s.imsak, iftarAdi to s.iftar)) {
                    Spacer(Modifier.height(10.dp))
                    SahneYazisi(ad, 24.sp, renk = SOLUK, buyuk = false)
                    SahneYazisi(saat.yerelRakam(), 72.sp)
                }
            }
        }
    }
}

private fun kisaTarih(gun: LocalDate, dil: String) = "${gun.dayOfMonth} ${tvDili(dil).aylar[gun.monthValue - 1]}"

@Composable
private fun Hucre(i: Int, g: ImsakiyeGunu, dil: String, secili: Boolean, bugun: Boolean, gecti: Boolean, modifier: Modifier) {
    val renk = when { secili -> ODAK_YAZISI; i == KADIR -> ALTIN; gecti -> SOLUK; else -> Color.White }
    val sekil = RoundedCornerShape(9.dp)
    Row(
        modifier
            .background(if (secili) Color.White else Color(0x14FFFFFF), sekil)
            .then(if (bugun) Modifier.border(2.dp, ALTIN, sekil) else Modifier)
            .padding(horizontal = 8.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        // Saatler ölçülmeden yazılır: otuz günün hepsi zayıf televizyonda da hemen çizilsin.
        val yazi = sahneYazisi("0", 18.sp, buyuk = false, golge = false).copy(color = renk)
        BasicText("${i + 1}".yerelRakam(), Modifier.width(30.dp), yazi, maxLines = 1, softWrap = false)
        SahneYazisi(kisaTarih(g.gun, dil).yerelRakam(), 16.sp, Modifier.weight(1f).padding(end = 6.dp), renk = renk.copy(alpha = .8f), buyuk = false, enKucuk = .5f)
        BasicText(g.imsak.yerelRakam(), Modifier.width(SAAT_ENI), yazi, maxLines = 1, softWrap = false)
        BasicText(g.iftar.yerelRakam(), Modifier.width(SAAT_ENI), yazi, maxLines = 1, softWrap = false)
    }
}

private val SAAT_ENI = 52.dp
private val ALTIN = Color(0xFFFFD98A)
private val SOLUK = Color(0x9EFFFFFF)
