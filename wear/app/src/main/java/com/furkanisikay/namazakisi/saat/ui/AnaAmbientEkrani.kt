package com.furkanisikay.namazakisi.saat.ui

import android.os.Build
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.padding
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import com.furkanisikay.namazakisi.saat.cekirdek.AmbientKaydirma
import com.furkanisikay.namazakisi.saat.cekirdek.SaatPaleti
import com.furkanisikay.namazakisi.saat.cekirdek.SahneKarari

/**
 * Ana ekranın always-on (ambient) görünümü. Düşük güç kuralları (tesbihatla aynı):
 * siyah zemin, resim ve renk YOK (acil/kerahat dahil); günün halkası ince gri çizgi, dış
 * hatlı rakam ve gri yazı; saniye yok. Zamanı `onUpdateAmbient` (≈ dakikada bir)
 * ilerletir. Burn-in kaydırması `AmbientKaydirma`'dan; API 36+'da sistem kaydırır.
 * Düşük bitli ekranda gri de kullanılmaz (iki tonlu panel griyi titreterek çizer).
 *
 * Etkileşimli ağaç ambient'te kompozisyondan ÇIKAR (AnaAktivite); dokunuş gelmez.
 */
@Composable
fun AnaAmbientEkrani(e: SahneKarari.Ekran?, bilgi: String, simdi: Long, ambient: AmbientDurumu) {
    val kaydirma = AmbientKaydirma.kaydirma(ambient.adim, ambient.burnInKorumasi, Build.VERSION.SDK_INT)
    val ana = renk(SaatPaleti.AMBIENT_METIN)
    val ikincil = if (ambient.dusukBit) Color.White else renk(SaatPaleti.AMBIENT_IKINCIL)
    val iz = if (ambient.dusukBit) Color.White else renk(SaatPaleti.AMBIENT_IZ)

    SaatTemasi {
        Box(
            Modifier
                .fillMaxSize()
                .background(Color.Black)
                .semantics { contentDescription = e?.aciklama ?: bilgi },
        ) {
            Box(Modifier.fillMaxSize().offset(kaydirma.xDp.dp, kaydirma.yDp.dp)) {
                if (e != null) {
                    // Kılınan vaktin çizgisi biraz daha açık; düşük bitli ekranda fark kalınlıktadır.
                    Canvas(Modifier.fillMaxSize()) {
                        halkaCiz(
                            e.halka, e.noktaAcisi, kalinlik = 0.007f,
                            yayRengi = { _, d -> if (d.kilindi) ikincil else iz }, noktaRengi = ana,
                        )
                    }
                }
                SaatYazisi(simdi, ikincil)
                Column(
                    horizontalAlignment = Alignment.CenterHorizontally,
                    modifier = Modifier.align(Alignment.Center).fillMaxWidth(0.74f).padding(bottom = 4.dp),
                ) {
                    if (e == null) {
                        SigdirilanMetin(yerelRakam(bilgi), enFazla = sinirliBoyut(0.075f), renk = ikincil, enCokSatir = 4)
                        return@Column
                    }
                    SigdirilanMetin(e.ust, enFazla = sinirliBoyut(0.085f), renk = ikincil, enAz = sabitBoyut(0.05f))
                    // Saniye yok, rakamlar yalnız kontur (piksel ışığı az).
                    e.sayac?.let {
                        SureGosterimi(
                            sayac = it,
                            saniyeGoster = false,
                            rakamRengi = ana,
                            birimRengi = ikincil,
                            saniyeRengi = ikincil,
                            rakamStili = RAKAM.copy(drawStyle = Stroke(width = 2f)),
                            rakamAgirligi = FontWeight.Medium,
                            birimAgirligi = FontWeight.Light,
                        )
                    }
                    (e.alt as? SahneKarari.Alt.Metin)?.let {
                        SigdirilanMetin(it.yazi, enFazla = sinirliBoyut(0.07f), renk = ikincil, enAz = sabitBoyut(0.05f))
                    }
                }
            }
        }
    }
}
