package com.furkanisikay.namazakisi.tv.ui

import android.net.Uri
import androidx.activity.compose.BackHandler
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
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
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.focus.focusRequester
import androidx.compose.ui.focus.onFocusChanged
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.furkanisikay.namazakisi.tv.R
import com.furkanisikay.namazakisi.tv.cekirdek.Bicim
import com.furkanisikay.namazakisi.tv.cekirdek.EvDurumu
import com.furkanisikay.namazakisi.tv.cekirdek.OzelGunler
import com.furkanisikay.namazakisi.tv.cekirdek.RehberHedefi
import com.furkanisikay.namazakisi.tv.cekirdek.Vakit
import com.furkanisikay.namazakisi.tv.cekirdek.VakitHesabi
import com.furkanisikay.namazakisi.tv.veri.OkumaDeposu
import com.furkanisikay.namazakisi.tv.veri.RehberSesi
import kotlinx.coroutines.suspendCancellableCoroutine
import java.time.LocalDate
import kotlin.coroutines.resume

/** Kaydı sonuna dek çalar; ekrandan çıkılınca susar. */
suspend fun RehberSesi.calVeBekle(ad: String, basladi: () -> Unit = {}): String = suspendCancellableCoroutine { c ->
    c.invokeOnCancellation { sus() }
    cal(ad, basladi = { basladi() }) { if (c.isActive) c.resume(it) }
}

private const val TERAVIH_DORTLUK = 5

/** Evde teravih: her dört rekâtta mahyanın bir kandili yanar, yirmide sıra vitre gelir. */
@Composable
fun TeravihEkrani(g: PanoGirdisi, rehber: (RehberHedefi) -> Unit, onGeri: () -> Unit) {
    BackHandler(onBack = onGeri)
    val p = panoAni(g)
    val gun = p.durum.tarih
    val dil = stringResource(R.string.dil_kodu)
    val n = g.ayar.teravih(gun)
    val bitti = n == TERAVIH_DORTLUK
    Box(Modifier.fillMaxSize()) {
        Sahne(SahneTarifi(R.drawable.sahne_yatsi), p.simdi)
        Mahya(n)
        Column(Modifier.fillMaxSize().yaziPerdesi(1f, LocalLayoutDirection.current == LayoutDirection.Rtl).padding(start = 56.dp, top = 84.dp, end = 56.dp, bottom = 35.dp)) {
            SahneYazisi(soz("rehber.sayfa.namaz.teravih"), 30.sp, renk = ALTIN, buyuk = false)
            SahneYazisi(if (bitti) EvDurumu.kabulDuasi(dil) else soz("rehber.sayfa.rekatSayi", "n" to "${n * 4}/20").yerelRakam(), 78.sp, Modifier.weight(1f, fill = false).widthIn(max = 560.dp), satir = 2)
            Spacer(Modifier.height(10.dp))
            SahneYazisi(
                if (bitti) soz("rehber.sayfa.sirada", "bolum" to soz("kaza.adlar.vitir")) else soz("rehber.sayfa.not.teravih").yerelRakam(),
                26.sp, Modifier.widthIn(max = 430.dp), satir = 4, agirlik = FontWeight.Medium, buyuk = false, enKucuk = .7f,
            )
            Spacer(Modifier.weight(1f))
            val odak = remember { FocusRequester() }
            IlkOdak(odak, bitti)
            Row(horizontalArrangement = Arrangement.spacedBy(14.dp)) {
                if (bitti) SahneDugmesi(soz("ozelGun.nasilKilinir"), R.drawable.ic_rehber, { rehber(RehberHedefi("vitir")) }, Modifier.focusRequester(odak), ana = true)
                else SahneDugmesi(soz("rehber.sayfa.rekatSayi", "n" to "+4").yerelRakam(), R.drawable.ic_tamam, { g.ayar.teravihYaz(gun, n + 1) }, Modifier.focusRequester(odak), ana = true)
                if (n > 0) SahneDugmesi(soz("genel.ortak.geriAl"), null, { g.ayar.teravihYaz(gun, n - 1) })
                SahneDugmesi(soz("genel.ortak.kapat"), null, onGeri)
            }
        }
    }
}

/** Farzdan sonra teşrik tekbiri: üç satır birlikte söylenir, yolun kaçıncı vaktinde olunduğu görünür. */
@Composable
fun TesrikEkrani(g: PanoGirdisi, rehber: (RehberHedefi) -> Unit, onGeri: () -> Unit) {
    BackHandler(onBack = onGeri)
    val baglam = LocalContext.current
    val dil = stringResource(R.string.dil_kodu)
    val p = panoAni(g)
    val satirlar = remember { OkumaDeposu.al(baglam).tesrik }
    val ses = remember { RehberSesi(baglam, dil) }
    DisposableEffect(Unit) { onDispose { ses.kapat() } }
    var tur by remember { mutableIntStateOf(0) }
    var okunan by remember { mutableIntStateOf(-1) }
    LaunchedEffect(tur) {
        if (tur == 0) return@LaunchedEffect
        try {
            for (i in satirlar.indices) {
                okunan = i
                if (ses.calVeBekle("tesrik-${i + 1}") != RehberSesi.BITTI) break
            }
        } finally {
            okunan = -1
        }
    }
    val sira = g.ozel.tesrikSirasi(p.durum.tarih, p.durum.aktif)
    Box(Modifier.fillMaxSize()) {
        Sahne(SahneTarifi(R.drawable.sahne_bayram, CanliCizim.BAYRAM), p.simdi)
        Column(Modifier.fillMaxSize().background(Color(0xA6060A1C)).padding(start = 56.dp, top = 44.dp, end = 56.dp, bottom = 35.dp)) {
            SahneYazisi(soz("ozelGun.tesrik"), 40.sp)
            SahneYazisi(soz("ozelGun.tesrikNeZaman"), 23.sp, Modifier.widthIn(max = 720.dp), satir = 2, agirlik = FontWeight.Medium, buyuk = false, enKucuk = .7f)
            Spacer(Modifier.height(12.dp))
            satirlar.forEachIndexed { i, o ->
                Row(
                    Modifier.weight(1f).alpha(if (okunan < 0 || okunan == i) 1f else .4f),
                    horizontalArrangement = Arrangement.spacedBy(28.dp), verticalAlignment = Alignment.CenterVertically,
                ) {
                    SahneYazisi(o.ar, 46.sp, Modifier.weight(1f), agirlik = FontWeight.Normal, buyuk = false)
                    o.okunus(dil)?.let { SahneYazisi(it, 30.sp, Modifier.weight(1f), renk = ALTIN, buyuk = false, enKucuk = .5f) }
                }
            }
            if (sira != null) Row(Modifier.padding(vertical = 12.dp), horizontalArrangement = Arrangement.spacedBy(7.dp), verticalAlignment = Alignment.CenterVertically) {
                for (i in 1..OzelGunler.TESRIK_VAKIT_SAYISI) Box(Modifier.size(if (i == sira) 15.dp else 9.dp).background(if (i <= sira) ALTIN else Color(0x59FFFFFF), CircleShape))
                SahneYazisi("$sira/${OzelGunler.TESRIK_VAKIT_SAYISI}".yerelRakam(), 20.sp, Modifier.padding(start = 8.dp), buyuk = false)
            }
            val odak = remember { FocusRequester() }
            IlkOdak(odak)
            Row(horizontalArrangement = Arrangement.spacedBy(14.dp)) {
                val caliyor = okunan >= 0
                SahneDugmesi(
                    soz(if (caliyor) "rehber.sayfa.dugme.durdur" else "rehber.sayfa.dugme.oynat"), if (caliyor) R.drawable.ic_durdur else R.drawable.ic_ses,
                    { if (caliyor) ses.sus() else tur++ }, Modifier.focusRequester(odak), ana = true,
                )
                SahneDugmesi(stringResource(R.string.rehber_baslik), R.drawable.ic_rehber, { rehber(RehberHedefi("tesrik")) })
                SahneDugmesi(soz("genel.ortak.kapat"), null, onGeri)
            }
        }
    }
}

/** Orucun niyeti; [gun] tutulacak gündür. */
@Composable
fun NiyetEkrani(g: PanoGirdisi, gun: LocalDate, onGeri: () -> Unit) {
    val dil = stringResource(R.string.dil_kodu)
    val p = panoAni(g)
    val v = remember(gun) { VakitHesabi.hesapla(g.il.lat, g.il.lng, gun, g.il.hesap) }
    val saatler = "${Vakit.IMSAK.ad(dil)} ${Bicim.saat(v.imsak, p.bolge)}, ${stringResource(R.string.imsakiye_iftar)} ${Bicim.saat(v.aksam, p.bolge)}"
    SoruSahnesi(
        SahneTarifi(R.drawable.sahne_sahur, CanliCizim.SAHUR), stringResource(R.string.oruc_niyet), soz("rehber.sayfa.niyet.kalben"),
        listOf(Dugme(stringResource(R.string.tamam), R.drawable.ic_tamam, onGeri)),
        onGeri = onGeri, ust = "${Bicim.tarih(gun, dil)}\n$saatler".yerelRakam(),
    )
}

/** Telefondaki `UygulamaSabitleri.ts > DESTEK_EPOSTA` ile aynı adres. */
private const val ADRES = "support@furkanisikay.com"

/** Televizyonda mektup yazılmaz: konu kumandayla seçilir, kare kod telefonda mektubu açar. */
@Composable
fun YazEkrani(onGeri: () -> Unit) {
    BackHandler(onBack = onGeri)
    val konular = listOf(soz("genel.tani.sayfa.istek") to R.drawable.ic_mektup, soz("genel.tani.sayfa.sorun") to R.drawable.ic_mektup)
    var konu by remember { mutableIntStateOf(0) }
    val qr = rememberQr("mailto:$ADRES?subject=${Uri.encode("Televizyon: ${konular[konu].first}")}") ?: return
    Box(Modifier.fillMaxSize()) {
        Sahne(SahneTarifi(R.drawable.sahne_yatsi), 0)
        Row(
            Modifier.fillMaxSize().background(Color(0xB3060A1C)).padding(start = 56.dp, top = 75.dp, end = 72.dp, bottom = 60.dp),
            horizontalArrangement = Arrangement.spacedBy(48.dp), verticalAlignment = Alignment.CenterVertically,
        ) {
            Column(Modifier.weight(1f)) {
                SahneYazisi(soz("genel.ekranlar.TaniGeriBildirim"), 64.sp, satir = 2)
                Spacer(Modifier.height(14.dp))
                Row(horizontalArrangement = Arrangement.spacedBy(14.dp), verticalAlignment = Alignment.CenterVertically) {
                    Ikon(R.drawable.ic_telefon, ALTIN, 44.dp)
                    SahneYazisi(soz("cihaz.ekle.kodOkut"), 28.sp, satir = 2, agirlik = FontWeight.Medium, buyuk = false)
                }
                Spacer(Modifier.height(24.dp))
                val odak = remember { FocusRequester() }
                IlkOdak(odak)
                Row(horizontalArrangement = Arrangement.spacedBy(14.dp)) {
                    konular.forEachIndexed { i, (ad, ikon) ->
                        SahneDugmesi(
                            ad, if (i == konu) R.drawable.ic_tamam else ikon, { konu = i },
                            Modifier.onFocusChanged { if (it.isFocused) konu = i }.then(if (i == 0) Modifier.focusRequester(odak) else Modifier),
                        )
                    }
                }
                Spacer(Modifier.height(14.dp))
                SahneYazisi(ADRES, 20.sp, renk = SOLUK, buyuk = false)
            }
            Canvas(Modifier.size(300.dp).background(Color.White, RoundedCornerShape(24.dp)).padding(22.dp)) { qrCiz(qr, 0f, Color(0xFF0D1A2B), Color(0xFF0D1A2B)) }
        }
    }
}
