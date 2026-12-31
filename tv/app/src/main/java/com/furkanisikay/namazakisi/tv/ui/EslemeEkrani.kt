package com.furkanisikay.namazakisi.tv.ui

import androidx.activity.compose.BackHandler
import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.LinearEasing
import androidx.compose.animation.core.Spring
import androidx.compose.animation.core.spring
import androidx.compose.animation.core.tween
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.widthIn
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
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.focus.focusRequester
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.LiveRegionMode
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.liveRegion
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.furkanisikay.namazakisi.tv.R
import com.furkanisikay.namazakisi.tv.cekirdek.Il
import com.furkanisikay.namazakisi.tv.cekirdek.Vakit
import com.furkanisikay.namazakisi.tv.veri.KonumDeposu
import com.furkanisikay.namazakisi.tv.veri.TvSunucusu
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch

private sealed class QrDurumu {
    data class Bekliyor(val metin: String) : QrDurumu()
    data object AgYok : QrDurumu()
}

/** Eşleştirmenin aşaması. */
private enum class Asama { QR, ONAY_SORULUYOR, EKLENIYOR, EKLENDI, SAKLANAMADI }

/** Bu sürede telefondan ses çıkmazsa "Telefonunuz bulunamadı" denir; kod bu sırada da geçerlidir. */
private const val BULUNAMADI_MS = 3 * 60_000L

/** Onay bu sürede telefona ulaşmazsa üye silinir, yeni kod gösterilir. */
private const val TESLIM_MS = 15_000L

/**
 * "Telefonunuzla bağlayın" (eşleştirme v2, tasarım §4.1): TV'nin ilk ve önerilen kurulum yolu.
 *
 * QR'da yalnız GEÇİCİ eşleştirme sırrı vardır (kalıcı anahtar yok). Telefon okur, kendi
 * ekranında "Şu TV'ye bağlanıyorsunuz: <ad>" onayını alır, TV'ye şifreli istek yollar. TV
 * kumandayla "Bu telefonu ekleyelim mi?" sorar; onayda üyeye ÖZEL anahtar üretilir (Keystore
 * ile sarılı saklanır) ve telefona sırla şifreli gider. Telefonun ilk eşitlemesi konumu getirir.
 * QR kareleri dıştan içe katlanıp yeşile döner ve konum iğnesine dönüşür; halka bir kez.
 * Her başarılı eşleşmede sır yenilenir (yeni QR).
 *
 * [donus] ekrana her dönüşte artar: arka planda kapanan sunucunun adresi değişmiş olabilir, kod yenilenir.
 * `onTamam(null)`: telefon konum göndermediyse şehir seçimine gidilir.
 */
@Composable
fun EslemeEkrani(
    sunucu: TvSunucusu,
    konum: KonumDeposu,
    donus: Int,
    onTamam: (Il?) -> Unit,
    onKodla: () -> Unit,
    onIlSec: () -> Unit,
    onGeri: (() -> Unit)?,
) {
    if (onGeri != null) BackHandler(onBack = onGeri)
    val baglam = LocalContext.current
    val animasyon = remember { animasyonAcik(baglam) }
    val mantik = sunucu.mantik

    var deneme by remember { mutableIntStateOf(0) }
    var durum by remember { mutableStateOf<QrDurumu?>(null) }
    var asama by remember { mutableStateOf(Asama.QR) }
    var cihazAdi by remember { mutableStateOf<String?>(null) }
    var olaySayaci by remember { mutableIntStateOf(0) }
    var gelen by remember { mutableStateOf<Il?>(null) }
    var bulunamadi by remember { mutableStateOf(false) }
    var uye by remember { mutableStateOf<String?>(null) }

    /** Eski telefonun konumu değil, yalnız yeni telefon haber verdikten sonraki konum. */
    fun yeniKonum(): Il? =
        if (sunucu.depo.ozetler().any { it.uye == uye && it.sonHaberMs > 0 }) konum.telefondanGelen() else null

    fun telefonGitti() {
        asama = Asama.QR
        bulunamadi = true
        deneme++
    }

    val ilkDonus = remember { donus }
    LaunchedEffect(donus) { if (donus != ilkDonus && asama == Asama.QR) deneme++ }

    LaunchedEffect(asama) {
        if (asama != Asama.EKLENIYOR) return@LaunchedEffect
        delay(TESLIM_MS)
        uye?.let(sunucu.depo::uyeSil)
        telefonGitti()
    }

    LaunchedEffect(asama, bulunamadi) {
        if (asama == Asama.QR && !bulunamadi) {
            delay(BULUNAMADI_MS)
            bulunamadi = true
        }
    }

    DisposableEffect(deneme) {
        val sir = mantik.eslesmeyiAc()
        val metin = sunucu.qrMetni(sir)
        durum = if (metin != null) QrDurumu.Bekliyor(metin) else QrDurumu.AgYok
        sunucu.olay = { olaySayaci++ }
        onDispose {
            sunucu.olay = null
            mantik.eslesmeyiKapat()
            if (!sunucu.depo.uyeVarMi()) sunucu.kapat()
        }
    }

    // Sunucudan gelen her olayda (istek, onay teslimi, ilk eşitleme) aşamayı yeniden değerlendir.
    LaunchedEffect(olaySayaci) {
        val bekleyen = mantik.onayBekleyen
        if (asama == Asama.QR && bekleyen != null) {
            cihazAdi = bekleyen
            asama = Asama.ONAY_SORULUYOR
        }
        if (asama == Asama.EKLENIYOR && mantik.onayTeslimEdildi) asama = Asama.EKLENDI
        if (asama == Asama.EKLENDI && gelen == null) gelen = yeniKonum()
    }

    // Eklendi: ilk eşitleme (konum) en çok 8 sn beklenir, sonra sahne + pano.
    LaunchedEffect(asama) {
        if (asama != Asama.EKLENDI) return@LaunchedEffect
        repeat(16) {
            if (gelen != null) return@repeat
            delay(500)
            gelen = yeniKonum()
        }
        if (gelen == null) {
            mantik.oturumuYenile()
            onTamam(konum.seciliIl())
        }
    }

    // --- Başarı sahnesi (tek seferlik) ---
    val katlanma = remember { Animatable(0f) }
    val igne = remember { Animatable(0f) }
    val halka = remember { Animatable(0f) }
    LaunchedEffect(gelen) {
        val il = gelen ?: return@LaunchedEffect
        if (!animasyon) {
            katlanma.snapTo(1f); igne.snapTo(1f); halka.snapTo(1f)
            delay(1800)
        } else {
            launch { katlanma.animateTo(1f, tween(950, easing = LinearEasing)) }
            delay(800)
            launch { igne.animateTo(1f, spring(dampingRatio = 0.48f, stiffness = Spring.StiffnessMediumLow)) }
            delay(260)
            halka.animateTo(1f, tween(700))
            delay(1500)
        }
        mantik.oturumuYenile()
        onTamam(konum.seciliIl() ?: il)
    }

    val telefon = cihazAdi ?: stringResource(R.string.telefon_varsayilan)
    val sehirSec = Dugme(stringResource(R.string.sehir_secin), R.drawable.ic_konum, onIlSec)
    val kodla = Dugme(stringResource(R.string.kodla_girin), null, onKodla)
    val yenidenDene = Dugme(stringResource(R.string.yeniden_deneyin), R.drawable.ic_telefon) { bulunamadi = false; deneme++ }
    val gece = SahneTarifi(R.drawable.sahne_yatsi)
    val qr = durum
    when {
        asama == Asama.ONAY_SORULUYOR -> {
            val hayir: () -> Unit = {
                mantik.karar(false)
                asama = Asama.QR
                deneme++
            }
            SoruSahnesi(
                vakitSahnesi(Vakit.OGLE), stringResource(R.string.esleme_onay_soru), "$telefon\n${stringResource(R.string.esleme_onay_aciklama)}",
                listOf(
                    Dugme(stringResource(R.string.ekleyin), R.drawable.ic_tamam) {
                        uye = mantik.karar(true)
                        when {
                            uye != null -> asama = Asama.EKLENIYOR
                            mantik.anahtarSaklanamadi -> asama = Asama.SAKLANAMADI
                            else -> telefonGitti()
                        }
                        olaySayaci++
                    },
                    Dugme(stringResource(R.string.hayir), null, hayir),
                ),
                onGeri = hayir,
            )
        }
        asama == Asama.SAKLANAMADI -> SoruSahnesi(
            gece, stringResource(R.string.esleme_tamamlanamadi), stringResource(R.string.esleme_saklanamadi), listOf(sehirSec, kodla), onGeri,
        )
        asama == Asama.QR && qr is QrDurumu.AgYok -> SoruSahnesi(
            gece, stringResource(R.string.ag_yok), stringResource(R.string.ag_yok_aciklama), listOf(yenidenDene, sehirSec, kodla), onGeri,
        )
        asama == Asama.QR && bulunamadi -> SoruSahnesi(
            gece, stringResource(R.string.telefon_bulunamadi), stringResource(R.string.telefon_ayni_wifi), listOf(yenidenDene, sehirSec, kodla),
            onGeri = { bulunamadi = false },
        )
        qr is QrDurumu.Bekliyor -> Box(Modifier.fillMaxSize()) {
            Sahne(vakitSahnesi(Vakit.OGLE), 0)
            Column(
                Modifier.fillMaxSize().yaziPerdesi(1f, LocalLayoutDirection.current == LayoutDirection.Rtl)
                    .padding(start = 56.dp, top = 44.dp, end = 56.dp, bottom = 33.dp),
            ) {
                val bagli = asama == Asama.EKLENDI
                SahneYazisi(
                    stringResource(when { bagli -> R.string.baglandi; asama == Asama.EKLENIYOR -> R.string.esleme_ekleniyor; else -> R.string.kurulum_baslik }, telefon),
                    64.sp, Modifier.widthIn(max = 450.dp).semantics { liveRegion = LiveRegionMode.Polite },
                )
                Spacer(Modifier.height(22.dp))
                Row(Modifier.weight(1f), horizontalArrangement = Arrangement.spacedBy(29.dp)) {
                    QrKarti(qr.metin, katlanma.value, igne.value, halka.value, gelen != null)
                    Column(Modifier.widthIn(max = 200.dp).padding(top = 8.dp)) {
                        gelen?.let { SahneYazisi(it.ad, 40.sp, Modifier.belir()) }
                        SahneYazisi(
                            stringResource(
                                when {
                                    gelen != null -> R.string.baglandi_alt
                                    asama == Asama.QR -> R.string.kurulum_aciklama
                                    else -> R.string.esleme_gonderiyor
                                },
                            ),
                            26.sp, satir = 7, agirlik = FontWeight.Medium, buyuk = false, enKucuk = .6f,
                        )
                    }
                }
                if (asama == Asama.QR) {
                    val odak = remember { FocusRequester() }
                    IlkOdak(odak)
                    FlowRow(
                        Modifier.padding(top = 16.dp),
                        horizontalArrangement = Arrangement.spacedBy(14.dp),
                        verticalArrangement = Arrangement.spacedBy(10.dp),
                    ) {
                        SahneDugmesi(stringResource(R.string.kurulum_telefonsuz), R.drawable.ic_konum, onIlSec, Modifier.focusRequester(odak))
                        SahneDugmesi(kodla.metin, null, onKodla)
                    }
                }
            }
        }
    }
}

/**
 * Kumanda onay penceresinin kartı: ekranın güvenli alanıyla sınırlı (dikey 24 dp pay), içerik
 * ortada. İçine bir [YaziyiSigdir] metin bloğu (`weight(1f, fill = false)`) + [PencereDugmeleri]
 * konur: uzun dilde metin küçülür, düğmeler tam boy kalır.
 */
@Composable
fun PencereKarti(icerik: @Composable ColumnScope.() -> Unit) {
    Box(
        Modifier.fillMaxSize().background(GECE.copy(alpha = 0.96f)).padding(vertical = 24.dp),
        contentAlignment = Alignment.Center,
    ) {
        Column(
            Modifier.width(860.dp).background(Renkler.geceKart, RoundedCornerShape(36.dp)).padding(horizontal = 56.dp, vertical = 40.dp),
            horizontalAlignment = Alignment.CenterHorizontally,
            content = icerik,
        )
    }
}

/** Pencerenin düğme sırası: sığmayan düğme alt satıra iner (dar kalıp etiketi kırılmaz). */
@Composable
fun PencereDugmeleri(icerik: @Composable () -> Unit) {
    FlowRow(
        horizontalArrangement = Arrangement.spacedBy(28.dp, Alignment.CenterHorizontally),
        verticalArrangement = Arrangement.spacedBy(16.dp),
    ) { icerik() }
}

@Composable
private fun QrKarti(metin: String, katlanma: Float, igne: Float, halka: Float, geldi: Boolean) {
    val qr = rememberQr(metin) ?: return
    val aciklama = stringResource(if (geldi) R.string.qr_konum_alindi else R.string.qr_kodu)
    Box(
        Modifier
            .size(230.dp)
            .background(Color.White, RoundedCornerShape(18.dp))
            .padding(20.dp)
            .semantics { contentDescription = aciklama },
        contentAlignment = Alignment.Center,
    ) {
        Canvas(Modifier.fillMaxSize()) {
            if (katlanma < 1f) qrCiz(qr, katlanma, QR_KOYU, Renkler.birincil)
            if (igne > 0f || halka > 0f) igneCiz(igne, halka, Renkler.birincilKoyu, Renkler.birincil)
        }
    }
}

private val QR_KOYU = Color(0xFF0D1A2B)
