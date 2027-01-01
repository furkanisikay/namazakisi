package com.furkanisikay.namazakisi.tv.ui

import androidx.activity.compose.BackHandler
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
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.key
import androidx.compose.runtime.mutableDoubleStateOf
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalView
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.compose.LifecycleEventEffect
import com.furkanisikay.namazakisi.tv.R
import com.furkanisikay.namazakisi.tv.cekirdek.Bicim
import com.furkanisikay.namazakisi.tv.cekirdek.Hutbe
import com.furkanisikay.namazakisi.tv.cekirdek.RehberHedefi
import com.furkanisikay.namazakisi.tv.cekirdek.Vakit
import com.furkanisikay.namazakisi.tv.veri.HutbeDeposu
import com.furkanisikay.namazakisi.tv.veri.RehberSesi
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch

private enum class HutbeAsamasi { KAPAK, OKU, DINLE, SORU }

private val HUTBE_SAHNESI = SahneTarifi(R.drawable.sahne_cuma, CanliCizim.CUMA)

/** Haftanın hutbesi: kapak, sayfa sayfa okuma, Diyanet'in okuyuşu ve evde konuşulacak soru. */
@Composable
fun HutbeEkrani(g: PanoGirdisi, rehber: (RehberHedefi) -> Unit, onGeri: () -> Unit) {
    val baglam = LocalContext.current
    val dil = stringResource(R.string.dil_kodu)
    val kapsam = rememberCoroutineScope()
    val p = panoAni(g)
    var asama by remember { mutableStateOf(HutbeAsamasi.KAPAK) }
    var yineDe by remember { mutableStateOf(false) }
    LaunchedEffect(Unit) { HutbeDeposu.tazele(baglam, dil) }
    val kapak = { asama = HutbeAsamasi.KAPAK }
    val h = HutbeDeposu.hutbe
    val tamami = soz("hutbe.tamami", "sure" to Bicim.kalanDakika(h?.sayfalar().orEmpty().sumOf { it.okumaMs() }, dil)).yerelRakam()
    // Camide hutbe okunurken (öğleden beş dakika önce başlar, yarım saat sonra biter) evdeki de onu dinlesin.
    val okunuyor = p.durum.tarih.dayOfWeek == java.time.DayOfWeek.FRIDAY && p.simdi - p.durum.vakitler.ogle in -5 * DK..30 * DK
    when {
        h == null -> SoruSahnesi(
            HUTBE_SAHNESI, soz("hutbe.baslik"),
            if (HutbeDeposu.iniyor) null else soz("hutbe.gelmedi"),
            listOf(
                Dugme(soz("ortak.tekrarDeneyin"), R.drawable.ic_hutbe) { kapsam.launch { HutbeDeposu.tazele(baglam, dil, zorla = true) } },
                Dugme(soz("genel.ortak.kapat"), null, onGeri),
            ),
            onGeri = onGeri,
        )
        okunuyor && !yineDe -> SoruSahnesi(
            HUTBE_SAHNESI, soz("hutbe.okunuyor.baslik"), soz("hutbe.okunuyor.aciklama"),
            listOf(Dugme(stringResource(R.string.tamam), R.drawable.ic_tamam, onGeri), Dugme(soz("hutbe.okunuyor.yineDe"), null) { yineDe = true }),
            onGeri = onGeri,
        )
        asama == HutbeAsamasi.KAPAK -> SoruSahnesi(
            HUTBE_SAHNESI, h.baslik, "${Bicim.tarih(h.tarih, dil)}\nDiyanet İşleri Başkanlığı".yerelRakam(),
            listOfNotNull(
                Dugme(tamami, R.drawable.ic_ezber) { asama = HutbeAsamasi.OKU },
                h.ses?.let { Dugme(soz("kurulum.duzey.dinleyin"), R.drawable.ic_ses) { asama = HutbeAsamasi.DINLE } },
                h.soru?.let { Dugme(soz("hutbe.soru"), R.drawable.ic_birlikte) { asama = HutbeAsamasi.SORU } },
                Dugme(soz("ozelGun.nasilKilinir"), R.drawable.ic_rehber) { rehber(RehberHedefi("cuma")) },
            ),
            onGeri = onGeri, ust = soz("hutbe.baslik"),
        )
        asama == HutbeAsamasi.OKU -> HutbeOkuma(h, onBitti = { asama = if (h.soru != null) HutbeAsamasi.SORU else HutbeAsamasi.KAPAK }, onGeri = kapak)
        asama == HutbeAsamasi.DINLE -> HutbeDinleme(h, p.durum.aktif, onBitti = { asama = if (h.soru != null) HutbeAsamasi.SORU else HutbeAsamasi.KAPAK }, onGeri = kapak)
        else -> SoruSahnesi(
            HUTBE_SAHNESI, h.soru.orEmpty(), h.ayet?.let { (metin, kunye) -> "$metin\n$kunye" },
            listOf(Dugme(tamami, R.drawable.ic_ezber) { asama = HutbeAsamasi.OKU }, Dugme(soz("genel.ortak.kapat"), R.drawable.ic_tamam, kapak)),
            onGeri = kapak, ust = soz("hutbe.soru"),
        )
    }
}

private const val DK = 60_000L
private fun Hutbe.Sayfa.okumaMs() = (metin.length * 75L).coerceAtLeast(6000)

/** Sayfalar kendi ilerler; OK durdurur, sol ve sağ çevirir. */
@Composable
private fun HutbeOkuma(h: Hutbe, onBitti: () -> Unit, onGeri: () -> Unit) {
    BackHandler(onBack = onGeri)
    val sayfalar = remember(h) { h.sayfalar() }
    var i by remember { mutableIntStateOf(0) }
    var kendi by remember { mutableStateOf(true) }
    val s = sayfalar[i]
    LaunchedEffect(i, kendi) {
        if (!kendi) return@LaunchedEffect
        delay(s.okumaMs())
        if (i < sayfalar.lastIndex) i++ else onBitti()
    }
    Box(
        Modifier.fillMaxSize().kumanda { t ->
            when (t) {
                Yon.ONCEKI, Yon.YUKARI -> if (i > 0) i--
                Yon.SONRAKI, Yon.ASAGI -> if (i < sayfalar.lastIndex) i++ else onBitti()
                Yon.TAMAM -> kendi = !kendi
            }
            true
        },
    ) {
        Sahne(HUTBE_SAHNESI, 0)
        Column(Modifier.fillMaxSize().background(Color(0xC2060A1C)).padding(start = 64.dp, top = 44.dp, end = 64.dp, bottom = 30.dp)) {
            SahneYazisi(h.baslik, 22.sp, renk = ALTIN, buyuk = false)
            Spacer(Modifier.height(18.dp))
            Box(Modifier.weight(1f)) { key(i) { SahneYazisi(s.metin, 40.sp, Modifier.belir(), satir = 7, agirlik = FontWeight.Medium, enKucuk = .5f) } }
            if (s.kunye != null) SahneYazisi(s.kunye, 20.sp, Modifier.padding(bottom = 12.dp), renk = ALTIN, buyuk = false, enKucuk = .6f)
            Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(16.dp)) {
                Ikon(if (kendi) R.drawable.ic_durdur else R.drawable.ic_oynat, Color.White, 24.dp)
                SahneYazisi("OK  ${soz(if (kendi) "rehber.sayfa.dugme.durdur" else "rehber.sayfa.dugme.oynat")}", 19.sp, renk = SOLUK, buyuk = false)
                Yol((i + 1f) / sayfalar.size, Modifier.weight(1f))
                SahneYazisi("‹ ›  ${i + 1}/${sayfalar.size}".yerelRakam(), 19.sp, renk = SOLUK, buyuk = false)
            }
        }
    }
}

/** İnce ilerleme çizgisi. */
@Composable
fun Yol(oran: Float, modifier: Modifier = Modifier) {
    Box(modifier.height(5.dp).background(Color(0x40FFFFFF), CircleShape)) {
        Box(Modifier.fillMaxWidth(oran.coerceIn(0f, 1f)).height(5.dp).background(ALTIN, CircleShape))
    }
}

/** Diyanet'in okuyuşu; vakit girince susar. */
@Composable
private fun HutbeDinleme(h: Hutbe, aktif: Vakit, onBitti: () -> Unit, onGeri: () -> Unit) {
    BackHandler(onBack = onGeri)
    val baglam = LocalContext.current
    val dil = stringResource(R.string.dil_kodu)
    val ses = remember { RehberSesi(baglam, dil) }
    val gorunum = LocalView.current
    var deneme by remember { mutableIntStateOf(0) }
    var sureSn by remember { mutableDoubleStateOf(0.0) }
    var sn by remember { mutableDoubleStateOf(0.0) }
    var duruyor by remember { mutableStateOf(false) }
    var hata by remember { mutableStateOf(false) }
    val basVakti = remember { aktif }
    DisposableEffect(Unit) {
        gorunum.keepScreenOn = true
        onDispose { gorunum.keepScreenOn = false; ses.kapat() }
    }
    LifecycleEventEffect(Lifecycle.Event.ON_STOP) { onGeri() }
    LaunchedEffect(aktif) { if (aktif != basVakti) onGeri() }
    LaunchedEffect(deneme) {
        hata = false
        ses.calAdres(h.ses!!, basladi = { sureSn = it / 1000.0 }) { sonuc ->
            if (sonuc == RehberSesi.BITTI) onBitti() else if (sonuc != RehberSesi.SUSTU) hata = true
        }
        while (true) {
            delay(500)
            ses.saniye()?.let { sn = it }
        }
    }
    if (hata) return SoruSahnesi(
        HUTBE_SAHNESI, soz("hutbe.inmedi"), null,
        listOf(Dugme(soz("ortak.tekrarDeneyin"), R.drawable.ic_ses) { deneme++ }, Dugme(soz("genel.ortak.kapat"), null, onGeri)),
        onGeri = onGeri,
    )
    Box(Modifier.fillMaxSize().kumanda { if (it == Yon.TAMAM && sureSn > 0) { duruyor = !duruyor; ses.duraklat(duruyor) }; true }) {
        Sahne(HUTBE_SAHNESI, 0)
        Column(Modifier.fillMaxSize().background(Color(0x8C060A1C)).padding(start = 56.dp, top = 84.dp, end = 56.dp, bottom = 35.dp)) {
            SahneYazisi("Diyanet İşleri Başkanlığı", 24.sp, renk = ALTIN, buyuk = false)
            SahneYazisi(h.baslik, 72.sp, Modifier.weight(1f, fill = false), satir = 2)
            Spacer(Modifier.weight(1f))
            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(16.dp)) {
                Ikon(if (duruyor) R.drawable.ic_oynat else R.drawable.ic_durdur, Color.White, 28.dp)
                SahneYazisi("OK  ${soz(if (duruyor) "rehber.sayfa.dugme.oynat" else "rehber.sayfa.dugme.durdur")}", 21.sp, renk = SOLUK, buyuk = false)
                Yol(if (sureSn > 0) (sn / sureSn).toFloat() else 0f, Modifier.weight(1f))
                if (sureSn > 0) SahneYazisi(Bicim.geriSayim(((sureSn - sn) * 1000).toLong()).yerelRakam(), 21.sp, renk = SOLUK, buyuk = false)
            }
        }
    }
}
