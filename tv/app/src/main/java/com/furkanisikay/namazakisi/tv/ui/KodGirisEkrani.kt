package com.furkanisikay.namazakisi.tv.ui

import com.furkanisikay.namazakisi.tv.R
import androidx.compose.ui.res.stringResource
import android.view.KeyEvent as AndroidKeyEvent
import androidx.activity.compose.BackHandler
import androidx.compose.animation.AnimatedContent
import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.FastOutSlowInEasing
import androidx.compose.animation.core.Spring
import androidx.compose.animation.core.spring
import androidx.compose.animation.core.tween
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.slideInVertically
import androidx.compose.animation.togetherWith
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.text.BasicText
import androidx.compose.foundation.text.TextAutoSize
import androidx.compose.foundation.Canvas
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
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.focus.focusRequester
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.input.key.KeyEventType
import androidx.compose.ui.input.key.onPreviewKeyEvent
import androidx.compose.ui.input.key.type
import androidx.compose.ui.input.key.nativeKeyCode
import androidx.compose.ui.input.key.key
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.semantics.LiveRegionMode
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.liveRegion
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.rememberTextMeasurer
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.Constraints
import androidx.compose.ui.unit.LayoutDirection
import com.furkanisikay.namazakisi.tv.cekirdek.Sigdirma
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.tv.material3.LocalContentColor
import androidx.tv.material3.ClickableSurfaceDefaults
import androidx.tv.material3.Surface
import androidx.tv.material3.Text
import com.furkanisikay.namazakisi.tv.cekirdek.EslemeKodu
import com.furkanisikay.namazakisi.tv.cekirdek.Il
import com.furkanisikay.namazakisi.tv.cekirdek.TvRakam
import com.furkanisikay.namazakisi.tv.veri.KonumDeposu
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch

private const val KUTU_EN = 54
private const val KUTU_ARA = 10
private const val GRUP_ARA = 24

private const val IGNE_BOYU = 150

/** Satırın merkezinden, başa yaslı iğnenin merkezine (dp). */
private const val IGNE_PAYI = (7 * KUTU_EN + 5 * KUTU_ARA + GRUP_ARA - IGNE_BOYU) / 2f

/** Kutunun satır merkezine göre yatay konumu (dp): katlanma sahnesi kutuları buraya çeker. */
private fun kutuMerkezi(i: Int): Float {
    val toplam = 7 * KUTU_EN + 5 * KUTU_ARA + GRUP_ARA
    val sol = i * (KUTU_EN + KUTU_ARA) + (if (i >= 3) GRUP_ARA - KUTU_ARA else 0)
    return sol + KUTU_EN / 2f - toplam / 2f
}

/**
 * Ağsız yedek yol: telefonun gösterdiği 7 haneli konum kodu.
 *
 * Google TV / Chromecast kumandalarında rakam tuşu yoktur → ekranda D-pad'li tuş takımı;
 * rakamlı kumandanın tuşları da doğrudan kabul edilir. Yedinci hane girilince kod hemen
 * denetlenir (Damm: tek hane hatası ve yer değiştirme her zaman yakalanır).
 * - Doğru: kutular kenardan içe sırayla merkeze katlanıp tek karta, kart konum iğnesine
 *   dönüşür; halka bir kez çizilir; ad gelir; pano açılır.
 * - Yanlış: kutular kısa bir sönümlü titreşimle sallanır, kenarları kırmızıya döner;
 *   haneler SİLİNMEZ (yanlış olanı "Sil" ile düzeltebilirsiniz), yön gösteren metin çıkar.
 */
@Composable
fun KodGirisEkrani(
    depo: KonumDeposu,
    onTamam: (Il) -> Unit,
    onGeri: () -> Unit,
) {
    BackHandler(onBack = onGeri)
    val baglam = LocalContext.current
    val animasyon = remember { animasyonAcik(baglam.applicationContext) }
    val yogunluk = LocalDensity.current

    var haneler by remember { mutableStateOf("") }
    var hatali by remember { mutableStateOf(false) }
    var gelen by remember { mutableStateOf<Il?>(null) }

    val titre = remember { Animatable(1f) }
    val katlanma = remember { Animatable(0f) }
    val igne = remember { Animatable(0f) }
    val halka = remember { Animatable(0f) }

    fun ekle(r: Char) {
        if (gelen != null || haneler.length >= EslemeKodu.UZUNLUK) return
        hatali = false
        haneler += r
    }

    fun sil() {
        if (gelen != null) return
        hatali = false
        haneler = haneler.dropLast(1)
    }

    LaunchedEffect(haneler) {
        if (haneler.length != EslemeKodu.UZUNLUK) return@LaunchedEffect
        val konum = EslemeKodu.coz(haneler)
        if (konum == null) {
            hatali = true
            if (animasyon) {
                titre.snapTo(0f)
                titre.animateTo(1f, tween(520))
            }
            return@LaunchedEffect
        }
        val ad = EslemeKodu.konumAdi(depo.iller, konum.first, konum.second)
        // 7 haneli kod Türkiye ızgarasıdır: rakam sistemi Türkiye'ye göre çözülür.
        val rakam = TvRakam("TR")
        depo.telefondanKaydet(ad, konum.first, konum.second, rakam = rakam)
        val il = Il(KonumDeposu.PLAKA_TELEFON, ad, konum.first, konum.second, rakam = rakam)
        gelen = il
        if (!animasyon) {
            katlanma.snapTo(1f); igne.snapTo(1f); halka.snapTo(1f)
            delay(1800)
        } else {
            katlanma.animateTo(1f, tween(620, easing = FastOutSlowInEasing))
            launch { igne.animateTo(1f, spring(dampingRatio = 0.48f, stiffness = Spring.StiffnessMediumLow)) }
            delay(220)
            halka.animateTo(1f, tween(700))
            delay(1500)
        }
        onTamam(il)
    }

    val ilkOdak = remember { FocusRequester() }
    LaunchedEffect(Unit) {
        try {
            ilkOdak.requestFocus()
        } catch (_: IllegalStateException) {
        }
    }

    Row(
        Modifier
            .fillMaxSize()
            .onPreviewKeyEvent { olay ->
                if (olay.type != KeyEventType.KeyDown) return@onPreviewKeyEvent false
                when (val k = olay.key.nativeKeyCode) {
                    in AndroidKeyEvent.KEYCODE_0..AndroidKeyEvent.KEYCODE_9 -> { ekle('0' + (k - AndroidKeyEvent.KEYCODE_0)); true }
                    in AndroidKeyEvent.KEYCODE_NUMPAD_0..AndroidKeyEvent.KEYCODE_NUMPAD_9 -> { ekle('0' + (k - AndroidKeyEvent.KEYCODE_NUMPAD_0)); true }
                    AndroidKeyEvent.KEYCODE_DEL -> { sil(); true }
                    else -> false
                }
            }
            .padding(horizontal = 56.dp, vertical = 36.dp),
        horizontalArrangement = Arrangement.spacedBy(56.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Column(Modifier.weight(1f).fillMaxHeight(), verticalArrangement = Arrangement.Center) {
            // Başlık bloğu esner (yazı küçülür); kutular ve alttaki yardım/hata metni önce ölçülür
            // ve TAM çizilir: uzun dilde hata metninin 3. satırı ekranın altında yarım kalıyordu.
            AnimatedContent(
                modifier = Modifier.weight(1f, fill = false),
                targetState = gelen,
                transitionSpec = {
                    (fadeIn(tween(320, delayMillis = 140)) + slideInVertically(tween(320, delayMillis = 140)) { it / 6 })
                        .togetherWith(fadeOut(tween(200)))
                },
                label = "kodBaslik",
            ) { il ->
                YaziyiSigdir {
                    Column {
                        if (il == null) {
                            Text(stringResource(R.string.kod_baslik), color = Renkler.metin, fontFamily = BuyukYazi, fontSize = 36.sp, lineHeight = 44.sp, fontWeight = FontWeight.SemiBold)
                            Spacer(Modifier.height(10.dp))
                            Text(
                                stringResource(R.string.kod_yol),
                                color = Renkler.metinIkincil, fontSize = 26.sp, lineHeight = 36.sp,
                            )
                        } else {
                            Text(stringResource(R.string.konumunuz_geldi), color = Renkler.metinIkincil, fontSize = 30.sp)
                            Spacer(Modifier.height(8.dp))
                            Text(il.ad, color = Renkler.metin, fontFamily = BuyukYazi, fontSize = 60.sp, fontWeight = FontWeight.SemiBold)
                        }
                    }
                }
            }
            Spacer(Modifier.height(32.dp))

            // Kutular → katlanınca iğne. Kod her dilde soldan sağa dolar (sağdan sola arayüzde de;
            // telefondaki kodla aynı sıra), katlanma kaydırması da soldan sağa sıraya göre hesaplanır.
            // İğne yazının hizasında, satırın başında durur; kutular oraya katlanır.
            val basa = if (LocalLayoutDirection.current == LayoutDirection.Rtl) IGNE_PAYI else -IGNE_PAYI
            Box(Modifier.fillMaxWidth().height(150.dp), contentAlignment = Alignment.CenterStart) {
            CompositionLocalProvider(LocalLayoutDirection provides LayoutDirection.Ltr) {
                Row(
                    Modifier.graphicsLayer {
                        translationX = with(yogunluk) { (titreme(titre.value) * 20).dp.toPx() }
                    },
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    for (i in 0 until EslemeKodu.UZUNLUK) {
                        if (i == 3) Spacer(Modifier.width((GRUP_ARA - KUTU_ARA).dp))
                        if (i > 0) Spacer(Modifier.width(KUTU_ARA.dp))
                        // Kenardan içe sıra: en dıştaki kutu önce yola çıkar.
                        val sira = 3 - kotlin.math.abs(i - 3)
                        val yerel = ((katlanma.value - sira * 0.12f) / 0.64f).coerceIn(0f, 1f)
                        HaneKutusu(
                            rakam = haneler.getOrNull(i),
                            aktif = gelen == null && i == haneler.length,
                            hatali = hatali,
                            modifier = Modifier.graphicsLayer {
                                translationX = with(yogunluk) { ((basa - kutuMerkezi(i)) * yerel).dp.toPx() }
                                val o = 1f - yerel
                                scaleX = o; scaleY = o
                                alpha = o
                            },
                        )
                    }
                }
                if (igne.value > 0f || halka.value > 0f) {
                    Canvas(Modifier.size(IGNE_BOYU.dp)) { igneCiz(igne.value, halka.value, Renkler.birincil, Renkler.birincil) }
                }
            }
            }

            Spacer(Modifier.height(18.dp))
            Text(
                when {
                    gelen != null -> stringResource(R.string.konuma_gore_hesaplanacak)
                    hatali -> stringResource(R.string.kod_hatali, stringResource(R.string.kod_sil))
                    else -> stringResource(R.string.kod_rakamli_kumanda)
                },
                color = if (hatali) Renkler.metin else Renkler.metinIkincil,
                fontSize = 24.sp,
                lineHeight = 34.sp,
                modifier = Modifier.semantics { liveRegion = LiveRegionMode.Polite },
            )
        }

        if (gelen == null) {
            TusTakimi(
                ilkOdak = ilkOdak,
                onRakam = ::ekle,
                onSil = ::sil,
                silinebilir = haneler.isNotEmpty(),
                onVazgec = onGeri,
            )
        }
    }
}

@Composable
private fun HaneKutusu(rakam: Char?, aktif: Boolean, hatali: Boolean, modifier: Modifier) {
    val bosHane = stringResource(R.string.kod_bos_hane)
    val kenar = when {
        hatali -> Renkler.hata
        aktif -> Renkler.birincil
        else -> Renkler.geceSinir
    }
    Box(
        modifier
            .size(width = KUTU_EN.dp, height = 76.dp)
            .background(Renkler.geceKart, RoundedCornerShape(14.dp))
            .border(BorderStroke(if (aktif || hatali) 3.dp else 1.dp, kenar), RoundedCornerShape(14.dp))
            .semantics { contentDescription = rakam?.toString() ?: bosHane },
        contentAlignment = Alignment.Center,
    ) {
        Text(rakam?.toString() ?: "", color = Renkler.metin, fontSize = 40.sp, fontWeight = FontWeight.SemiBold)
    }
}

@Composable
private fun TusTakimi(
    ilkOdak: FocusRequester,
    onRakam: (Char) -> Unit,
    onSil: () -> Unit,
    silinebilir: Boolean,
    onVazgec: () -> Unit,
) {
    val satirlar = listOf("123", "456", "789")
    val silEtiketi = stringResource(R.string.kod_sil)
    val geriEtiketi = stringResource(R.string.kod_geri)
    // "Sil" ve "Geri" ORTAK boyda: her tuş kendi başına küçülünce uzun dilde ("பின்செல்")
    // biri ötekinden belirgin küçük kalıyordu. İkisinin de sığdığı en büyük boy, ikisine birden.
    // Tabanda da tek satıra sığmayan etiket (çok sözcüklüyse) iki satıra sarılır; tek sözcüklük
    // uzun etiket en son üç noktayla kesilir, hiçbir zaman sessizce kırpılmaz (Malayalamca Sil
    // "ഇല്ലാതാ" diye yarım görünüyordu).
    val olcer = rememberTextMeasurer()
    val yogunluk = LocalDensity.current
    val etiketGenisligi = with(yogunluk) { (TUS_EN - 2 * TUS_ETIKET_PAYI).dp.roundToPx() }
    val etiketYuksekligi = with(yogunluk) { (TUS_BOY - 2 * TUS_ETIKET_PAYI).dp.roundToPx() }
    val kucuk = remember(silEtiketi, geriEtiketi, etiketGenisligi, etiketYuksekligi) {
        Sigdirma.enBuyukSiganKarar(KUCUK_TUS_BOYU, KUCUK_TUS_EN_AZ, enCokSatir = 2) { b, satir ->
            val stil = TextStyle(fontSize = b.sp, fontWeight = FontWeight.SemiBold)
            listOf(silEtiketi, geriEtiketi).all { etiket ->
                if (satir == 1) {
                    olcer.measure(etiket, stil, maxLines = 1, softWrap = false).size.width <= etiketGenisligi
                } else {
                    val sonuc = olcer.measure(etiket, stil, maxLines = satir, constraints = Constraints(maxWidth = etiketGenisligi))
                    !sonuc.hasVisualOverflow && sonuc.size.height <= etiketYuksekligi &&
                        etiket.split(' ').filter { it.isNotEmpty() }.all {
                            olcer.measure(it, stil, maxLines = 1, softWrap = false).size.width <= etiketGenisligi
                        }
                }
            }
        }
    }
    val kucukBoy = kucuk.boy
    // Tuş takımı telefon tuş takımı gibi her dilde soldan sağa (1 sol üstte); kutularla aynı yön.
    CompositionLocalProvider(LocalLayoutDirection provides LayoutDirection.Ltr) {
    Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
        for ((si, satir) in satirlar.withIndex()) {
            Row(horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                for ((ti, r) in satir.withIndex()) {
                    Tus(r.toString(), "$r", { onRakam(r) }, if (si == 0 && ti == 0) Modifier.focusRequester(ilkOdak) else Modifier)
                }
            }
        }
        Row(horizontalArrangement = Arrangement.spacedBy(12.dp)) {
            Tus(silEtiketi, stringResource(R.string.kod_sil_aciklama), onSil, Modifier, boy = kucukBoy, satir = kucuk.satir, etkin = silinebilir)
            Tus("0", "0", { onRakam('0') }, Modifier)
            Tus(geriEtiketi, stringResource(R.string.vazgecin), onVazgec, Modifier, boy = kucukBoy, satir = kucuk.satir)
        }
    }
    }
}

private const val TUS_EN = 88
private const val TUS_BOY = 72
private const val TUS_ETIKET_PAYI = 6
private const val RAKAM_TUS_BOYU = 34f
private const val KUCUK_TUS_BOYU = 24f

/** Yalnız tabanda da sığmayan uzun etikete iner (tr/en "Sil"/"Delete" bu boyun çok üstünde). */
private const val KUCUK_TUS_EN_AZ = 13f

/**
 * [boy]: etiketin sp boyu; rakam tuşları [RAKAM_TUS_BOYU], Sil/Geri ortak hesaplanmış boy.
 * [satir]: en çok satır (ortak karar; kısa etiket yine tek satırda kalır).
 */
@Composable
private fun Tus(
    etiket: String,
    erisim: String,
    onClick: () -> Unit,
    modifier: Modifier,
    boy: Float = RAKAM_TUS_BOYU,
    satir: Int = 1,
    etkin: Boolean = true,
) {
    Surface(
        onClick = onClick,
        enabled = etkin,
        modifier = modifier.size(TUS_EN.dp, TUS_BOY.dp).semantics { contentDescription = erisim },
        shape = ClickableSurfaceDefaults.shape(RoundedCornerShape(16.dp)),
        colors = ClickableSurfaceDefaults.colors(
            containerColor = Renkler.geceKart,
            contentColor = Renkler.metin,
            focusedContainerColor = Renkler.metin,
            focusedContentColor = ODAK_YAZISI,
            disabledContainerColor = Renkler.geceKart.copy(alpha = 0.5f),
            disabledContentColor = Renkler.metinIkincil,
        ),
        scale = ClickableSurfaceDefaults.scale(focusedScale = 1.08f),
    ) {
        Box(Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
            // Uzun dilde ("Löschen", "Удалить") etiket tek satırda kalır, yazı küçülür. Sil/Geri
            // boyu zaten ikisine sığan ortak boydur; autoSize yalnız en küçük boyda da
            // sığmayan (aşırı uzun) etiketin son güvencesi.
            val renk = LocalContentColor.current
            BasicText(
                etiket,
                style = TextStyle(fontSize = boy.sp, fontWeight = FontWeight.SemiBold, textAlign = TextAlign.Center),
                color = { renk },
                // Tek satırda softWrap KAPALI: açıkken sığmayan sözcük kırılıp yalnız ilk satırı
                // üç noktasız görünüyordu ("ഇല്ലാതാ"). Son çare üç nokta, sessiz kırpma değil.
                maxLines = satir,
                softWrap = satir > 1,
                overflow = TextOverflow.Ellipsis,
                autoSize = TextAutoSize.StepBased(minFontSize = minOf(KUCUK_TUS_EN_AZ, boy).sp, maxFontSize = boy.sp),
                modifier = Modifier.padding(horizontal = TUS_ETIKET_PAYI.dp),
            )
        }
    }
}
