package com.furkanisikay.namazakisi.tv.ui

import androidx.activity.compose.BackHandler
import androidx.compose.foundation.background
import androidx.compose.foundation.border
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
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicText
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.LiveRegionMode
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.liveRegion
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
private const val GORUNEN = 8
private const val HAFTA = 7

/** Seçili gün solda büyük, çevresindeki günler sağda: koltuktan okunan boyda. Yukarı aşağı gün, sol sağ hafta, OK bugün. */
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
    val bugunku = gunler.indexOfFirst { it.gun == bugun }.coerceAtLeast(0)
    var secili by remember { mutableIntStateOf(bugunku) }
    val s = gunler[secili]
    val gunAdi = stringResource(R.string.imsakiye_gun, secili + 1).yerelRakam()
    val tarih = Bicim.tarih(s.gun, dil).yerelRakam()
    val imsakAdi = Vakit.IMSAK.ad(dil)
    val iftarAdi = stringResource(R.string.imsakiye_iftar)
    val kadir = stringResource(R.string.imsakiye_kadir)

    Box(Modifier.fillMaxSize()) {
        Sahne(SahneTarifi(R.drawable.sahne_sahur), simdi)
        Row(
            Modifier
                .fillMaxSize()
                .background(Color(0xB8060A1C))
                .kumanda { t ->
                    secili = when (t) {
                        Yon.YUKARI -> secili - 1
                        Yon.ASAGI -> secili + 1
                        Yon.ONCEKI -> secili - HAFTA
                        Yon.SONRAKI -> secili + HAFTA
                        Yon.TAMAM -> bugunku
                    }.coerceIn(gunler.indices)
                    true
                }
                .clearAndSetSemantics {
                    liveRegion = LiveRegionMode.Polite
                    contentDescription = listOfNotNull(gunAdi, tarih, kadir.takeIf { secili == KADIR }, "$imsakAdi ${s.imsak}", "$iftarAdi ${s.iftar}").joinToString()
                }
                .padding(start = 56.dp, top = 32.dp, end = 56.dp, bottom = 32.dp),
        ) {
            Column(Modifier.width(344.dp).fillMaxHeight().padding(end = 32.dp)) {
                SahneYazisi(g.il.ad, 22.sp, buyuk = false, enKucuk = .7f)
                Spacer(Modifier.height(10.dp))
                SahneYazisi(gunAdi, 54.sp, satir = 2)
                SahneYazisi(tarih, 25.sp, satir = 2, buyuk = false, enKucuk = .7f)
                SahneYazisi(if (secili == KADIR) kadir else "", 25.sp, renk = ALTIN, buyuk = false, enKucuk = .6f)
                Spacer(Modifier.weight(1f))
                for ((ad, saat) in listOf(imsakAdi to s.imsak, iftarAdi to s.iftar)) {
                    SahneYazisi(ad, 27.sp, renk = SOLUK, buyuk = false)
                    SahneYazisi(saat.yerelRakam(), 92.sp)
                }
            }
            Column(Modifier.weight(1f).fillMaxHeight(), verticalArrangement = Arrangement.spacedBy(4.dp)) {
                Row(Modifier.fillMaxWidth().height(28.dp).padding(horizontal = 16.dp)) {
                    Spacer(Modifier.weight(1f))
                    SahneYazisi(imsakAdi, 20.sp, Modifier.width(SAAT_ENI).padding(end = 6.dp), renk = SOLUK, buyuk = false, enKucuk = .5f)
                    SahneYazisi(iftarAdi, 20.sp, Modifier.width(SAAT_ENI), renk = SOLUK, buyuk = false, enKucuk = .5f)
                }
                // Son satır bayramdır.
                val bas = (secili - GORUNEN / 2 + 1).coerceIn(0, gunler.size + 1 - GORUNEN)
                for (i in bas until bas + GORUNEN) {
                    val yer = Modifier.weight(1f).fillMaxWidth()
                    if (i < gunler.size) Satir(i, gunler[i], dil, kadir, secili = i == secili, bugun = i == bugunku && gunler[i].gun == bugun, gecti = gunler[i].gun < bugun, yer)
                    else Box(yer.padding(horizontal = 16.dp), contentAlignment = Alignment.CenterStart) {
                        SahneYazisi("${stringResource(R.string.imsakiye_bayram)}, ${kisaTarih(aralik.endInclusive.plusDays(1), dil)}".yerelRakam(), 27.sp, renk = ALTIN, buyuk = false, enKucuk = .5f)
                    }
                }
            }
            // Ayın neresinde olunduğu.
            Column(Modifier.padding(start = 14.dp, top = 32.dp).width(5.dp).fillMaxHeight().background(Color(0x33FFFFFF), CircleShape)) {
                if (secili > 0) Spacer(Modifier.weight(secili.toFloat()))
                Box(Modifier.width(5.dp).weight(4f).background(ALTIN, CircleShape))
                if (secili < gunler.lastIndex) Spacer(Modifier.weight((gunler.lastIndex - secili).toFloat()))
            }
        }
    }
}

private fun kisaTarih(gun: LocalDate, dil: String) = "${gun.dayOfMonth} ${tvDili(dil).aylar[gun.monthValue - 1]}"

@Composable
private fun Satir(i: Int, g: ImsakiyeGunu, dil: String, kadir: String, secili: Boolean, bugun: Boolean, gecti: Boolean, modifier: Modifier) {
    val renk = when { secili -> ODAK_YAZISI; i == KADIR -> ALTIN; gecti -> SOLUK; else -> Color.White }
    val sekil = RoundedCornerShape(14.dp)
    Row(
        modifier
            .background(if (secili) Color.White else Color(0x14FFFFFF), sekil)
            .then(if (bugun) Modifier.border(2.dp, ALTIN, sekil) else Modifier)
            .padding(horizontal = 16.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        val yazi = sahneYazisi("0", 28.sp, buyuk = false, golge = false).copy(color = renk)
        BasicText("${i + 1}".yerelRakam(), Modifier.width(44.dp), yazi, maxLines = 1, softWrap = false)
        SahneYazisi(
            (kisaTarih(g.gun, dil) + if (i == KADIR) ", $kadir" else "").yerelRakam(), 24.sp, Modifier.weight(1f).padding(end = 8.dp),
            renk = renk.copy(alpha = .85f), buyuk = false, enKucuk = .5f,
        )
        BasicText(g.imsak.yerelRakam(), Modifier.width(SAAT_ENI), yazi, maxLines = 1, softWrap = false)
        BasicText(g.iftar.yerelRakam(), Modifier.width(SAAT_ENI), yazi, maxLines = 1, softWrap = false)
    }
}

private val SAAT_ENI = 86.dp
