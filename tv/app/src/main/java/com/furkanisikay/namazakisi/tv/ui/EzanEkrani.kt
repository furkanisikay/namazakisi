package com.furkanisikay.namazakisi.tv.ui

import androidx.activity.compose.BackHandler
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.key
import androidx.compose.runtime.mutableDoubleStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.focus.focusRequester
import androidx.compose.ui.focus.onFocusChanged
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.compose.LifecycleEventEffect
import com.furkanisikay.namazakisi.tv.R
import com.furkanisikay.namazakisi.tv.cekirdek.Bicim
import com.furkanisikay.namazakisi.tv.cekirdek.Ezan
import com.furkanisikay.namazakisi.tv.cekirdek.EzanSecimi
import com.furkanisikay.namazakisi.tv.cekirdek.Vakit
import com.furkanisikay.namazakisi.tv.cekirdek.cumlelerine
import com.furkanisikay.namazakisi.tv.veri.OkumaDeposu
import com.furkanisikay.namazakisi.tv.veri.RehberSesi
import kotlinx.coroutines.delay

/** Ezanın akışı: okunan cümle yazar, altta on iki cümlelik yol dolar. Sesi kapatılsa da sözler sürer. */
@OptIn(ExperimentalLayoutApi::class)
@Composable
fun EzanOkuma(secim: EzanSecimi, vakit: Vakit, halkali: Boolean, modifier: Modifier = Modifier, onBitti: () -> Unit) {
    val baglam = LocalContext.current
    val dil = stringResource(R.string.dil_kodu)
    val cumleler = remember { OkumaDeposu.al(baglam).ezan }
    val dilimler = remember { Ezan.dilimler(secim, vakit) }
    val dosya = remember { Ezan.ses(secim, vakit) }
    val ses = remember { RehberSesi(baglam, dil) }
    var caliyor by remember { mutableStateOf(dosya != null) }
    var sessiz by remember { mutableStateOf(false) }
    var sn by remember { mutableDoubleStateOf(0.0) }
    val bitir by rememberUpdatedState(onBitti)
    DisposableEffect(Unit) {
        // Ses açılamaz ya da başka uygulama sesi alırsa sözler kendi hızıyla sürer.
        if (dosya != null) ses.cal(dosya, asset = true) { caliyor = false }
        onDispose { ses.kapat() }
    }
    LifecycleEventEffect(Lifecycle.Event.ON_STOP) { bitir() }
    LaunchedEffect(Unit) {
        while (sn < dilimler.last().sonSn) {
            delay(200)
            val calan = ses.saniye()
            sn = calan ?: if (caliyor) sn else sn + .2
        }
        bitir()
    }
    val sira = Ezan.sira(dilimler, sn)
    val cumle = dilimler[sira].cumle
    val anlam = when (cumle) {
        0 -> soz("rehber.sayfa.anlam.tekbir")
        1, 2 -> soz("rehber.sayfa.anlam.sehadet").let { s -> cumlelerine(s).takeIf { it.size == 2 }?.get(cumle - 1) ?: s }
        3 -> stringResource(R.string.haydi_namaza)
        // "Namaz uykudan hayırlıdır. Haydi kurtuluşa!"
        4 -> cumlelerine(soz(UYKUDAN)).last()
        5 -> cumlelerine(soz(UYKUDAN)).first()
        else -> soz("rehber.sayfa.anlam.ilahYok")
    }
    Box(Modifier.fillMaxSize()) {
        if (halkali && caliyor && !sessiz) SesHalkalari()
        Column(modifier.fillMaxSize().padding(start = 56.dp, top = 92.dp, end = 56.dp, bottom = 35.dp)) {
            key(cumle) { OkumaYazisi(cumleler[cumle], anlam, Modifier.weight(1f).widthIn(max = 440.dp).belir(), boy = 66.sp, satir = 2) }
            Spacer(Modifier.height(14.dp))
            Row(Modifier.widthIn(max = 470.dp).fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(5.dp)) {
                dilimler.forEachIndexed { i, d ->
                    val dolu = ((sn - d.basSn) / (d.sonSn - d.basSn)).toFloat().coerceIn(0f, 1f)
                    Box(Modifier.weight(1f).height(5.dp).background(Color(0x40FFFFFF), CircleShape)) {
                        if (i <= sira) Box(Modifier.fillMaxWidth(if (i < sira) 1f else dolu).height(5.dp).background(ALTIN, CircleShape))
                    }
                }
            }
            Spacer(Modifier.height(16.dp))
            val odak = remember { FocusRequester() }
            IlkOdak(odak)
            FlowRow(horizontalArrangement = Arrangement.spacedBy(14.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                if (dosya != null) SahneDugmesi(
                    soz(if (sessiz) "rehber.sayfa.dugme.sesKapali" else "rehber.sayfa.dugme.sesAcik"), if (sessiz) R.drawable.ic_ses_kapali else R.drawable.ic_ses,
                    { sessiz = !sessiz; ses.sessiz(sessiz) }, Modifier.focusRequester(odak),
                )
                SahneDugmesi(soz("genel.ortak.kapat"), R.drawable.ic_tamam, { bitir() }, if (dosya == null) Modifier.focusRequester(odak) else Modifier)
            }
        }
    }
}

private const val UYKUDAN = "icerik.vakitGirdi.uykudan"

/** Ezandan sonra okunan dua. Anlamı yalnız bilinen çevirisi olan dillerde yazar, makineye çevirtilmez. */
private val EZAN_DUASI_ANLAMI = mapOf(
    "tr" to "Allah’ım! Bu eksiksiz çağrının ve kılınacak namazın Rabbi! Muhammed’e vesileyi ve fazileti ver, onu vaat ettiğin makam-ı mahmûda ulaştır.",
    "en" to "O Allah, Lord of this perfect call and of the prayer to be offered, grant Muhammad al-wasilah and al-fadilah, and raise him to the praised station You have promised him.",
)

/** Yanık önleme kaydırması kenarda açık şerit bırakmasın diye ekrandan taşar. */
private fun Modifier.duaPerdesi() = drawBehind {
    val pay = 16.dp.toPx()
    drawRect(Color(0xA6060A1C), Offset(-pay, -pay), Size(size.width + 2 * pay, size.height + 2 * pay))
}

@OptIn(ExperimentalLayoutApi::class)
@Composable
fun EzanDuasi(dugmeler: List<Dugme>) {
    val dua = OkumaDeposu.al(LocalContext.current).ezanDuasi
    val odak = remember { FocusRequester() }
    IlkOdak(odak)
    Column(Modifier.fillMaxSize().duaPerdesi().padding(start = 56.dp, top = 84.dp, end = 56.dp, bottom = 35.dp)) {
        OkumaYazisi(dua, EZAN_DUASI_ANLAMI[stringResource(R.string.dil_kodu)], Modifier.weight(1f).widthIn(max = 620.dp).belir(), boy = 38.sp, satir = 4)
        SahneYazisi(if (stringResource(R.string.dil_kodu) == "tr") "Buhârî, Ezân 8" else "Bukhārī, Adhān 8", 17.sp, renk = SOLUK, buyuk = false)
        Spacer(Modifier.height(14.dp))
        FlowRow(horizontalArrangement = Arrangement.spacedBy(14.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
            dugmeler.forEachIndexed { i, d -> SahneDugmesi(d.metin, d.ikon, d.onClick, if (i == 0) Modifier.focusRequester(odak) else Modifier, ana = i == 0) }
        }
    }
}

private enum class EzanAsamasi { SOR, ONAY, OKU, DUA }

/** "Vakit girince ezan okunsun mu?": üstüne gelinen ses birkaç saniye duyulur, seçim bir dokunuştur. */
@OptIn(ExperimentalLayoutApi::class)
@Composable
fun EzanEkrani(g: PanoGirdisi, onTamam: () -> Unit, onGeri: () -> Unit) {
    val baglam = LocalContext.current
    val dil = stringResource(R.string.dil_kodu)
    val p = panoAni(g)
    var asama by remember { mutableStateOf(EzanAsamasi.SOR) }
    var bakilan by remember { mutableStateOf(g.ayar.ezan) }
    BackHandler { if (asama == EzanAsamasi.SOR) onGeri() else asama = EzanAsamasi.SOR }
    Box(Modifier.fillMaxSize()) {
        Sahne(vakitSahnesi(Vakit.AKSAM, kandil = true), p.simdi)
        if (asama == EzanAsamasi.SOR && bakilan.dosya != null) SesHalkalari()
        Box(Modifier.fillMaxSize().yaziPerdesi(if (asama == EzanAsamasi.OKU) 0f else 1f, LocalLayoutDirection.current == LayoutDirection.Rtl)) {
            when (asama) {
                EzanAsamasi.SOR -> {
                    val ses = remember { RehberSesi(baglam, dil) }
                    DisposableEffect(Unit) { onDispose { ses.kapat() } }
                    LifecycleEventEffect(Lifecycle.Event.ON_STOP) { ses.sus() }
                    LaunchedEffect(bakilan) {
                        ses.sus()
                        val dosya = bakilan.dosya ?: return@LaunchedEffect
                        delay(600)
                        ses.cal(dosya, asset = true) {}
                        delay(7000)
                        ses.sus()
                    }
                    val odak = remember { FocusRequester() }
                    IlkOdak(odak)
                    Column(Modifier.fillMaxSize().padding(start = 56.dp, top = 84.dp, end = 56.dp, bottom = 35.dp)) {
                        Column(Modifier.weight(1f)) {
                            SahneYazisi(stringResource(R.string.ezan_sorusu), 62.sp, Modifier.weight(1f, fill = false).widthIn(max = 470.dp), satir = 3)
                            Spacer(Modifier.height(14.dp))
                            // Seçilince ne göreceği: yazı seçeneğinde ezanın ilk sözü.
                            if (bakilan != EzanSecimi.YOK) key(bakilan) { OkumaYazisi(OkumaDeposu.al(baglam).ezan[0], null, Modifier.widthIn(max = 480.dp).belir(), boy = 48.sp, satir = 1) }
                        }
                        FlowRow(horizontalArrangement = Arrangement.spacedBy(14.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                            for (s in EzanSecimi.entries) SahneDugmesi(
                                stringResource(s.ad), if (s.dosya != null) R.drawable.ic_ses else if (s == g.ayar.ezan) R.drawable.ic_tamam else null,
                                {
                                    g.ayar.ezan = s
                                    // Ezan, vakit sahnesinin içinde okunur.
                                    if (s != EzanSecimi.YOK) g.ayar.vakitSahnesi = true
                                    if (s == EzanSecimi.YOK) onTamam() else asama = EzanAsamasi.ONAY
                                },
                                Modifier.onFocusChanged { if (it.isFocused) bakilan = s }.then(if (s == g.ayar.ezan) Modifier.focusRequester(odak) else Modifier),
                            )
                        }
                    }
                }
                EzanAsamasi.ONAY -> {
                    // Güneşin doğuşu namaz vakti değildir.
                    val v = if (p.durum.siradaki == Vakit.GUNES) Vakit.OGLE else p.durum.siradaki
                    val ms = if (v == p.durum.siradaki) p.durum.siradakiMs else p.durum.vakitler.ogle
                    val odak = remember { FocusRequester() }
                    IlkOdak(odak)
                    Column(Modifier.fillMaxSize().padding(start = 56.dp, top = 84.dp, end = 56.dp, bottom = 35.dp)) {
                        SahneYazisi(stringResource(g.ayar.ezan.ad), 30.sp, renk = ALTIN, buyuk = false)
                        SahneYazisi(soz("rehber.sayfa.sirada", "bolum" to "${p.durum.gorunenAd(v, dil)} ${Bicim.saat(ms, p.bolge)}").yerelRakam(), 62.sp, Modifier.widthIn(max = 560.dp).belir(), satir = 2)
                        Spacer(Modifier.height(14.dp))
                        if (g.ayar.ezan.dosya != null) SahneYazisi(stringResource(R.string.ezan_sabah_notu), 28.sp, Modifier.widthIn(max = 480.dp), satir = 2, agirlik = FontWeight.Medium, buyuk = false, enKucuk = .7f)
                        Spacer(Modifier.weight(1f))
                        FlowRow(horizontalArrangement = Arrangement.spacedBy(14.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                            SahneDugmesi(stringResource(R.string.tamam), R.drawable.ic_tamam, onTamam, Modifier.focusRequester(odak), ana = true)
                            SahneDugmesi(stringResource(R.string.sahur_deneyin), R.drawable.ic_oynat, { asama = EzanAsamasi.OKU })
                        }
                    }
                }
                EzanAsamasi.OKU -> EzanOkuma(g.ayar.ezan, Vakit.AKSAM, halkali = true) { asama = EzanAsamasi.DUA }
                EzanAsamasi.DUA -> EzanDuasi(listOf(Dugme(stringResource(R.string.tamam), R.drawable.ic_tamam) { asama = EzanAsamasi.ONAY }))
            }
        }
    }
}

val EzanSecimi.ad get() = when (this) {
    EzanSecimi.YOK -> R.string.ayar_kapali
    EzanSecimi.YAZI -> R.string.ezan_yazi
    EzanSecimi.CAMI -> R.string.ezan_cami
    EzanSecimi.YAKIN -> R.string.ezan_yakin
}
