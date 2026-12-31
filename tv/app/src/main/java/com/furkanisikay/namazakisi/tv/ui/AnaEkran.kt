package com.furkanisikay.namazakisi.tv.ui

import android.view.accessibility.AccessibilityManager
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.tween
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.ScrollState
import androidx.compose.foundation.background
import androidx.compose.foundation.focusable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.drawWithContent
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.focus.focusProperties
import androidx.compose.ui.focus.focusRequester
import androidx.compose.ui.focus.onFocusChanged
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.BlendMode
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.CompositingStrategy
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.input.key.Key
import androidx.compose.ui.input.key.KeyEventType
import androidx.compose.ui.input.key.key
import androidx.compose.ui.input.key.onPreviewKeyEvent
import androidx.compose.ui.input.key.type
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.TextUnit
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.furkanisikay.namazakisi.tv.R
import com.furkanisikay.namazakisi.tv.cekirdek.An
import com.furkanisikay.namazakisi.tv.cekirdek.AnlikSahne
import com.furkanisikay.namazakisi.tv.cekirdek.Bicim
import com.furkanisikay.namazakisi.tv.cekirdek.EvDurumu
import com.furkanisikay.namazakisi.tv.cekirdek.Kaydirma
import com.furkanisikay.namazakisi.tv.cekirdek.PanoDurumu
import com.furkanisikay.namazakisi.tv.cekirdek.Vakit
import com.furkanisikay.namazakisi.tv.veri.Gorunum
import kotlinx.coroutines.delay
import java.time.Instant

/** Menüdeki yollar; [kose] null ise televizyon köşe penceresini desteklemez, düğme çizilmez. */
class AnaEkranYollari(
    val birlikte: (PanoDurumu) -> Unit,
    val kose: (() -> Unit)?,
    val rehber: () -> Unit,
    val izle: () -> Unit,
    val kible: () -> Unit,
    val imsakiye: () -> Unit,
    val gorunum: () -> Unit,
    val ayarlar: () -> Unit,
)

/** Kumandanın o an nerede olduğu. */
private enum class Kumanda { BOS, MENU, SERIT }

private const val MENU_SURESI_MS = 14_000L

/**
 * Televizyonun ana ekranı. Kendi hâlinde sahne, saat ve vakit şeridi durur; bir tuş menüyü
 * getirir, menü 14 sn sonra çekilir. Sol/sağ vakitleri gezdirir, gezilen vaktin göğü görünür.
 * Vakit girişi, iftar, sahur, cuma ve bayramda ekran kendiliğinden o ana döner.
 *
 * [yollar] null = ekran koruyucu: aynı ekran, tuşsuz.
 */
@Composable
fun AnaEkran(g: PanoGirdisi, yollar: AnaEkranYollari?) {
    val p = panoAni(g)
    var kumanda by remember { mutableStateOf(if (yollar == null || p.an != null) Kumanda.BOS else Kumanda.MENU) }
    var gezilen by remember { mutableStateOf<Vakit?>(null) }
    var sonTus by remember { mutableIntStateOf(0) }
    var yutulan by remember { mutableStateOf<Key?>(null) }
    val kokOdagi = remember { FocusRequester() }
    val menuOdagi = remember { FocusRequester() }
    val vakitOdaklari = remember { Vakit.entries.map { FocusRequester() } }
    val sagdanSola = LocalLayoutDirection.current == LayoutDirection.Rtl
    val okuyucu = LocalContext.current.getSystemService(AccessibilityManager::class.java)

    val girdi = p.an as? An.VakitGirdi
    LaunchedEffect(kumanda, sonTus) {
        if (kumanda != Kumanda.BOS && okuyucu?.isTouchExplorationEnabled != true) {
            delay(MENU_SURESI_MS)
            kumanda = Kumanda.BOS
        }
    }
    LaunchedEffect(kumanda, gezilen, girdi != null) {
        if (kumanda != Kumanda.SERIT) gezilen = null
        if (girdi != null || yollar == null) return@LaunchedEffect
        when (kumanda) {
            Kumanda.BOS -> kokOdagi.dene()
            Kumanda.MENU -> menuOdagi.dene()
            Kumanda.SERIT -> gezilen?.let { vakitOdaklari[it.ordinal].dene() }
        }
    }

    fun gez(yon: Int) {
        gezilen = gezilen?.let { Vakit.entries[(it.ordinal + yon).coerceIn(0, 5)] } ?: if (yon < 0) p.durum.aktif else p.durum.siradaki
        kumanda = Kumanda.SERIT
    }

    /** true = tuş burada kullanıldı. */
    fun tus(k: Key): Boolean {
        val yatay = when (k) {
            Key.DirectionLeft -> if (sagdanSola) 1 else -1
            Key.DirectionRight -> if (sagdanSola) -1 else 1
            else -> 0
        }
        return when (kumanda) {
            Kumanda.BOS -> when {
                k == Key.Back -> false
                yatay != 0 && p.an == null && g.ayar.gorunum != Gorunum.SADE -> { gez(yatay); true }
                k in GEZINME -> { kumanda = Kumanda.MENU; true }
                else -> false
            }
            Kumanda.SERIT -> when {
                yatay != 0 -> { gez(yatay); true }
                k == Key.Back -> { kumanda = Kumanda.BOS; true }
                k in GEZINME -> { kumanda = Kumanda.MENU; true }
                else -> false
            }
            Kumanda.MENU -> when (k) {
                Key.Back -> { kumanda = Kumanda.BOS; true }
                Key.DirectionUp -> { if (g.ayar.gorunum != Gorunum.SADE) gez(1); true }
                else -> false
            }
        }
    }

    val menuOrani by animateFloatAsState(
        if (kumanda == Kumanda.BOS || girdi != null) 0f else 1f, tween(if (hareketAzaltilmis()) 0 else 450), label = "menu",
    )
    val an = if (kumanda == Kumanda.BOS || girdi != null) p.an else null
    val sade = g.ayar.gorunum == Gorunum.SADE && girdi == null
    Box(
        Modifier
            .fillMaxSize()
            .onPreviewKeyEvent { e ->
                if (yollar == null || girdi != null) return@onPreviewKeyEvent false
                if (e.type == KeyEventType.KeyUp) return@onPreviewKeyEvent (yutulan == e.key).also { yutulan = null }
                sonTus++
                tus(e.key).also { yutulan = if (it) e.key else null }
            }
            .focusRequester(kokOdagi)
            .focusProperties { canFocus = kumanda == Kumanda.BOS && girdi == null && yollar != null }
            .focusable(),
    ) {
        when {
            sade -> PanoEkrani(g)
            an != null -> Sahne(anSahnesi(an), p.simdi / SAAT_MS * SAAT_MS)
            else -> Arkaplan(g.ayar.gorunum, g, p, gezilen)
        }
        val gece by animateFloatAsState(if (p.gece && an !is An.Sahur && kumanda == Kumanda.BOS && !sade) 1f else 0f, tween(1400), label = "gece")
        val (dx, dy) = if (kumanda == Kumanda.BOS) Kaydirma.ofset(p.simdi) else 0 to 0
        if (gece > 0f) Box(Modifier.fillMaxSize().background(Color(0xFF02040A).copy(alpha = .58f * gece)))
        Box(
            Modifier
                .fillMaxSize()
                // Dünya ve ayet görünümünde şeridin arkası menü kapalıyken de koyulur: kum rengi ve ışıklı pencereler yazıyı yutar.
                .yaziPerdesi(if (an == null && g.ayar.gorunum in PERDELI) maxOf(menuOrani, .7f) else menuOrani, sagdanSola)
                .graphicsLayer {
                    alpha = 1f - .38f * gece
                    translationX = dx.dp.toPx() * .7f
                    translationY = dy.dp.toPx() * .7f
                },
        ) {
            when {
                sade -> Unit
                an != null -> AnYazisi(an, p, g, yollar)
                else -> {
                    OlaganYazi(g, p, gezilen, menuOrani)
                    Serit(
                        p, gezilen, vakitOdaklari,
                        Modifier.align(Alignment.BottomCenter).graphicsLayer { translationY = -70.dp.toPx() * menuOrani },
                    )
                }
            }
        }
        if (yollar != null && menuOrani > 0f) {
            Menu(
                yollar, p, g, menuOdagi, acik = kumanda == Kumanda.MENU,
                Modifier.align(Alignment.BottomCenter).graphicsLayer {
                    alpha = menuOrani
                    translationY = 60.dp.toPx() * (1 - menuOrani)
                },
            )
        }
    }
}

private const val SAAT_MS = 3_600_000L
private val PERDELI = setOf(Gorunum.DUNYA, Gorunum.AYET)
private val GEZINME = setOf(
    Key.DirectionCenter, Key.Enter, Key.NumPadEnter, Key.DirectionUp, Key.DirectionDown,
    Key.DirectionLeft, Key.DirectionRight, Key.Menu, Key.Spacebar,
)

private fun anSahnesi(an: An): SahneTarifi = when (an) {
    is An.VakitGirdi -> if (an.iftar) SahneTarifi(R.drawable.sahne_iftar) else vakitSahnesi(an.vakit, kandil = an.vakit == Vakit.AKSAM)
    is An.Iftar -> SahneTarifi(R.drawable.sahne_iftar)
    is An.Sahur -> SahneTarifi(R.drawable.sahne_sahur, CanliCizim.SAHUR)
    is An.Cuma -> SahneTarifi(R.drawable.sahne_cuma, CanliCizim.CUMA)
    is An.Bayram -> SahneTarifi(R.drawable.sahne_bayram, CanliCizim.BAYRAM)
}

/** Seçili görünümün arka planı; vakit gezilirken hepsinde o vaktin göğü. */
@Composable
fun Arkaplan(gorunum: Gorunum, g: PanoGirdisi, p: PanoAni, gezilen: Vakit? = null) {
    val saat = p.simdi / SAAT_MS * SAAT_MS
    if (gezilen == null && gorunum == Gorunum.DUNYA) return Dunya(g.il, p.simdi)
    Sahne(if (gezilen == null && gorunum == Gorunum.AYET) SahneTarifi(R.drawable.sahne_yatsi) else vakitSahnesi(gezilen ?: AnlikSahne.gok(p.durum, p.simdi)), saat)
}

/** Üst satır: şehir ve yanındakiler. */
@Composable
fun UstSatir(sehir: String?, vararg ek: String?, renk: Color = Color.White) {
    Row(
        Modifier.fillMaxWidth().padding(start = 56.dp, top = 36.dp, end = 56.dp),
        horizontalArrangement = Arrangement.spacedBy(28.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        if (sehir != null) {
            Row(Modifier.weight(1f, fill = false), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                Ikon(R.drawable.ic_konum, renk, 22.dp)
                SahneYazisi(sehir, 22.sp, renk = renk, buyuk = false, enKucuk = .7f)
            }
        }
        for (e in ek) if (e != null) SahneYazisi(e.yerelRakam(), 22.sp, Modifier.weight(1f, fill = false), renk = renk, buyuk = false, enKucuk = .7f)
    }
}

@Composable
private fun OlaganYazi(g: PanoGirdisi, p: PanoAni, gezilen: Vakit?, menuOrani: Float) {
    val dil = stringResource(R.string.dil_kodu)
    val saat = Bicim.saat(p.simdi, p.bolge)
    val tarih = Bicim.tarih(p.durum.tarih, dil)
    val ayet = if (g.ayar.gorunum == Gorunum.AYET && gezilen == null) gununAyeti(p.durum.tarih) else null
    // Menü açıkken şerit yukarı çıkar, yazı ona göre daralır.
    val alt = 128.dp + if (menuOrani > 0f) 70.dp else 0.dp
    when {
        gezilen != null -> {
            UstSatir(g.il.ad, stringResource(R.string.ana_simdi, saat))
            Column(Modifier.padding(start = 56.dp, top = 84.dp, end = 56.dp, bottom = alt)) {
                SahneYazisi(p.durum.gorunenAd(gezilen, dil), 105.sp, Modifier.widthIn(max = 640.dp))
                val fark = p.durum.vakitler.saat(gezilen) - p.simdi
                val sure = Bicim.kalanDakika(if (fark > 0) fark else -fark / 60_000 * 60_000, dil)
                SahneYazisi(
                    stringResource(if (fark > 0) R.string.ana_sonra else R.string.ana_once, sure).yerelRakam(),
                    38.sp, Modifier.widthIn(max = 520.dp),
                )
            }
        }
        ayet != null -> {
            UstSatir(g.il.ad, saat, kalanMetni(p.durum))
            AyetYazisi(ayet, g.ozel, 44.sp, Modifier.padding(start = 56.dp, top = 92.dp, bottom = alt).widthIn(max = 460.dp))
        }
        else -> {
            UstSatir(g.il.ad, tarih)
            SaatVeKalan(saat, kalanMetni(p.durum), bilgiMetni(p, g), Modifier.padding(bottom = alt))
        }
    }
}

/** Büyük saat, altında kalan süre ve tek cümle. */
@Composable
fun SaatVeKalan(saat: String, kalan: String?, ek: String?, modifier: Modifier = Modifier, saatBoyu: TextUnit = 146.sp) {
    Column(modifier.padding(start = 56.dp, top = 72.dp, end = 56.dp)) {
        // Saat esnektir: yüksek satırlı yazıda (Arapça) alttaki cümle kesilmesin.
        SahneYazisi(saat.yerelRakam(), saatBoyu, Modifier.weight(1f, fill = false).graphicsLayer { translationX = -4.dp.toPx() }, enKucuk = .5f)
        if (kalan != null) SahneYazisi(kalan.yerelRakam(), 38.sp, Modifier.widthIn(max = 520.dp))
        if (ek != null) {
            Spacer(Modifier.height(6.dp))
            SahneYazisi(ek.yerelRakam(), 25.sp, Modifier.widthIn(max = 480.dp), satir = 2, agirlik = FontWeight.Medium, buyuk = false, enKucuk = .7f)
        }
    }
}

/** Birimli büyük sayaç ("18 dk 05 sn"). */
@Composable
fun Sayac(kalanMs: Long, modifier: Modifier = Modifier) {
    val dil = stringResource(R.string.dil_kodu)
    val sesli = Bicim.kalanSesli(kalanMs, dil)
    Row(modifier.clearAndSetSemantics { contentDescription = sesli }, verticalAlignment = Alignment.Bottom) {
        for (x in Bicim.kalanParcalari(kalanMs, dil)) {
            SahneYazisi(x.sayi.yerelRakam(), 95.sp)
            SahneYazisi(x.birim, 36.sp, Modifier.padding(start = 6.dp, end = 17.dp, bottom = 14.dp), buyuk = false)
        }
    }
}

@Composable
private fun AnYazisi(an: An, p: PanoAni, g: PanoGirdisi, yollar: AnaEkranYollari?) {
    val dil = stringResource(R.string.dil_kodu)
    val tarih = Bicim.tarih(p.durum.tarih, dil)
    val sol = Modifier.padding(start = 56.dp, end = 56.dp)
    when (an) {
        is An.VakitGirdi -> VakitGirdiYazisi(an, p, g, yollar)
        is An.Iftar -> {
            UstSatir(g.il.ad, tarih)
            Column(sol.padding(top = 84.dp)) {
                SahneYazisi(EvDurumu.ramazanSayaci(p.durum.vakitler, 0, p.simdi, dil).baslik, 40.sp, Modifier.widthIn(max = 440.dp))
                Spacer(Modifier.height(8.dp))
                Sayac(an.hedefMs - p.simdi)
            }
        }
        is An.Sahur -> {
            UstSatir(g.il.ad, Bicim.saat(p.simdi, p.bolge))
            // Sayı birimiyle aynı satırda kalır.
            val sure = Bicim.kalanDakika(p.durum.kalanMs, dil)
            SahneYazisi(kalanMetni(p.durum).replace(sure, sure.replace(' ', '\u00A0')).yerelRakam(), 85.sp, sol.padding(top = 80.dp).widthIn(max = 380.dp), satir = 2)
        }
        is An.Cuma -> {
            UstSatir(g.il.ad, tarih)
            SaatVeKalan(
                Bicim.saat(p.simdi, p.bolge), stringResource(R.string.pano_cumaya, Bicim.kalanDakika(an.ogleMs - p.simdi, dil)),
                an.cikisMs?.let { cikisMetni(it, p) } ?: EvDurumu.selam(p.durum, g.uyeler, p.simdi, dil), saatBoyu = 125.sp,
            )
        }
        is An.Bayram -> {
            UstSatir(g.il.ad, tarih, Bicim.saat(p.simdi, p.bolge))
            Column(sol.padding(top = 90.dp)) {
                SahneYazisi(stringResource(R.string.bayram_selami), 66.sp, Modifier.widthIn(max = 500.dp), satir = 2)
                if (an.namazMs != null) {
                    Spacer(Modifier.height(18.dp))
                    SahneYazisi("${stringResource(R.string.bayram_namazi)} ${Bicim.saat(an.namazMs, p.bolge)}".yerelRakam(), 38.sp, Modifier.widthIn(max = 480.dp))
                    SahneYazisi(
                        stringResource(R.string.ana_sonra, Bicim.kalanDakika(an.namazMs - p.simdi, dil)).yerelRakam(),
                        25.sp, Modifier.widthIn(max = 480.dp), agirlik = FontWeight.Medium, buyuk = false,
                    )
                }
            }
        }
    }
}

@Composable
private fun VakitGirdiYazisi(an: An.VakitGirdi, p: PanoAni, g: PanoGirdisi, yollar: AnaEkranYollari?) {
    val dil = stringResource(R.string.dil_kodu)
    UstSatir(g.il.ad)
    Column(Modifier.fillMaxSize().padding(start = 56.dp, top = 84.dp, end = 56.dp, bottom = 35.dp)) {
        SahneYazisi(
            stringResource(R.string.vakit_girdi, namazAdi(an.vakit)), if (an.iftar) 75.sp else 92.sp,
            Modifier.weight(1f, fill = false).widthIn(max = if (an.iftar) 400.dp else 440.dp).belir(500), satir = 2,
        )
        Spacer(Modifier.height(10.dp))
        SahneYazisi(
            if (an.iftar) EvDurumu.kabulDuasi(dil) else stringResource(R.string.haydi_namaza),
            36.sp, Modifier.widthIn(max = 480.dp).belir(1000), agirlik = FontWeight.Medium, buyuk = false,
        )
        if (yollar != null) {
            val odak = remember { FocusRequester() }
            IlkOdak(odak)
            Spacer(Modifier.weight(.4f))
            Row(Modifier.belir(1000), horizontalArrangement = Arrangement.spacedBy(14.dp)) {
                SahneDugmesi(stringResource(R.string.birlikte_kilalim), R.drawable.ic_birlikte, {
                    g.ayar.kapatilanMs = an.girisMs
                    yollar.birlikte(p.durum)
                }, Modifier.focusRequester(odak), ana = true)
                SahneDugmesi(stringResource(R.string.tamam), R.drawable.ic_tamam, { g.ayar.kapatilanMs = an.girisMs })
            }
        }
    }
}

/** Günün altı vakti; güneşin yolu gibi bir çizgide, şimdiki an parlak noktada. */
@Composable
private fun Serit(p: PanoAni, gezilen: Vakit?, odaklar: List<FocusRequester>, modifier: Modifier) {
    val dil = stringResource(R.string.dil_kodu)
    val d = p.durum
    val simdiki = stringResource(R.string.pano_simdiki_vakit)
    val siradakiEtiket = stringResource(R.string.pano_siradaki_vakit)
    val oran = ((d.aktif.ordinal + Bicim.ilerleme(d.vakitler.saat(d.aktif), d.siradakiMs, p.simdi)) / 5f).coerceAtMost(1f)
    Box(modifier.fillMaxWidth().padding(start = 48.dp, end = 48.dp, bottom = 28.dp).height(92.dp)) {
        Canvas(Modifier.fillMaxSize().yonluAyna()) {
            val y = 10.dp.toPx()
            val bas = size.width / 12
            val yol = size.width * 10 / 12
            drawLine(Color(0x4DFFFFFF), Offset(bas, y), Offset(bas + yol, y), 2.dp.toPx(), StrokeCap.Round)
            drawLine(Color(0xFFFFD98A), Offset(bas, y), Offset(bas + yol * oran, y), 2.dp.toPx(), StrokeCap.Round)
            for (i in 0..5) drawCircle(if (i <= d.aktif.ordinal) Color(0xFFFFD98A) else Color(0xFFDFE4EE), 4.5.dp.toPx(), Offset(bas + yol * i / 5, y))
            val simdi = Offset(bas + yol * oran, y)
            drawCircle(Brush.radialGradient(listOf(Color(0x8CFFD98A), Color(0x00FFD98A)), simdi, 24.dp.toPx()), 24.dp.toPx(), simdi)
            drawCircle(Color(0x52FFD98A), 12.dp.toPx(), simdi)
            drawCircle(Color(0xFFFFF3CF), 7.5.dp.toPx(), simdi)
        }
        Row(Modifier.fillMaxSize().padding(top = 22.dp)) {
            for (v in Vakit.entries) {
                val odakta = gezilen == v
                val siradaki = v == d.siradaki && d.siradakiMs == d.vakitler.saat(v)
                val saat = Bicim.saat(d.vakitler.saat(v), p.bolge)
                val ad = d.gorunenAd(v, dil)
                val olcek by animateFloatAsState(if (odakta) 1.07f else 1f, tween(220), label = "vakit")
                Box(
                    Modifier
                        .weight(1f)
                        .focusRequester(odaklar[v.ordinal])
                        .focusProperties { canFocus = gezilen != null }
                        .focusable()
                        .clearAndSetSemantics {
                            contentDescription = listOfNotNull("$ad $saat", simdiki.takeIf { v == d.aktif }, siradakiEtiket.takeIf { siradaki }).joinToString()
                        },
                    contentAlignment = Alignment.TopCenter,
                ) {
                    val renk = if (odakta) ODAK_YAZISI else Color.White
                    Column(
                        Modifier
                            .graphicsLayer { scaleX = olcek; scaleY = olcek }
                            .background(
                                when { odakta -> Color.White; siradaki -> Color(0x2BFFFFFF); else -> Color.Transparent },
                                RoundedCornerShape(13.dp),
                            )
                            .padding(horizontal = 12.dp, vertical = 5.dp),
                        horizontalAlignment = Alignment.CenterHorizontally,
                    ) {
                        SahneYazisi(ad, 22.sp, renk = renk, agirlik = FontWeight.Medium, buyuk = false, enKucuk = .55f)
                        SahneYazisi(saat.yerelRakam(), 25.sp, renk = renk)
                    }
                }
            }
        }
    }
}

@Composable
private fun Menu(yollar: AnaEkranYollari, p: PanoAni, g: PanoGirdisi, odak: FocusRequester, acik: Boolean, modifier: Modifier) {
    val durum = p.durum
    val aktif = durum.aktif
    val bugun = Instant.ofEpochMilli(p.simdi).atZone(p.bolge).toLocalDate()
    val dugmeler = buildList {
        // Güneş doğduktan sonra öğleye dek kılınacak vakit namazı yoktur.
        if (aktif != Vakit.GUNES) add(Triple(stringResource(R.string.birlikte_kilalim), R.drawable.ic_birlikte) { yollar.birlikte(durum) })
        if (g.imsakiye(bugun) != null) add(Triple(stringResource(R.string.imsakiye), R.drawable.ic_imsakiye, yollar.imsakiye))
        add(Triple(stringResource(R.string.izle_baslik), R.drawable.ic_izle, yollar.izle))
        add(Triple(stringResource(R.string.rehber_baslik), R.drawable.ic_rehber, yollar.rehber))
        add(Triple(stringResource(R.string.kible), R.drawable.ic_kible, yollar.kible))
        yollar.kose?.let { add(Triple(stringResource(R.string.kosede_dursun), R.drawable.ic_kose, it)) }
    }
    val kaydirma = rememberScrollState()
    Row(
        modifier.fillMaxWidth().padding(start = 44.dp, end = 48.dp, bottom = 23.dp).focusProperties { canFocus = acik },
        horizontalArrangement = Arrangement.spacedBy(9.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        // Sığmayan düğmeler kaydırılır; devamı olan uç solar.
        Row(
            Modifier.weight(1f).ucuSolar(kaydirma, LocalLayoutDirection.current == LayoutDirection.Rtl).horizontalScroll(kaydirma).padding(4.dp),
            horizontalArrangement = Arrangement.spacedBy(9.dp),
        ) {
            dugmeler.forEachIndexed { i, (metin, ikon, git) ->
                SahneDugmesi(
                    metin, ikon, git,
                    (if (i == 0) Modifier.focusRequester(odak) else Modifier).focusProperties { canFocus = acik },
                    ana = i == 0 && aktif != Vakit.GUNES,
                )
            }
        }
        for ((ad, ikon, git) in listOf(
            Triple(R.string.gorunum, R.drawable.ic_gorunum, yollar.gorunum),
            Triple(R.string.ayarlar, R.drawable.ic_ayarlar, yollar.ayarlar),
        )) {
            // Simge düğmesi, üstüne gelinince adını da yazar.
            var odakta by remember { mutableStateOf(false) }
            val metin = stringResource(ad)
            SahneDugmesi(metin.takeIf { odakta }, ikon, git, Modifier.onFocusChanged { odakta = it.isFocused }.focusProperties { canFocus = acik }, aciklama = metin)
        }
    }
}

private fun Modifier.ucuSolar(k: ScrollState, sagdanSola: Boolean): Modifier =
    graphicsLayer { compositingStrategy = CompositingStrategy.Offscreen }.drawWithContent {
        drawContent()
        val en = 40.dp.toPx()
        fun soldur(renkler: List<Color>, x: Float) =
            drawRect(Brush.horizontalGradient(renkler, x, x + en), Offset(x, 0f), Size(en, size.height), blendMode = BlendMode.DstIn)
        if (if (sagdanSola) k.canScrollForward else k.canScrollBackward) soldur(listOf(Color.Transparent, Color.Black), 0f)
        if (if (sagdanSola) k.canScrollBackward else k.canScrollForward) soldur(listOf(Color.Black, Color.Transparent), size.width - en)
        // Devamı olduğu okunsun: solan uca küçük bir ok.
        val x = if (sagdanSola) 8.dp.toPx() else size.width - 8.dp.toPx()
        val u = 7.dp.toPx() * if (sagdanSola) -1 else 1
        if (k.canScrollForward) {
            drawLine(Color.White, Offset(x - u, size.height / 2 - 9.dp.toPx()), Offset(x, size.height / 2), 3.dp.toPx(), StrokeCap.Round)
            drawLine(Color.White, Offset(x - u, size.height / 2 + 9.dp.toPx()), Offset(x, size.height / 2), 3.dp.toPx(), StrokeCap.Round)
        }
    }
