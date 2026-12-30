package com.furkanisikay.namazakisi.saat.ui

import android.content.Intent
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableLongStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.font.FontWeight
import androidx.wear.compose.material3.Text
import com.furkanisikay.namazakisi.saat.R
import com.furkanisikay.namazakisi.saat.cekirdek.saatDili
import com.furkanisikay.namazakisi.saat.cekirdek.SaatPaleti
import com.furkanisikay.namazakisi.saat.cekirdek.UyandirmaKaydi
import com.furkanisikay.namazakisi.saat.cekirdek.VakitHesabi
import com.furkanisikay.namazakisi.saat.hatirlatma.UyandirmaAlicisi
import com.furkanisikay.namazakisi.saat.veri.YukDeposu
import kotlinx.coroutines.delay

/**
 * Sessiz uyandırma ekranı (saat W3, fikir 2) — bildirime dokununca açılır, kilit
 * ekranının üstünde ve ekranı uyandırarak. İki büyük düğme: Kıldım / Kapat (ERTELE YOK,
 * sahip kararı 2026-10-19). Düğme işi `UyandirmaAlicisi`'ne
 * devreder (tek gövde) ve ekran kapanır. Uyandırma metni ibadete çağrıdır ("sen" + emir
 * kipi telefonda üretilir); düğmeler arayüz dilidir.
 */
class UyandirmaAktivite : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setShowWhenLocked(true)
        setTurnScreenOn(true)
        val id = intent.getStringExtra(UyandirmaAlicisi.ID)
        val kayit = YukDeposu(this).yuk()?.uyandirma?.firstOrNull { it.id == id }
        if (id == null || kayit == null) {
            finish()
            return
        }
        fun gonder(islem: String) {
            sendBroadcast(Intent(this, UyandirmaAlicisi::class.java).setAction(islem).putExtra(UyandirmaAlicisi.ID, id))
            finish()
        }
        setContent {
            SaatTemasi {
                UyandirmaIcerigi(
                    kayit,
                    onKildim = { gonder(UyandirmaAlicisi.KILDIM) },
                    onKapat = { gonder(UyandirmaAlicisi.KAPAT) },
                )
            }
        }
    }

    /** singleTop: ekran açıkken gelen yeni uyandırma eskisinin düğmelerine düşmesin. */
    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        setIntent(intent)
        recreate()
    }
}

@Composable
private fun UyandirmaIcerigi(kayit: UyandirmaKaydi, onKildim: () -> Unit, onKapat: () -> Unit) {
    val dil = stringResource(R.string.dil_kodu)
    val vakit = if (kayit.nafile) "yatsi" else "imsak"
    val ad = if (kayit.nafile) kayit.baslik else VakitHesabi.ad("imsak", dil)
    var simdi by remember { mutableLongStateOf(System.currentTimeMillis()) }
    LaunchedEffect(Unit) {
        while (true) {
            delay(60_000 - System.currentTimeMillis() % 60_000)
            simdi = System.currentTimeMillis()
        }
    }
    val saat = VakitHesabi.saat(simdi)
    // Sabahın sonu güneş, teheccüdün sonu imsaktır.
    val kalan = "${saatDili(dil).giriseUzun(if (kayit.nafile) "imsak" else "gunes")} " +
        VakitHesabi.kalanMetni((kayit.sonMs - simdi).coerceAtLeast(0), dil)
    Box(Modifier.fillMaxSize().background(Color.Black)) {
        SahneZemini(vakit, kandil = true, fener = false)
        YaziBlogu(aciklama = "$ad, $saat. $kalan") {
            AdSatiri(ad, renk(SaatPaleti.vakitRengi(vakit)))
            Text(yerelRakam(saat), style = RAKAM, fontSize = sabitBoyut(0.20f), fontWeight = FontWeight.SemiBold, color = Color.White, maxLines = 1)
            AltYazi(kalan)
        }
        AltSira {
            SahneDugmesi(
                onKildim, stringResource(R.string.uyandirma_kildim_aciklama),
                simge = R.drawable.ic_tamam, etiket = stringResource(R.string.kildim), tur = DugmeTuru.ANA, enCokGenislik = yuzde(42f),
            )
            SahneDugmesi(onKapat, stringResource(R.string.uyandirma_kapat_aciklama), simge = R.drawable.ic_kapat)
        }
    }
}
