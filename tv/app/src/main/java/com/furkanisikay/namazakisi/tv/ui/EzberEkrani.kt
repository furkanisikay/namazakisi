package com.furkanisikay.namazakisi.tv.ui

import android.content.Context
import android.os.SystemClock
import androidx.activity.compose.BackHandler
import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.LinearEasing
import androidx.compose.animation.core.tween
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.key
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.produceState
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.focus.focusRequester
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalView
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.AnnotatedString
import androidx.compose.ui.text.SpanStyle
import androidx.compose.ui.text.buildAnnotatedString
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.withStyle
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.compose.LifecycleEventEffect
import androidx.tv.material3.ClickableSurfaceDefaults
import androidx.tv.material3.LocalContentColor
import androidx.tv.material3.Surface
import com.furkanisikay.namazakisi.tv.R
import com.furkanisikay.namazakisi.tv.cekirdek.EvDurumu
import com.furkanisikay.namazakisi.tv.cekirdek.EzberSuresi
import com.furkanisikay.namazakisi.tv.cekirdek.Vakit
import com.furkanisikay.namazakisi.tv.cekirdek.mealAc
import com.furkanisikay.namazakisi.tv.cekirdek.sozcukler
import com.furkanisikay.namazakisi.tv.veri.OkumaDeposu
import com.furkanisikay.namazakisi.tv.veri.RehberSesi
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import org.json.JSONObject

/**
 * Ailece sûre ezberi. Hafız bir âyet okur, sonra aynı süre kadar ailenin sırasıdır. Sûre üç kez
 * döner: bakarak, sözcüklerin yarısı gizli, hepsi gizli. Kumandaya dokunmadan akar.
 */
@Composable
fun EzberEkrani(onGeri: () -> Unit) {
    val sureler = OkumaDeposu.al(LocalContext.current).sureler
    var secilen by remember { mutableStateOf<Int?>(null) }
    val s = secilen
    if (s == null) SureSecimi(sureler, { secilen = it }, onGeri)
    else key(s) { EzberCalisma(sureler[s], sonraki = { secilen = (s + 1) % sureler.size }, onGeri = { secilen = null }) }
}

@Composable
private fun SureSecimi(sureler: List<EzberSuresi>, onSec: (Int) -> Unit, onGeri: () -> Unit) {
    BackHandler(onBack = onGeri)
    val dil = stringResource(R.string.dil_kodu)
    val odak = remember { FocusRequester() }
    IlkOdak(odak)
    Box(Modifier.fillMaxSize()) {
        Oda(Vakit.YATSI, 1f)
        Column(Modifier.fillMaxSize().background(Color(0x94060A1C)).padding(start = 56.dp, top = 60.dp, end = 56.dp, bottom = 48.dp)) {
            SahneYazisi(stringResource(R.string.ezber), 60.sp)
            Spacer(Modifier.height(26.dp))
            for (r in sureler.indices.chunked(3)) Row(Modifier.weight(1f).padding(bottom = 14.dp), horizontalArrangement = Arrangement.spacedBy(14.dp)) {
                for (i in r) Surface(
                    onClick = { onSec(i) },
                    shape = ClickableSurfaceDefaults.shape(RoundedCornerShape(24.dp)),
                    colors = ClickableSurfaceDefaults.colors(
                        containerColor = Color(0x940C1426), contentColor = Color.White, focusedContainerColor = Color.White, focusedContentColor = ODAK_YAZISI,
                    ),
                    scale = ClickableSurfaceDefaults.scale(focusedScale = 1.03f),
                    modifier = Modifier.weight(1f).then(if (i == 0) Modifier.focusRequester(odak) else Modifier),
                ) {
                    val renk = LocalContentColor.current
                    Column(Modifier.fillMaxSize().padding(horizontal = 24.dp, vertical = 14.dp), verticalArrangement = Arrangement.Center) {
                        SahneYazisi(sureler[i].ad.ar, 28.sp, renk = renk.copy(alpha = .7f), agirlik = FontWeight.Normal, buyuk = false)
                        SahneYazisi(sureler[i].baslik(dil), 36.sp, renk = renk)
                        // Âyet sayısı, sayı okunmadan da görünsün.
                        Row(Modifier.padding(top = 8.dp), horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                            repeat(sureler[i].ayetler.size) { Box(Modifier.size(8.dp).background(renk.copy(alpha = .55f), CircleShape)) }
                        }
                    }
                }
            }
        }
    }
}

/** Bakarak, yarısı gizli, hepsi gizli. */
private const val TUR_SAYISI = 3
private const val EN_KISA_SIRA_MS = 3500L

@Composable
private fun EzberCalisma(s: EzberSuresi, sonraki: () -> Unit, onGeri: () -> Unit) {
    BackHandler(onBack = onGeri)
    val baglam = LocalContext.current
    val dil = stringResource(R.string.dil_kodu)
    val gorunum = LocalView.current
    val ses = remember { RehberSesi(baglam, dil) }
    DisposableEffect(Unit) {
        gorunum.keepScreenOn = true
        ses.hazirla(s.ayetler.indices.map { "${s.no}:${it + 1}" })
        onDispose { gorunum.keepScreenOn = false; ses.kapat() }
    }
    var tur by remember { mutableIntStateOf(0) }
    var i by remember { mutableIntStateOf(0) }
    var duruyor by remember { mutableStateOf(false) }
    var bizde by remember { mutableStateOf(false) }
    var hata by remember { mutableStateOf(false) }
    val dolum = remember { Animatable(0f) }
    LifecycleEventEffect(Lifecycle.Event.ON_STOP) { duruyor = true }
    fun git(adim: Int) {
        val yeni = tur * s.ayetler.size + i + adim
        if (yeni < 0) return
        tur = yeni / s.ayetler.size
        i = yeni % s.ayetler.size
    }
    LaunchedEffect(tur, i, duruyor, hata) {
        if (duruyor || hata || tur >= TUR_SAYISI) return@LaunchedEffect
        bizde = false
        dolum.snapTo(0f)
        var bas = SystemClock.elapsedRealtime()
        val sonuc = ses.calVeBekle("${s.no}:${i + 1}") { bas = SystemClock.elapsedRealtime() }
        if (sonuc == RehberSesi.DURDU) { duruyor = true; return@LaunchedEffect }
        if (sonuc != RehberSesi.BITTI) { hata = true; return@LaunchedEffect }
        bizde = true
        dolum.animateTo(1f, tween(((SystemClock.elapsedRealtime() - bas) * 11 / 10).coerceAtLeast(EN_KISA_SIRA_MS).toInt(), easing = LinearEasing))
        git(1)
    }
    val ad = s.baslik(dil)
    if (hata) return SoruSahnesi(
        vakitSahnesi(Vakit.YATSI), soz("hutbe.inmedi"), null,
        listOf(Dugme(soz("ortak.tekrarDeneyin"), R.drawable.ic_ses) { hata = false }, Dugme(soz("genel.ortak.kapat"), null, onGeri)), onGeri = onGeri, ust = ad,
    )
    if (tur >= TUR_SAYISI) return SoruSahnesi(
        vakitSahnesi(Vakit.YATSI), EvDurumu.kabulDuasi(dil), null,
        listOf(
            Dugme(soz("gununAyeti.sayfa.sonraki"), R.drawable.ic_ezber, sonraki),
            Dugme(soz("ortak.tekrarDeneyin"), null) { i = 0; tur = 0 },
            Dugme(soz("genel.ortak.kapat"), null, onGeri),
        ),
        onGeri = onGeri, ust = ad,
    )
    val meal by produceState<JSONObject?>(null) { value = withContext(Dispatchers.IO) { mealOku(baglam, dil) } }
    Box(
        Modifier.fillMaxSize().kumanda { t ->
            when (t) {
                Yon.TAMAM -> duruyor = !duruyor
                Yon.ONCEKI, Yon.YUKARI -> git(-1)
                Yon.SONRAKI, Yon.ASAGI -> git(1)
            }
            true
        },
    ) {
        Oda(Vakit.YATSI, 1f)
        Column(Modifier.fillMaxSize().background(Color(0xA3060A1C)).padding(start = 64.dp, top = 40.dp, end = 64.dp, bottom = 32.dp)) {
            Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(22.dp)) {
                SahneYazisi(ad, 28.sp)
                for (k in 0 until TUR_SAYISI) Box(Modifier.size(if (k == tur) 34.dp else 14.dp, 14.dp).background(if (k <= tur) ALTIN else Color(0x4DFFFFFF), CircleShape))
            }
            val ayet = s.ayetler[i]
            key(tur, i) {
                Column(Modifier.weight(1f).belir(), verticalArrangement = Arrangement.Center) {
                    SahneYazisi(ayet.ar, 70.sp, Modifier.weight(1f, fill = false), satir = 3, agirlik = FontWeight.Normal, buyuk = false, hiza = TextAlign.Right, susle = { gizle(it, tur) })
                    ayet.okunus(dil)?.let { SahneYazisi(it, 32.sp, Modifier.padding(top = 10.dp), satir = 2, renk = ALTIN, buyuk = false, susle = { m -> gizle(m, tur) }) }
                    if (tur == 0) meal?.getJSONObject("ayetler")?.optString("${s.no}:${i + 1}")?.takeIf { it.isNotBlank() && !(dil == "tr" && it.startsWith("Bismill")) }?.let {
                        SahneYazisi(it, 26.sp, Modifier.padding(top = 10.dp).widthIn(max = 780.dp), satir = 2, agirlik = FontWeight.Medium, buyuk = false)
                    }
                }
            }
            // Kaynağın gösterilmesi mealin kullanım şartıdır.
            if (tur == 0) meal?.optString("baslik")?.let { SahneYazisi(it, 14.sp, Modifier.padding(bottom = 8.dp), renk = SOLUK, agirlik = FontWeight.Normal, buyuk = false) }
            Row(Modifier.fillMaxWidth().height(44.dp), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(18.dp)) {
                Ikon(if (duruyor) R.drawable.ic_durdur else if (bizde) R.drawable.ic_birlikte else R.drawable.ic_ses, if (bizde) ALTIN else Color.White, 30.dp)
                SahneYazisi(stringResource(if (bizde) R.string.ezber_sira else R.string.ezber_hafiz), 30.sp, renk = if (bizde) ALTIN else Color.White)
                Yol(if (bizde) dolum.value else 0f, Modifier.weight(1f))
                SahneYazisi("OK  ${soz(if (duruyor) "rehber.sayfa.dugme.oynat" else "rehber.sayfa.dugme.durdur")}", 19.sp, renk = SOLUK, buyuk = false)
            }
        }
    }
}

/** İkinci turda sözcüklerin biri görünür biri silinir, üçüncü turda hepsi silinir; yerleri belli kalır. */
private fun gizle(metin: String, tur: Int): AnnotatedString = if (tur == 0) AnnotatedString(metin) else buildAnnotatedString {
    sozcukler(metin).forEachIndexed { k, sozcuk ->
        if (tur == 1 && k % 2 == 0) append(sozcuk) else withStyle(SpanStyle(Color.White.copy(alpha = .16f), shadow = null)) { append(sozcuk) }
    }
}

private fun mealOku(baglam: Context, dil: String): JSONObject? = mealAc(baglam.assets.open("rehber/ayetler.bin").bufferedReader().use { it.readText() }, dil)
