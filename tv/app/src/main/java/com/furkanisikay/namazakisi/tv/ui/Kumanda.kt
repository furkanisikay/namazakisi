package com.furkanisikay.namazakisi.tv.ui

import androidx.compose.foundation.focusable
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.height
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.focus.focusRequester
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.input.key.Key
import androidx.compose.ui.input.key.KeyEventType
import androidx.compose.ui.input.key.key
import androidx.compose.ui.input.key.onPreviewKeyEvent
import androidx.compose.ui.input.key.type
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.TextUnit
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.furkanisikay.namazakisi.tv.R
import com.furkanisikay.namazakisi.tv.cekirdek.Okuma
import com.furkanisikay.namazakisi.tv.veri.Sozluk

enum class Yon { ONCEKI, SONRAKI, YUKARI, ASAGI, TAMAM }

/**
 * Düğmesiz ekranın kumandası: yönler ve OK. [tus] true dönerse tuşun bırakılışı da yutulur.
 * Sağdan sola dillerde sol ve sağ yer değiştirir. Basılı tutulan OK bir kez sayılır.
 */
@Composable
fun Modifier.kumanda(tus: (Yon) -> Boolean): Modifier {
    val sagdanSola = LocalLayoutDirection.current == LayoutDirection.Rtl
    val odak = remember { FocusRequester() }
    var yutulan by remember { mutableStateOf<Key?>(null) }
    IlkOdak(odak)
    return onPreviewKeyEvent { e ->
        val t = when (e.key) {
            Key.DirectionLeft -> if (sagdanSola) Yon.SONRAKI else Yon.ONCEKI
            Key.DirectionRight -> if (sagdanSola) Yon.ONCEKI else Yon.SONRAKI
            Key.DirectionUp -> Yon.YUKARI
            Key.DirectionDown -> Yon.ASAGI
            Key.DirectionCenter, Key.Enter, Key.NumPadEnter, Key.MediaPlayPause -> Yon.TAMAM
            else -> return@onPreviewKeyEvent false
        }
        if (e.type == KeyEventType.KeyUp) return@onPreviewKeyEvent (yutulan == e.key).also { yutulan = null }
        if (t == Yon.TAMAM && e.nativeKeyEvent.repeatCount > 0) return@onPreviewKeyEvent true
        tus(t).also { yutulan = if (it) e.key else null }
    }.focusRequester(odak).focusable()
}

/** Telefonun sözlüğünden metin (`Sozluk`). */
@Composable
fun soz(yol: String, vararg degerler: Pair<String, Any>): String =
    Sozluk.al(LocalContext.current, stringResource(R.string.dil_kodu)).al(yol, *degerler)

val ALTIN = Color(0xFFFFD98A)
val SOLUK = Color(0x9EFFFFFF)

/** Arapçası, okunuşu ve anlamı alt alta. */
@Composable
fun OkumaYazisi(o: Okuma, anlam: String?, modifier: Modifier = Modifier, boy: TextUnit = 62.sp, satir: Int = 3) {
    val okunus = o.okunus(stringResource(R.string.dil_kodu))
    Column(modifier) {
        SahneYazisi(o.ar, boy, Modifier.weight(1f, fill = false), satir = satir, agirlik = FontWeight.Normal, buyuk = false, hiza = TextAlign.Right, enKucuk = .4f)
        if (okunus != null) {
            Spacer(Modifier.height(10.dp))
            SahneYazisi(okunus, 30.sp, renk = ALTIN, satir = satir, buyuk = false, enKucuk = .5f)
        }
        if (anlam != null) {
            Spacer(Modifier.height(8.dp))
            SahneYazisi(anlam, 26.sp, satir = satir, agirlik = FontWeight.Medium, buyuk = false, enKucuk = .5f)
        }
    }
}
