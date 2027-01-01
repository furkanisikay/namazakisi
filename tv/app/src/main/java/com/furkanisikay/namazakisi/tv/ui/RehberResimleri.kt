package com.furkanisikay.namazakisi.tv.ui

import androidx.activity.compose.BackHandler
import androidx.compose.animation.Crossfade
import androidx.compose.animation.core.tween
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.absolutePadding
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.produceState
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.focus.focusProperties
import androidx.compose.ui.focus.focusRequester
import androidx.compose.ui.focus.onFocusChanged
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.ImageBitmap
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.tv.material3.Border
import androidx.tv.material3.ClickableSurfaceDefaults
import androidx.tv.material3.Surface
import com.furkanisikay.namazakisi.tv.R
import com.furkanisikay.namazakisi.tv.veri.PanoAyarlari
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.delay
import kotlinx.coroutines.withContext

/** Duruş: adı, ne yapılacağı ve telefonun 3B rehberinden çekilmiş resmi (erkek, kadın). */
private class Durus(val ad: Int, val yapErkek: Int, val erkek: Int, val kadin: Int, val yapKadin: Int = yapErkek)

private val DURUSLAR = listOf(
    Durus(R.string.rehber_ad_niyet, R.string.rehber_yap_niyet, R.drawable.rehber_erkek_niyet, R.drawable.rehber_kadin_niyet),
    Durus(R.string.rehber_ad_tekbir, R.string.rehber_yap_tekbir_erkek, R.drawable.rehber_erkek_tekbir, R.drawable.rehber_kadin_tekbir, R.string.rehber_yap_tekbir_kadin),
    Durus(R.string.rehber_ad_kiyam, R.string.rehber_yap_kiyam_erkek, R.drawable.rehber_erkek_kiyam, R.drawable.rehber_kadin_kiyam, R.string.rehber_yap_kiyam_kadin),
    Durus(R.string.rehber_ad_ruku, R.string.rehber_yap_ruku_erkek, R.drawable.rehber_erkek_ruku, R.drawable.rehber_kadin_ruku, R.string.rehber_yap_ruku_kadin),
    Durus(R.string.rehber_ad_kavme, R.string.rehber_yap_kavme, R.drawable.rehber_erkek_kavme, R.drawable.rehber_kadin_kavme),
    Durus(R.string.rehber_ad_secde, R.string.rehber_yap_secde, R.drawable.rehber_erkek_secde, R.drawable.rehber_kadin_secde),
    Durus(R.string.rehber_ad_celse, R.string.rehber_yap_celse, R.drawable.rehber_erkek_celse, R.drawable.rehber_kadin_celse),
    Durus(R.string.rehber_ad_kade, R.string.rehber_yap_kade, R.drawable.rehber_erkek_kade, R.drawable.rehber_kadin_kade),
)
private const val DURUS_MS = 2600L
private val KOYU = Color(0xFF1E1913)

/**
 * 3B rehberi açamayan televizyonun yedeği: sekiz duruşun resmi. Alttaki resimler gezdikçe büyük resim değişir; "Baştan sona" sırayla oynatır.
 * Yön her dilde soldan sağa: figürün sağı ve solu değişmesin diye resim aynalanmaz.
 */
@Composable
fun RehberResimleri(ayar: PanoAyarlari, uzaktan: Int?, onGeri: () -> Unit) {
    BackHandler(onBack = onGeri)
    var sira by remember { mutableIntStateOf(uzaktan ?: 0) }
    var oynuyor by remember { mutableStateOf(false) }
    var seritte by remember { mutableStateOf(false) }
    val odaklar = remember { DURUSLAR.map { FocusRequester() } }
    IlkOdak(remember { odaklar[sira] })
    // Telefon ilerledikçe büyük resim onu izler; kumandayla da gezilebilir.
    LaunchedEffect(uzaktan) {
        if (uzaktan == null) return@LaunchedEffect
        oynuyor = false
        sira = uzaktan
        odaklar[uzaktan].dene()
    }
    LaunchedEffect(oynuyor) {
        while (oynuyor) {
            delay(DURUS_MS)
            if (sira < DURUSLAR.lastIndex) {
                sira++
                if (seritte) odaklar[sira].dene()
            } else {
                oynuyor = false
            }
        }
    }
    val durus = DURUSLAR[sira]
    val kadin = ayar.rehberKadin
    val yaziYonu = LocalLayoutDirection.current
    CompositionLocalProvider(LocalLayoutDirection provides LayoutDirection.Ltr) {
        Box(Modifier.fillMaxSize().background(Color(0xFFEDE6DA))) {
            Crossfade(if (kadin) durus.kadin else durus.erkek, animationSpec = tween(if (hareketAzaltilmis()) 0 else 700), label = "durus") { id ->
                resim(id)?.let { Image(it, null, Modifier.fillMaxSize(), contentScale = ContentScale.Crop) }
            }
            // Resim aynalanmaz ama yazı kendi dilinin yönünde akar (nokta yanlış uca düşmesin).
            CompositionLocalProvider(LocalLayoutDirection provides yaziYonu) {
                Column(Modifier.absolutePadding(left = 56.dp, top = 40.dp).widthIn(max = 310.dp)) {
                    SahneYazisi(stringResource(durus.ad), 48.sp, renk = KOYU, satir = 2, enKucuk = .5f)
                    Spacer(Modifier.height(8.dp))
                    SahneYazisi(
                        stringResource(if (kadin) durus.yapKadin else durus.yapErkek), 25.sp, Modifier.weight(1f, fill = false),
                        satir = 6, renk = KOYU, agirlik = FontWeight.Medium, buyuk = false, enKucuk = .6f,
                    )
                    Spacer(Modifier.height(20.dp))
                    // Aşağı = o anki duruşun resmi.
                    Row(
                        Modifier.focusProperties { down = odaklar[sira] },
                        horizontalArrangement = Arrangement.spacedBy(12.dp),
                    ) {
                        SahneDugmesi(
                            stringResource(if (oynuyor) R.string.rehber_durdur else R.string.rehber_oynat),
                            if (oynuyor) R.drawable.ic_durdur else R.drawable.ic_oynat,
                            {
                                if (!oynuyor && sira == DURUSLAR.lastIndex) sira = 0
                                oynuyor = !oynuyor
                            },
                        )
                        SahneDugmesi(stringResource(if (kadin) R.string.rehber_kadin else R.string.rehber_erkek), R.drawable.ic_birlikte, { ayar.rehberKadin = !kadin })
                    }
                    Spacer(Modifier.height(112.dp))
                }
            }
            Row(
                Modifier.align(Alignment.BottomCenter).onFocusChanged { seritte = it.hasFocus }.fillMaxWidth().padding(start = 48.dp, end = 48.dp, bottom = 27.dp),
                horizontalArrangement = Arrangement.spacedBy(9.dp),
            ) {
                DURUSLAR.forEachIndexed { i, d ->
                    val ad = stringResource(d.ad)
                    val sekil = RoundedCornerShape(8.dp)
                    val cerceve = Border(BorderStroke(3.dp, Color.White), shape = sekil)
                    Surface(
                        onClick = { oynuyor = !oynuyor },
                        shape = ClickableSurfaceDefaults.shape(sekil),
                        colors = ClickableSurfaceDefaults.colors(containerColor = Color.Transparent, focusedContainerColor = Color.Transparent),
                        border = ClickableSurfaceDefaults.border(border = if (i == sira) cerceve else Border.None, focusedBorder = cerceve),
                        scale = ClickableSurfaceDefaults.scale(scale = if (i == sira) 1.06f else 1f, focusedScale = 1.1f),
                        modifier = Modifier
                            .weight(1f)
                            .aspectRatio(16 / 9.6f)
                            .focusRequester(odaklar[i])
                            // Odak elle gezdirilince duruş onu izler; oynatırken odak duruşu izler.
                            .onFocusChanged { if (it.isFocused && !oynuyor) sira = i }
                            .semantics { contentDescription = ad },
                    ) {
                        resim(if (kadin) d.kadin else d.erkek, 4)?.let { Image(it, null, Modifier.fillMaxSize(), contentScale = ContentScale.Crop) }
                    }
                }
            }
        }
    }
}

/** Resmi arka planda açar; hazır olana dek null. */
@Composable
fun resim(id: Int, ornek: Int = 1): ImageBitmap? {
    val kaynaklar = LocalContext.current.resources
    val r by produceState<ImageBitmap?>(null, id) { value = withContext(Dispatchers.IO) { resimAc(kaynaklar, id, ornek) } }
    return r
}
