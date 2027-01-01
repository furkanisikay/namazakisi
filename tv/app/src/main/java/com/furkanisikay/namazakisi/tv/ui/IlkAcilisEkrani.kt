package com.furkanisikay.namazakisi.tv.ui

import android.Manifest
import android.content.pm.PackageManager
import androidx.activity.compose.BackHandler
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.InfiniteRepeatableSpec
import androidx.compose.animation.core.LinearEasing
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.spring
import androidx.compose.animation.core.tween
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.widthIn
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.LiveRegionMode
import androidx.compose.ui.semantics.liveRegion
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.furkanisikay.namazakisi.tv.R
import com.furkanisikay.namazakisi.tv.cekirdek.Bicim
import com.furkanisikay.namazakisi.tv.cekirdek.Il
import com.furkanisikay.namazakisi.tv.cekirdek.Sehir
import com.furkanisikay.namazakisi.tv.cekirdek.SehirArama
import com.furkanisikay.namazakisi.tv.cekirdek.TvHesap
import com.furkanisikay.namazakisi.tv.cekirdek.Vakit
import com.furkanisikay.namazakisi.tv.cekirdek.VakitHesabi
import com.furkanisikay.namazakisi.tv.veri.televizyonunKonumu
import java.time.Instant
import java.time.ZoneId

/** Şehrin bugünkü akşamı; saat dilimi televizyonunkinden farklıysa ya da güneş batmıyorsa null. */
fun aksamMetni(s: Sehir, hesap: TvHesap?, dil: String): String? {
    val simdi = Instant.ofEpochMilli(Saat.simdi())
    val bolge = ZoneId.systemDefault()
    val orasi = try {
        ZoneId.of(s.bolge)
    } catch (_: java.time.DateTimeException) {
        return null
    }
    if (orasi.rules.getOffset(simdi) != bolge.rules.getOffset(simdi)) return null
    val gun = simdi.atZone(bolge).toLocalDate()
    if (!VakitHesabi.olusuyor(Il("", s.ad, s.lat, s.lng, hesap), gun)) return null
    return "${Vakit.AKSAM.ad(dil)} ${Bicim.saat(VakitHesabi.hesapla(s.lat, s.lng, gun, hesap).aksam, bolge)}"
}

/** Saat dilimi aynı mı: eski ve yeni adlar (Asia/Calcutta, Asia/Kolkata) bir sayılır. */
private fun televizyonunDilimi(): (String) -> Boolean {
    fun asil(id: String) = android.icu.util.TimeZone.getCanonicalID(id) ?: id
    val bizim = asil(java.util.TimeZone.getDefault().id)
    return { asil(it) == bizim }
}

fun tahminEt(arama: SehirArama): Sehir? = arama.tahmin(televizyonunDilimi())

private sealed class Adim {
    data object Tahmin : Adim()
    /** Konum penceresinden önceki açıklama. */
    data object Izin : Adim()
    data object Araniyor : Adim()
    data class Bulundu(val sehir: Sehir) : Adim()
}

/**
 * Telefonsuz ilk açılış: televizyonun saat diliminden şehir önerilir, kişi onaylamadan hiçbir vakit
 * gösterilmez. "Şehrimi bul" televizyonun yaklaşık konumunu okur ([hemenBul]: Ayarlar'dan gelindi).
 * [arama] yüklenene dek yalnız sahne görünür. [onAra]`(true)`: konum bulunamadı, kişi arayacak.
 */
@Composable
fun IlkAcilisEkrani(
    arama: SehirArama?,
    hesapla: (Sehir) -> TvHesap?,
    hemenBul: Boolean,
    onSec: (Sehir) -> Unit,
    onAra: (bulunamadi: Boolean) -> Unit,
    onGeri: (() -> Unit)?,
) {
    if (onGeri != null) BackHandler(onBack = onGeri)
    if (arama == null) {
        Box(Modifier.fillMaxSize()) { Sahne(vakitSahnesi(Vakit.IKINDI), 0) }
        return
    }
    val baglam = LocalContext.current
    val dil = stringResource(R.string.dil_kodu)
    val tahmin = remember(arama) { tahminEt(arama) }
    val izinVar = { baglam.checkSelfPermission(Manifest.permission.ACCESS_COARSE_LOCATION) == PackageManager.PERMISSION_GRANTED }
    val bulAdimi: () -> Adim = { if (izinVar()) Adim.Araniyor else Adim.Izin }
    var adim by remember { mutableStateOf<Adim>(if (hemenBul) bulAdimi() else Adim.Tahmin) }
    val izin = rememberLauncherForActivityResult(ActivityResultContracts.RequestPermission()) { verildi ->
        if (verildi) adim = Adim.Araniyor else onAra(false)
    }
    val bul = { adim = bulAdimi() }
    LaunchedEffect(adim) {
        if (adim != Adim.Araniyor) return@LaunchedEffect
        val yer = televizyonunKonumu(baglam)?.let { arama.enYakin(it.latitude, it.longitude) }
        if (yer == null) onAra(true) else adim = Adim.Bulundu(yer)
    }

    val baska = Dugme(stringResource(R.string.ilk_baska_sehir), null) { onAra(false) }
    val a = adim
    Box(Modifier.fillMaxSize()) {
        when {
            a is Adim.Bulundu -> Oneri(a.sehir, hesapla(a.sehir), dil, onSec, listOf(baska), onGeri)
            a == Adim.Izin -> SoruSahnesi(
                vakitSahnesi(Vakit.IKINDI), stringResource(R.string.konum_izni_baslik), stringResource(R.string.izin_cumle),
                listOf(Dugme(stringResource(R.string.izin_devam), R.drawable.ic_konum) { izin.launch(Manifest.permission.ACCESS_COARSE_LOCATION) }, baska),
                onGeri = if (hemenBul) onGeri else ({ adim = Adim.Tahmin }),
            )
            a == Adim.Araniyor -> {
                Sahne(vakitSahnesi(Vakit.IKINDI), 0)
                Box(Modifier.fillMaxSize().yaziPerdesi(1f, LocalLayoutDirection.current == LayoutDirection.Rtl)) {
                    SahneYazisi(
                        stringResource(R.string.ilk_araniyor), 66.sp,
                        Modifier.padding(start = 56.dp, top = 84.dp).widthIn(max = 480.dp).semantics { liveRegion = LiveRegionMode.Polite }, satir = 3,
                    )
                }
            }
            tahmin == null -> SoruSahnesi(
                vakitSahnesi(Vakit.IKINDI), stringResource(R.string.sehir_secin), null,
                listOf(Dugme(stringResource(R.string.ilk_sehrimi_bul), R.drawable.ic_konum, bul), Dugme(stringResource(R.string.sehir_secin), null) { onAra(false) }),
                onGeri = onGeri,
            )
            else -> Oneri(tahmin, hesapla(tahmin), dil, onSec, listOf(Dugme(stringResource(R.string.ilk_sehrimi_bul), R.drawable.ic_konum, bul), baska), onGeri)
        }
        if (a != Adim.Tahmin) Igne(a != Adim.Araniyor, Modifier.align(Alignment.TopEnd).offset(x = (-105).dp, y = 60.dp))
    }
}

/** Önerilen şehir, bugünkü akşamı ve onay; kişi "Evet" demeden kaydedilmez. */
@Composable
private fun Oneri(s: Sehir, hesap: TvHesap?, dil: String, onSec: (Sehir) -> Unit, yollar: List<Dugme>, onGeri: (() -> Unit)?) = SoruSahnesi(
    vakitSahnesi(Vakit.IKINDI), s.ad,
    listOfNotNull(stringResource(R.string.ilk_burada_misiniz), aksamMetni(s, hesap, dil)?.yerelRakam()).joinToString("\n"),
    listOf(Dugme(stringResource(R.string.ilk_evet), R.drawable.ic_tamam) { onSec(s) }) + yollar, onGeri = onGeri,
)

/** Ararken halkalar yayılır, bulununca iğne caminin üstüne iner. */
@Composable
private fun Igne(indi: Boolean, modifier: Modifier) {
    val baglam = LocalContext.current
    val hareketli = remember { animasyonAcik(baglam) }
    val inis = remember { Animatable(if (hareketli) 0f else 1f) }
    LaunchedEffect(indi) {
        if (indi && hareketli) {
            inis.snapTo(0f)
            inis.animateTo(1f, spring(dampingRatio = .55f, stiffness = 300f))
        } else {
            inis.snapTo(1f)
        }
    }
    val yayilma = if (!indi && hareketli) {
        rememberInfiniteTransition(label = "arama").animateFloat(0f, 1f, InfiniteRepeatableSpec(tween(1800, easing = LinearEasing)), label = "halka")
    } else {
        null
    }
    Box(modifier.size(340.dp), contentAlignment = Alignment.Center) {
        if (!indi) {
            Canvas(Modifier.fillMaxSize()) {
                for (i in 0..2) {
                    val k = yayilma?.let { (it.value + i / 3f) % 1f } ?: ((i + 1) / 3f)
                    drawCircle(Color(0xFFFFE3A0).copy(alpha = (1 - k).coerceAtLeast(if (yayilma == null) .3f else 0f)), size.minDimension / 2 * k, style = Stroke(3.dp.toPx()))
                }
            }
        }
        Ikon(R.drawable.ic_konum, Color.White, 130.dp, Modifier.graphicsLayer { translationY = (inis.value - 1) * 200.dp.toPx(); alpha = inis.value.coerceIn(0f, 1f) })
    }
}
