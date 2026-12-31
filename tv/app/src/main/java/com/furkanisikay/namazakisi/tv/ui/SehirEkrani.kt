package com.furkanisikay.namazakisi.tv.ui

import android.app.Activity
import android.content.ActivityNotFoundException
import android.content.Intent
import android.speech.RecognizerIntent
import androidx.activity.compose.BackHandler
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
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
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.produceState
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.focus.focusRequester
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.input.key.KeyEventType
import androidx.compose.ui.input.key.onPreviewKeyEvent
import androidx.compose.ui.input.key.type
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.LiveRegionMode
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.liveRegion
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.TextUnit
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.tv.material3.ClickableSurfaceDefaults
import androidx.tv.material3.LocalContentColor
import androidx.tv.material3.Surface
import com.furkanisikay.namazakisi.tv.R
import com.furkanisikay.namazakisi.tv.cekirdek.Sehir
import com.furkanisikay.namazakisi.tv.cekirdek.SehirArama
import com.furkanisikay.namazakisi.tv.cekirdek.TvHesap
import com.furkanisikay.namazakisi.tv.cekirdek.Vakit
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import java.util.Locale

private const val SUTUN = 11
private const val KART = 4

private class Sonuc(val q: String, val sehirler: List<Sehir>, val harfler: List<Char>)

/** Şehir arama: yalnız işe yarayan harfler durur, her harfte dört aday tazelenir. Kumandada mikrofon varsa söylenir. */
@Composable
fun SehirEkrani(
    arama: SehirArama?,
    hesapla: (Sehir) -> TvHesap?,
    bulunamadi: Boolean,
    onSec: (Sehir) -> Unit,
    onBul: () -> Unit,
    onGeri: () -> Unit,
) {
    var q by remember { mutableStateOf("") }
    BackHandler { if (q.isEmpty()) onGeri() else q = q.dropLast(1).trimEnd() }
    val dil = stringResource(R.string.dil_kodu)
    val yerel = remember(dil) { Locale.forLanguageTag(dil) }
    val ev = remember(arama) { arama?.let(::tahminEt) }
    val sonuc by produceState<Sonuc?>(null, arama, q) {
        val a = arama ?: return@produceState
        val sorgu = q
        value = withContext(Dispatchers.Default) {
            // Harf yokken televizyonun saat dilimindekiler önerilir.
            val e = a.eslesen(sorgu)
            val aday = if (sorgu.isEmpty() && ev != null) e.filter { it.bolge == ev.bolge } else e
            Sonuc(sorgu, a.sirala(aday, sorgu, ev?.ulke, KART), a.harfler(e, sorgu))
        }
    }
    val baglam = LocalContext.current
    val dinle = remember(dil) {
        Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH)
            .putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_WEB_SEARCH)
            .putExtra(RecognizerIntent.EXTRA_LANGUAGE, dil)
    }
    var sesVar by remember { mutableStateOf(dinle.resolveActivity(baglam.packageManager) != null) }
    var anlasilmadi by remember { mutableStateOf(false) }
    val ses = rememberLauncherForActivityResult(ActivityResultContracts.StartActivityForResult()) { r ->
        if (r.resultCode != Activity.RESULT_OK) return@rememberLauncherForActivityResult
        val sozler = r.data?.getStringArrayListExtra(RecognizerIntent.EXTRA_RESULTS).orEmpty()
        val bulunan = sozler.firstNotNullOfOrNull { arama?.soylenen(it) }
        anlasilmadi = bulunan == null
        q = bulunan ?: ""
    }

    val s = sonuc
    val ilkHarf = remember { FocusRequester() }
    val ilkKart = remember { FocusRequester() }
    // Basılan harf ızgaradan kalkabilir: odak her sonuçta ilk harfe, harf kalmadıysa ilk adaya gider.
    LaunchedEffect(s) { if (s != null) (if (s.harfler.isEmpty()) ilkKart else ilkHarf).dene() }

    Box(
        Modifier.fillMaxSize().onPreviewKeyEvent { e ->
            // Klavyeli kumanda ve telefondan kumanda uygulaması harfi kendisi yollar.
            val c = SehirArama.anahtar(e.nativeKeyEvent.unicodeChar.takeIf { it > 32 }?.toChar()?.toString() ?: "").firstOrNull()
            val uyar = c != null && s?.harfler?.contains(c) == true
            if (uyar && e.type == KeyEventType.KeyDown) q = s!!.q + c
            uyar
        },
    ) {
        Sahne(vakitSahnesi(Vakit.AKSAM), 0)
        Column(
            Modifier.fillMaxSize().background(Color(0x9E050A18)).padding(start = 52.dp, top = 30.dp, end = 52.dp, bottom = 14.dp),
            verticalArrangement = Arrangement.spacedBy(8.dp),
        ) {
            val yazilan = q.isNotEmpty()
            SahneYazisi(
                when {
                    yazilan -> yaziliHali(q, s?.sehirler?.firstOrNull())
                    anlasilmadi || bulunamadi -> stringResource(R.string.ilk_bulunamadi)
                    else -> stringResource(R.string.sehir_secin)
                },
                if (yazilan) 60.sp else 38.sp, Modifier.height(74.dp).semantics { liveRegion = LiveRegionMode.Polite },
            )
            Row(Modifier.fillMaxWidth().height(140.dp), horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                for (i in 0 until KART) {
                    val sehir = s?.sehirler?.getOrNull(i)
                    if (sehir == null) Spacer(Modifier.weight(1f))
                    else SehirKarti(sehir, aksamMetni(sehir, hesapla(sehir), dil), yerel, Modifier.weight(1f).then(if (i == 0) Modifier.focusRequester(ilkKart) else Modifier)) { onSec(sehir) }
                }
            }
            Spacer(Modifier.weight(1f))
            if (s != null) {
                val tuslar = buildList<Tus> {
                    if (sesVar) add(Tus(null, R.drawable.ic_mikrofon, stringResource(R.string.ara_soyleyin)) {
                        try {
                            ses.launch(dinle)
                        } catch (_: ActivityNotFoundException) {
                            sesVar = false
                        }
                    })
                    add(Tus(null, R.drawable.ic_konum, stringResource(R.string.ilk_sehrimi_bul), onBul))
                    s.harfler.forEach { c -> add(Tus(if (c == ' ') "␣" else c.uppercase(Locale.ROOT), null, c.toString()) { q = s.q + c }) }
                }
                val ilk = tuslar.indexOfFirst { it.harf != null }
                tuslar.chunked(SUTUN).forEachIndexed { satir, dizi ->
                    Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        dizi.forEachIndexed { i, t -> HarfTusu(t, Modifier.weight(1f).then(if (satir * SUTUN + i == ilk) Modifier.focusRequester(ilkHarf) else Modifier)) }
                        repeat(SUTUN - dizi.size) { Spacer(Modifier.weight(1f)) }
                    }
                }
            }
            // Veri lisansları atıf ister; özel ad oldukları için çevrilmez.
            SahneYazisi("© OpenStreetMap · GeoNames", 13.sp, Modifier.align(Alignment.End), renk = Color(0xB3FFFFFF), buyuk = false)
        }
    }
}

/** "san" yazılınca ilk aday Şanlıurfa ise "Şan" görünür. */
private fun yaziliHali(q: String, aday: Sehir?): String =
    if (aday != null && aday.anahtar.startsWith(q) && aday.anahtar.length == aday.ad.length) aday.ad.take(q.length)
    else q.replaceFirstChar { it.uppercase(Locale.ROOT) }

private class Tus(val harf: String?, val ikon: Int?, val aciklama: String, val bas: () -> Unit)

@Composable
private fun HarfTusu(t: Tus, modifier: Modifier) = Kutu(t.bas, 16, modifier.height(50.dp).semantics { contentDescription = t.aciklama }) {
    val renk = LocalContentColor.current
    Box(Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
        if (t.ikon != null) Ikon(t.ikon, renk, 28.dp) else SahneYazisi(t.harf!!, 29.sp, renk = renk)
    }
}

@Composable
private fun SehirKarti(s: Sehir, aksam: String?, yerel: Locale, modifier: Modifier, onSec: () -> Unit) = Kutu(onSec, 18, modifier) {
    val renk = LocalContentColor.current
    @Composable
    fun satir(metin: String, boy: TextUnit) = SahneYazisi(metin, boy, renk = renk, agirlik = FontWeight.Medium, buyuk = false, enKucuk = .7f)
    Column(Modifier.fillMaxSize().padding(horizontal = 17.dp, vertical = 14.dp)) {
        SahneYazisi(s.ad, 31.sp, renk = renk, satir = 1, enKucuk = .6f)
        satir(s.il ?: Locale.Builder().setRegion(s.ulke).build().getDisplayCountry(yerel), 21.sp)
        Spacer(Modifier.weight(1f))
        aksam?.let { satir(it.yerelRakam(), 21.sp) }
    }
}

@Composable
private fun Kutu(onClick: () -> Unit, kose: Int, modifier: Modifier, icerik: @Composable () -> Unit) = Surface(
    onClick = onClick,
    shape = ClickableSurfaceDefaults.shape(RoundedCornerShape(kose.dp)),
    colors = ClickableSurfaceDefaults.colors(
        containerColor = Color(0xB80A1224), contentColor = Color.White,
        focusedContainerColor = Color.White, focusedContentColor = ODAK_YAZISI,
    ),
    scale = ClickableSurfaceDefaults.scale(focusedScale = 1.05f),
    modifier = modifier,
) { icerik() }
