package com.furkanisikay.namazakisi.tv.ui

import androidx.activity.compose.BackHandler
import androidx.compose.animation.core.LinearEasing
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.tween
import androidx.compose.foundation.background
import androidx.compose.foundation.focusable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableLongStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.focus.focusRequester
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.input.key.Key
import androidx.compose.ui.input.key.KeyEventType
import androidx.compose.ui.input.key.key
import androidx.compose.ui.input.key.onPreviewKeyEvent
import androidx.compose.ui.input.key.type
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.LiveRegionMode
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.liveRegion
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.tv.material3.ClickableSurfaceDefaults
import androidx.tv.material3.LocalContentColor
import androidx.tv.material3.Surface
import androidx.tv.material3.Text
import com.furkanisikay.namazakisi.tv.R
import com.furkanisikay.namazakisi.tv.cekirdek.Bicim
import com.furkanisikay.namazakisi.tv.cekirdek.Birlikte
import com.furkanisikay.namazakisi.tv.cekirdek.EvDurumu
import com.furkanisikay.namazakisi.tv.cekirdek.Kaydirma
import com.furkanisikay.namazakisi.tv.cekirdek.Vakit
import com.furkanisikay.namazakisi.tv.cekirdek.tvDili
import kotlinx.coroutines.delay
import java.time.ZoneId

private const val TESBIH_SONU = 99
private const val TESBIH_ARASI_MS = 1100L

/** Kendi sayan bu kadar durursa sayım sürer: yanlışlıkla basılan tuş ekranı açık bırakmasın. */
private const val ELLE_BEKLEME_MS = 20_000L
private val ONAY = setOf(Key.DirectionCenter, Key.Enter, Key.NumPadEnter)

private enum class BirlikteAsamasi { SOR, SAY, HAYDI, NAMAZ, DUA, TESBIHAT }

/**
 * "Birlikte kılalım": ev halkı için geri sayım. Süre ilerledikçe seccadeler sırayla serilir,
 * bitince ekran "Haydi namaza" deyip kararır; namaz boyunca yalnız loş saat durur. Kim kıldı
 * sorulmaz; namaz bitince [onKilindi] ile yalnız vakit bildirilir, bağlı telefonlar kendi sahibine
 * sorar. [istenenDk]: telefondan ya da saatten başlatıldı, süre sorulmaz. [vakitBitisMs]: vakte
 * sığmayan süre sunulmaz, hiçbiri sığmazsa sormadan "Haydi namaza" denir.
 */
@Composable
fun BirlikteEkrani(vakit: Vakit, vakitBitisMs: Long, sehir: String, istenenDk: Int?, onKilindi: () -> Unit, onBitti: () -> Unit) {
    BackHandler(onBack = onBitti)
    val dil = stringResource(R.string.dil_kodu)
    val simdi by simdiyiIzle()
    val sure = remember { istenenDk?.let { Birlikte.sigdir(it, Saat.simdi(), vakitBitisMs) } }
    var asama by remember { mutableStateOf(if (sure == null) BirlikteAsamasi.SOR else if (sure == 0) BirlikteAsamasi.HAYDI else BirlikteAsamasi.SAY) }
    var baslangic by remember { mutableLongStateOf(Saat.simdi()) }
    var hedef by remember { mutableLongStateOf(baslangic + (sure ?: 0) * 60_000L) }
    val kok = remember { FocusRequester() }

    val sureler = Birlikte.sureler(simdi, vakitBitisMs)
    LaunchedEffect(sureler.isEmpty()) { if (sureler.isEmpty() && asama == BirlikteAsamasi.SOR) asama = BirlikteAsamasi.HAYDI }

    // Namazdan sonra tesbihat: kendiliğinden ilerler, OK'a basan kendi sayar. Ses yok.
    var tesbih by remember { mutableIntStateOf(0) }
    var elle by remember { mutableStateOf(false) }
    LaunchedEffect(tesbih == TESBIH_SONU) { if (tesbih == TESBIH_SONU) { delay(3000); onBitti() } }

    LaunchedEffect(asama) {
        if (asama != BirlikteAsamasi.SOR) kok.dene()
        when (asama) {
            BirlikteAsamasi.SAY -> {
                delay((hedef - Saat.simdi()).coerceAtLeast(0))
                asama = BirlikteAsamasi.HAYDI
            }
            BirlikteAsamasi.HAYDI -> { delay(3200); asama = BirlikteAsamasi.NAMAZ }
            BirlikteAsamasi.NAMAZ -> { delay(Birlikte.NAMAZ_MS); asama = BirlikteAsamasi.DUA }
            BirlikteAsamasi.DUA -> { onKilindi(); delay(5000); asama = BirlikteAsamasi.TESBIHAT }
            BirlikteAsamasi.TESBIHAT, BirlikteAsamasi.SOR -> Unit
        }
    }
    LaunchedEffect(asama, tesbih) {
        if (asama == BirlikteAsamasi.TESBIHAT && tesbih < TESBIH_SONU) {
            delay(if (elle) ELLE_BEKLEME_MS else TESBIH_ARASI_MS)
            elle = false
            tesbih++
        }
    }

    val ilerleme = when (asama) {
        BirlikteAsamasi.SOR -> 0f
        BirlikteAsamasi.SAY -> Bicim.ilerleme(baslangic, hedef, simdi)
        else -> 1f
    }
    val serilme by animateFloatAsState(ilerleme, tween(if (hareketAzaltilmis()) 0 else 1000, easing = LinearEasing), label = "seccade")
    val karart by animateFloatAsState(
        when (asama) { BirlikteAsamasi.NAMAZ -> .8f; BirlikteAsamasi.DUA -> .35f; BirlikteAsamasi.TESBIHAT -> .72f; else -> 0f }, tween(1400), label = "karart",
    )
    Box(
        Modifier
            .fillMaxSize()
            .onPreviewKeyEvent { e ->
                // Namaz hâlinde herhangi bir tuş duaya geçer; geri tuşu ana ekrana döner.
                if (asama == BirlikteAsamasi.NAMAZ && e.type == KeyEventType.KeyDown && e.nativeKeyEvent.keyCode != android.view.KeyEvent.KEYCODE_BACK) {
                    asama = BirlikteAsamasi.DUA
                    true
                } else if (asama == BirlikteAsamasi.TESBIHAT && e.key in ONAY) {
                    if (e.type == KeyEventType.KeyDown && e.nativeKeyEvent.repeatCount == 0) {
                        elle = true
                        if (tesbih < TESBIH_SONU) tesbih++
                    }
                    true
                } else {
                    false
                }
            }
            .focusRequester(kok)
            .focusable(),
    ) {
        Oda(vakit, serilme)
        Box(Modifier.fillMaxSize().background(Color(0xFF02040A).copy(alpha = karart)))
        val (dx, dy) = Kaydirma.ofset(simdi)
        Box(
            Modifier.fillMaxSize()
                .yaziPerdesi(0f, LocalLayoutDirection.current == LayoutDirection.Rtl)
                .graphicsLayer {
                    translationX = dx.dp.toPx()
                    translationY = dy.dp.toPx()
                },
        ) {
            val sol = Modifier.padding(start = 56.dp, end = 56.dp)
            when (asama) {
                BirlikteAsamasi.SOR -> {
                    UstSatir(sehir, Bicim.saat(simdi, ZoneId.systemDefault()))
                    Column(sol.padding(top = 74.dp)) {
                        SahneYazisi(stringResource(R.string.birlikte_kilalim), 56.sp, Modifier.widthIn(max = 560.dp))
                        SahneYazisi(stringResource(R.string.birlikte_kac_dakika), 28.sp, Modifier.widthIn(max = 480.dp), agirlik = FontWeight.Medium, buyuk = false)
                        Spacer(Modifier.height(20.dp))
                        DakikaSecimi(sureler, dil) { dk ->
                            baslangic = Saat.simdi()
                            hedef = baslangic + dk * 60_000L
                            asama = BirlikteAsamasi.SAY
                        }
                    }
                }
                BirlikteAsamasi.SAY -> {
                    UstSatir(sehir, Bicim.saat(simdi, ZoneId.systemDefault()))
                    Column(sol.padding(top = 85.dp)) {
                        SahneYazisi(stringResource(R.string.birlikte_kiliyoruz, namazAdi(vakit)), 36.sp, Modifier.widthIn(max = 400.dp), satir = 2)
                        Spacer(Modifier.height(14.dp))
                        Sayac((hedef - simdi).coerceAtLeast(0))
                    }
                }
                BirlikteAsamasi.HAYDI -> SahneYazisi(
                    stringResource(R.string.haydi_namaza), 79.sp,
                    sol.padding(top = 95.dp).belir().widthIn(max = 640.dp).semantics { liveRegion = LiveRegionMode.Assertive },
                )
                BirlikteAsamasi.NAMAZ -> SahneYazisi(
                    Bicim.saat(simdi, ZoneId.systemDefault()).yerelRakam(), 100.sp, sol.padding(top = 60.dp), renk = Color.White.copy(alpha = .6f),
                )
                BirlikteAsamasi.DUA -> SahneYazisi(
                    EvDurumu.kabulDuasi(dil), 65.sp, sol.padding(top = 95.dp).belir().widthIn(max = 560.dp), satir = 2,
                )
                BirlikteAsamasi.TESBIHAT -> Tesbihat(tesbih)
            }
        }
    }
}

@Composable
private fun DakikaSecimi(sureler: List<Int>, dil: String, onSec: (Int) -> Unit) {
    val odak = remember { FocusRequester() }
    IlkOdak(odak)
    Row(horizontalArrangement = Arrangement.spacedBy(14.dp)) {
        sureler.forEachIndexed { i, dk ->
            val sesli = tvDili(dil).dakikaSesli(dk)
            Surface(
                onClick = { onSec(dk) },
                shape = ClickableSurfaceDefaults.shape(CircleShape),
                colors = ClickableSurfaceDefaults.colors(
                    containerColor = Color(0x940C1426), contentColor = Color.White,
                    focusedContainerColor = Color.White, focusedContentColor = ODAK_YAZISI,
                ),
                scale = ClickableSurfaceDefaults.scale(focusedScale = 1.07f),
                modifier = Modifier.size(104.dp).then(if (i == 0) Modifier.focusRequester(odak) else Modifier).semantics { contentDescription = sesli },
            ) {
                Column(Modifier.fillMaxSize(), verticalArrangement = Arrangement.Center, horizontalAlignment = Alignment.CenterHorizontally) {
                    Text("$dk".yerelRakam(), fontFamily = BuyukYazi, fontSize = 46.sp, lineHeight = 46.sp, fontWeight = FontWeight.SemiBold)
                    SahneYazisi(tvDili(dil).birimDk, 22.sp, renk = LocalContentColor.current, buyuk = false, enKucuk = .6f)
                }
            }
        }
    }
}
