package com.furkanisikay.namazakisi.tv.ui

import androidx.activity.compose.BackHandler
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.tween
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.MutableState
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.focus.focusRequester
import androidx.compose.ui.focus.onFocusChanged
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.input.key.Key
import androidx.compose.ui.input.key.KeyEventType
import androidx.compose.ui.input.key.key
import androidx.compose.ui.input.key.onPreviewKeyEvent
import androidx.compose.ui.input.key.type
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.tv.material3.ClickableSurfaceDefaults
import androidx.tv.material3.LocalContentColor
import androidx.tv.material3.Surface
import com.furkanisikay.namazakisi.tv.R
import com.furkanisikay.namazakisi.tv.cekirdek.AnlikSahne
import com.furkanisikay.namazakisi.tv.cekirdek.Bicim
import com.furkanisikay.namazakisi.tv.cekirdek.Vakit
import com.furkanisikay.namazakisi.tv.cekirdek.tvDili
import com.furkanisikay.namazakisi.tv.veri.EkranAcik

/** Kalınan satır, başka ekrandan dönünce de seçili olsun diye dışarıda tutulur. */
enum class Ayar { TELEFON, SEHIR, GIRINCE, EZAN, EKRAN, GECE, SAHUR, ORUC, KIBLE, ACILIS, YAZ }

/** @property secenekli sol/sağ değeri değiştirir; değilse satır başka ekrana gider. */
private class AyarSatiri(val kimlik: Ayar, val ikon: Int, val ad: String, val deger: String, val secenekli: Boolean, val degis: (Int) -> Unit)

/** Ayarlar; değişen her ayarın sonucu solda canlı görünür. */
@Composable
fun AyarlarEkrani(
    g: PanoGirdisi,
    telefonVar: Boolean,
    onTelefon: () -> Unit,
    onSehir: () -> Unit,
    izinVar: Boolean,
    onIzin: (Izin) -> Unit,
    onSahur: () -> Unit,
    kalinan: MutableState<Ayar>,
    git: (Ekran) -> Unit,
    onGeri: () -> Unit,
) {
    BackHandler(onBack = onGeri)
    val dil = stringResource(R.string.dil_kodu)
    val p = panoAni(g)
    val ayar = g.ayar
    var secili by kalinan
    val ilk = remember { secili }
    val odak = remember { FocusRequester() }
    IlkOdak(odak)
    val sagdanSola = LocalLayoutDirection.current == LayoutDirection.Rtl

    val kapali = stringResource(R.string.ayar_kapali)
    val satirlar = listOfNotNull(
        AyarSatiri(Ayar.TELEFON, R.drawable.ic_telefon, stringResource(R.string.ayar_telefonunuz), stringResource(if (telefonVar) R.string.ayar_bagli else R.string.ayar_baglanin), false) { onTelefon() },
        AyarSatiri(Ayar.SEHIR, R.drawable.ic_konum, stringResource(R.string.ayar_sehir), g.il.ad, false) { onSehir() },
        AyarSatiri(
            Ayar.GIRINCE, R.drawable.ic_girince, stringResource(R.string.ayar_vakit_girince),
            stringResource(if (ayar.vakitSahnesi) R.string.ayar_sahne_acilsin else R.string.ayar_ekran_degismesin), true,
        ) {
            ayar.vakitSahnesi = !ayar.vakitSahnesi
            if (ayar.vakitSahnesi && !izinVar) onIzin(Izin.VAKIT)
        },
        AyarSatiri(Ayar.EZAN, R.drawable.ic_ses, stringResource(R.string.ezan), stringResource(ayar.ezan.ad), false) { git(Ekran.EZAN) },
        AyarSatiri(
            Ayar.EKRAN, R.drawable.ic_ekran, stringResource(R.string.ayar_ekran_acik),
            when (ayar.ekranAcik) {
                EkranAcik.BIR_SAAT -> tvDili(dil).saatSesli(1).yerelRakam()
                EkranAcik.AKSAMA_KADAR -> stringResource(R.string.ayar_aksama_kadar)
                EkranAcik.TELEVIZYON -> stringResource(R.string.ayar_televizyon_karar)
            },
            true,
        ) { yon -> ayar.ekranAcik = EkranAcik.entries[Math.floorMod(ayar.ekranAcik.ordinal + yon, EkranAcik.entries.size)] },
        AyarSatiri(
            Ayar.GECE, R.drawable.ic_gece, stringResource(R.string.ayar_gece),
            stringResource(if (ayar.geceKisilsin) R.string.ayar_gece_kisilsin else R.string.ayar_gece_parlak), true,
        ) { ayar.geceKisilsin = !ayar.geceKisilsin },
        // Ramazan tablosu yalnız Türkiye'yi bilir.
        if (g.turkiye) AyarSatiri(Ayar.SAHUR, R.drawable.ic_sahur, stringResource(R.string.ayar_sahur), if (ayar.sahur && izinVar) stringResource(R.string.ayar_sahur_acilsin) else kapali, true) {
            if (ayar.sahur && izinVar) ayar.sahur = false else if (izinVar) { ayar.sahur = true; onSahur() } else onIzin(Izin.SAHUR)
        } else null,
        if (g.turkiye) AyarSatiri(Ayar.ORUC, R.drawable.ic_imsakiye, stringResource(R.string.oruc_soru), if (ayar.orucSor) stringResource(R.string.oruc_sorulsun) else kapali, true) {
            ayar.orucSor = !ayar.orucSor
        } else null,
        AyarSatiri(Ayar.KIBLE, R.drawable.ic_kible, stringResource(R.string.kible), "", false) { git(Ekran.KIBLE) },
        AyarSatiri(Ayar.ACILIS, R.drawable.ic_acilis, stringResource(R.string.ayar_acilis), if (ayar.acilis && izinVar) stringResource(R.string.ayar_acilis_gorunsun) else kapali, true) {
            if (ayar.acilis && izinVar) ayar.acilis = false else if (izinVar) ayar.acilis = true else onIzin(Izin.ACILIS)
        },
        AyarSatiri(Ayar.YAZ, R.drawable.ic_mektup, soz("genel.ekranlar.TaniGeriBildirim"), "", false) { git(Ekran.YAZ) },
    )

    Box(Modifier.fillMaxSize()) {
        val girinceBakiliyor = (secili == Ayar.GIRINCE || secili == Ayar.EZAN) && ayar.vakitSahnesi
        Sahne(
            when {
                girinceBakiliyor -> vakitSahnesi(Vakit.AKSAM, kandil = true)
                secili == Ayar.GECE -> vakitSahnesi(Vakit.YATSI)
                else -> vakitSahnesi(AnlikSahne.gok(p.durum, p.simdi))
            },
            p.simdi,
        )
        val karart by animateFloatAsState(if (secili == Ayar.GECE && ayar.geceKisilsin) .45f else 0f, tween(700), label = "gece")
        Box(Modifier.fillMaxSize().background(Color(0xFF02040A).copy(alpha = karart)).yaziPerdesi(0f, sagdanSola)) {
            Box(Modifier.width(470.dp)) {
                UstSatir(g.il.ad)
                when {
                    girinceBakiliyor -> SahneYazisi(
                        stringResource(R.string.vakit_girdi, Vakit.AKSAM.ad(dil)), 65.sp,
                        Modifier.padding(start = 56.dp, top = 95.dp).widthIn(max = 380.dp), satir = 3,
                    )
                    secili == Ayar.GECE -> SaatVeKalan("23:40", null, null, saatBoyu = 110.sp)
                    else -> SaatVeKalan(Bicim.saat(p.simdi, p.bolge), kalanMetni(p.durum), null, saatBoyu = 110.sp)
                }
            }
        }
        Column(
            Modifier
                .align(Alignment.CenterEnd)
                .width(480.dp)
                .fillMaxHeight()
                .background(Color(0xDB090F1E))
                .padding(start = 26.dp, top = 36.dp, end = 34.dp, bottom = 27.dp),
            verticalArrangement = Arrangement.spacedBy(5.dp),
        ) {
            SahneYazisi(stringResource(R.string.ayarlar), 36.sp, Modifier.padding(start = 17.dp, bottom = 12.dp))
            Column(Modifier.weight(1f).verticalScroll(rememberScrollState()).padding(vertical = 3.dp), verticalArrangement = Arrangement.spacedBy(5.dp)) {
                for (s in satirlar) Satir(s, sagdanSola, Modifier.height(62.dp).then(if (s.kimlik == ilk) Modifier.focusRequester(odak) else Modifier).onFocusChanged { if (it.isFocused) secili = s.kimlik })
            }
        }
    }
}

@Composable
private fun Satir(s: AyarSatiri, sagdanSola: Boolean, modifier: Modifier) {
    Surface(
        onClick = { s.degis(1) },
        shape = ClickableSurfaceDefaults.shape(RoundedCornerShape(17.dp)),
        colors = ClickableSurfaceDefaults.colors(
            containerColor = Color.Transparent, contentColor = Color.White,
            focusedContainerColor = Color.White, focusedContentColor = ODAK_YAZISI,
        ),
        scale = ClickableSurfaceDefaults.scale(focusedScale = 1.02f),
        modifier = modifier.fillMaxWidth().onPreviewKeyEvent { e ->
            val yon = when (e.key) {
                Key.DirectionRight -> if (sagdanSola) -1 else 1
                Key.DirectionLeft -> if (sagdanSola) 1 else -1
                else -> return@onPreviewKeyEvent false
            }
            if (e.type == KeyEventType.KeyDown && (s.secenekli || yon > 0) && e.nativeKeyEvent.repeatCount == 0) s.degis(yon)
            true
        },
    ) {
        val renk = LocalContentColor.current
        Row(Modifier.fillMaxSize().padding(horizontal = 17.dp), horizontalArrangement = Arrangement.spacedBy(13.dp), verticalAlignment = Alignment.CenterVertically) {
            Ikon(s.ikon, renk, 29.dp)
            Column(Modifier.weight(1f)) {
                SahneYazisi(s.ad.yerelRakam(), 23.sp, renk = renk, buyuk = false, enKucuk = .6f)
                if (s.deger.isNotEmpty()) SahneYazisi(s.deger, 22.sp, renk = renk.copy(alpha = .82f), agirlik = FontWeight.Medium, buyuk = false, enKucuk = .6f)
            }
            val ok = if (sagdanSola) "‹" else "›"
            SahneYazisi(if (s.secenekli) "‹ ›" else ok, 26.sp, Modifier.alpha(.5f), renk = renk, buyuk = false)
        }
    }
}
