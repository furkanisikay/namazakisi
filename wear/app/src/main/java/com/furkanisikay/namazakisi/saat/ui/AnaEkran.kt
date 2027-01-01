package com.furkanisikay.namazakisi.saat.ui

import android.text.format.DateFormat
import androidx.compose.animation.AnimatedContent
import androidx.compose.animation.core.tween
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.scaleIn
import androidx.compose.animation.togetherWith
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.focusable
import androidx.compose.foundation.gestures.detectVerticalDragGestures
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxScope
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.focus.focusRequester
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Shadow
import androidx.compose.ui.hapticfeedback.HapticFeedbackType
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.input.rotary.onRotaryScrollEvent
import androidx.compose.ui.platform.LocalConfiguration
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.platform.LocalHapticFeedback
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.LiveRegionMode
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.liveRegion
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.coerceAtLeast
import androidx.compose.ui.unit.dp
import androidx.wear.compose.material3.Icon
import androidx.wear.compose.material3.Text
import com.furkanisikay.namazakisi.saat.R
import com.furkanisikay.namazakisi.saat.cekirdek.AnaEkranKarari
import com.furkanisikay.namazakisi.saat.cekirdek.BilekJesti
import com.furkanisikay.namazakisi.saat.cekirdek.SaatPaleti
import com.furkanisikay.namazakisi.saat.cekirdek.SahneKarari
import com.furkanisikay.namazakisi.saat.cekirdek.TelefonKomutu
import com.furkanisikay.namazakisi.saat.cekirdek.VakitHesabi
import com.furkanisikay.namazakisi.saat.cekirdek.Yuk
import com.furkanisikay.namazakisi.saat.telefon.TelefondaAc
import java.text.BreakIterator
import java.util.Date
import kotlinx.coroutines.delay

/**
 * Ana ekran: günün gökyüzü, kenarda beş vaktin halkası, ortada tek bilgi, altta tek iş.
 *
 *  - "Kıldım" tek dokunuştur; ardından beş saniye "Geri al" durur (onay sorusu yok).
 *  - Taç, çerçeve, dikey kaydırma ve bilek jesti günün altı vaktini gezdirir; bırakınca şimdiye döner.
 *  - Ortaya dokununca gün ekranı açılır ([GunEkrani]).
 *
 * Hareket yalnız olayla başlar (vakit değişimi, dokunuş, taç); boşta hiçbir şey kıpırdamaz.
 */
@Composable
fun AnaEkran(
    yuk: Yuk?,
    bekleyen: Set<String>,
    guncellemeGerekli: Boolean,
    simdi: Long,
    bugun: String,
    /** etkileşimli + ön planda ve ekran görüntüsü kipinde DEĞİLKEN true */
    saniyeGoster: Boolean,
    jest: BilekJesti.Istek,
    onKildim: (VakitHesabi.Satir) -> Unit,
    onGeriAl: (VakitHesabi.Satir) -> Unit,
    onGun: () -> Unit,
    onTesbihat: () -> Unit,
    onKible: () -> Unit,
    onTelefondaAc: (String) -> Unit,
    /** Telefondan gelen Camideyim / Namaz modu gösterimi; kararı telefon verir. */
    cami: TelefonKomutu.CamiDurumu? = null,
    onNamazModu: () -> Unit = {},
    onCamiCevap: (cevap: String, yerId: String) -> Unit = { _, _ -> },
    /** Telefona istek sürüyor (düğmeler kilitli, çift dokunuş olmasın). */
    istekSuruyor: Boolean = false,
    /** Telefon yakında değil: işaret burada bekler, küçük simge bunu söyler. */
    telefonUzakta: Boolean = false,
    /** Bildirim izni yok ve henüz anlatılmadı: sistem penceresinden önce bu ekran çıkar. */
    izinSor: Boolean = false,
    onIzin: () -> Unit = {},
    onIzinVazgec: () -> Unit = {},
    /** Süren rekât sayımı ya da yarım kalanın sorusu; metinler telefonun dilinde gelir. */
    rekat: RekatGosterimi? = null,
    onRekatDurdur: () -> Unit = {},
    onRekatCevap: (kildi: Boolean) -> Unit = {},
) {
    val dil = stringResource(R.string.dil_kodu)
    val titresim = LocalHapticFeedback.current
    var secim by remember { mutableStateOf<Int?>(null) }
    var kabul by remember { mutableStateOf<VakitHesabi.Satir?>(null) }
    var reddedildi by remember { mutableStateOf(false) }
    val simdikiSira = yuk?.let { SahneKarari.simdikiSira(it, simdi) } ?: 0
    val e = yuk?.let { SahneKarari.kur(it, simdi, bugun, bekleyen, secim, dil) }

    fun gez(yon: Int) {
        if (e == null) return
        kabul = null
        val yeni = SahneKarari.gez(secim, simdikiSira, yon)
        if (yeni != secim ?: simdikiSira) titresim.performHapticFeedback(HapticFeedbackType.SegmentTick)
        secim = yeni
    }
    val gezGuncel by rememberUpdatedState(::gez)

    LaunchedEffect(secim) { if (secim != null) { delay(SECIM_MS); secim = null } }
    LaunchedEffect(kabul) { if (kabul != null) { delay(KABUL_MS); kabul = null } }
    LaunchedEffect(reddedildi) { if (reddedildi) { delay(RED_MS); reddedildi = false } }
    LaunchedEffect(jest.sira) { if (jest.sira != 0) gezGuncel(jest.yon) }

    val odak = remember { FocusRequester() }
    LaunchedEffect(Unit) { odak.requestFocus() }
    val adim = with(LocalDensity.current) { ADIM_DP.dp.toPx() }
    val birikim = remember { floatArrayOf(0f) }
    fun kaydir(px: Float) {
        // Çerçevenin bir tıkı ya da tacın bir parmak dönüşü bir vakittir; hızlı çevirmede atlanmaz.
        birikim[0] += px
        if (kotlin.math.abs(birikim[0]) >= adim) {
            gezGuncel(if (birikim[0] > 0) 1 else -1)
            birikim[0] = 0f
        }
    }

    fun isaretle(s: VakitHesabi.Satir) {
        // Dokunuş anında yeniden doğrulanır: arada telefon işaretlediyse ya da vakit değiştiyse yazılmaz.
        if (yuk != null && AnaEkranKarari.onayGecerliMi(yuk, System.currentTimeMillis(), bugun, bekleyen, s.tarih, s.vakit)) {
            titresim.performHapticFeedback(HapticFeedbackType.Confirm)
            onKildim(s)
            secim = null
            kabul = s
        } else {
            titresim.performHapticFeedback(HapticFeedbackType.Reject)
            reddedildi = true
        }
    }
    fun geriAl(s: VakitHesabi.Satir) {
        titresim.performHapticFeedback(HapticFeedbackType.Confirm)
        onGeriAl(s)
        kabul = null
        secim = null
    }

    val soru = cami?.soru?.takeIf { secim == null && kabul == null }
    val camide = cami?.camide?.takeIf { secim == null && kabul == null && soru == null }
    val katman = when {
        e == null -> Katman.Bilgi
        izinSor && rekat == null -> Katman.Izin
        reddedildi -> Katman.Red
        kabul != null -> Katman.Kabul(kabul!!)
        rekat != null && secim == null -> Katman.Rekat(rekat)
        soru != null -> Katman.Soru(soru)
        else -> Katman.An(e, camide, cami?.modBitisMs)
    }

    SaatTemasi {
        Box(
            Modifier.fillMaxSize().background(Color.Black)
                .onRotaryScrollEvent { kaydir(it.verticalScrollPixels); true }
                .focusRequester(odak).focusable()
                .pointerInput(Unit) {
                    detectVerticalDragGestures(onDragEnd = { birikim[0] = 0f }) { _, fark -> kaydir(-fark) }
                },
        ) {
            SahneZemini(
                gokyuzu = kabul?.vakit ?: e?.gokyuzu ?: "yatsi",
                kandil = kabul != null || camide != null || e == null,
                fener = kabul == null && e?.fener == true,
                karartma = if (camide != null) 0.35f else 0f,
            )
            if (e != null) GunHalkasi(e.halka, e.noktaAcisi)
            SaatYazisi(simdi)
            if (e != null && katman is Katman.An) {
                val gunAdi = stringResource(R.string.bugun_tile_adi)
                Box(Modifier.fillMaxSize().clickable(null, null, onClickLabel = gunAdi, onClick = onGun))
                if (telefonUzakta) {
                    Icon(
                        painterResource(R.drawable.ic_telefon_uzakta), stringResource(R.string.telefona_ulasilamadi),
                        Modifier.padding(start = yuzde(17f), top = yuzde(19f)).size(yuzde(7.5f)), tint = ALT_RENGI,
                    )
                }
            }
            val azalt = hareketAzaltilmis()
            AnimatedContent(
                katman,
                transitionSpec = {
                    val sure = if (azalt) 0 else 220
                    (fadeIn(tween(sure)) + scaleIn(tween(sure, easing = SAHNE_YAVASLAMA), initialScale = 0.96f)) togetherWith fadeOut(tween(sure / 2))
                },
                contentKey = { it.anahtar },
                label = "an",
                modifier = Modifier.fillMaxSize(),
            ) { k ->
                Box(Modifier.fillMaxSize()) {
                    when (k) {
                        is Katman.An -> AnIcerigi(
                            k, simdi, saniyeGoster, istekSuruyor,
                            onKildim = ::isaretle, onGeriAl = ::geriAl, onTesbihat = onTesbihat, onKible = onKible, onNamazModu = onNamazModu,
                        )
                        is Katman.Kabul -> {
                            YaziBlogu(aciklama = stringResource(R.string.kilindi_dua, AnaEkranKarari.kabulDuasi(dil)), canli = true) {
                                AdSatiri(VakitHesabi.ad(k.satir.vakit, dil), renk(SaatPaleti.vakitRengi(k.satir.vakit)))
                                SahneCumlesi(AnaEkranKarari.kabulDuasi(dil), Modifier.padding(top = yuzde(1.5f)))
                            }
                            if (yuk?.geriAlinir == true) {
                                val geri = stringResource(R.string.tesbihat_geri_al)
                                AltSira { SahneDugmesi({ geriAl(k.satir) }, geri, simge = R.drawable.ic_geri, etiket = geri) }
                            }
                        }
                        is Katman.Soru -> {
                            val baslik = stringResource(R.string.cami_soru)
                            YaziBlogu(aciklama = "$baslik ${k.yer.ad}") {
                                SahneCumlesi(baslik)
                                if (k.yer.ad.isNotEmpty()) AltYazi(k.yer.ad)
                            }
                            AltSira {
                                SahneDugmesi(
                                    { onCamiCevap("evet", k.yer.yerId) }, stringResource(R.string.cami_evet_aciklama),
                                    etiket = stringResource(R.string.cami_evet), tur = DugmeTuru.ANA, etkin = !istekSuruyor, enCokGenislik = yuzde(36f),
                                )
                                SahneDugmesi(
                                    { onCamiCevap("hayir", k.yer.yerId) }, stringResource(R.string.cami_hayir_aciklama),
                                    etiket = stringResource(R.string.cami_hayir), etkin = !istekSuruyor, enCokGenislik = yuzde(36f),
                                )
                            }
                        }
                        Katman.Izin -> {
                            val baslik = stringResource(R.string.izin_baslik)
                            YaziBlogu(aciklama = baslik) { SahneCumlesi(baslik, boy = 0.1f) }
                            AltSira {
                                val devam = stringResource(R.string.izin_devam)
                                SahneDugmesi(onIzin, devam, etiket = devam, tur = DugmeTuru.ANA, enCokGenislik = yuzde(42f))
                                SahneDugmesi(onIzinVazgec, stringResource(R.string.kapat), simge = R.drawable.ic_kapat)
                            }
                        }
                        is Katman.Rekat -> RekatIcerigi(k.r, onRekatDurdur, onRekatCevap)
                        Katman.Red -> YaziBlogu(aciklama = AnaEkranKarari.vakitDegisti(dil), canli = true) {
                            SahneCumlesi(AnaEkranKarari.vakitDegisti(dil), boy = 0.1f)
                        }
                        Katman.Bilgi -> {
                            // Telefon saatin tanımadığı daha yeni bir şema gönderdiyse güncellenecek olan SAATTİR.
                            val metin = stringResource(
                                when {
                                    yuk == null && guncellemeGerekli -> R.string.guncelleme_gerekli
                                    yuk == null -> R.string.yuk_yok
                                    else -> R.string.yuk_eskidi
                                },
                            )
                            YaziBlogu(aciklama = metin) { SahneCumlesi(metin, boy = 0.078f) }
                            if (!guncellemeGerekli) {
                                val ac = stringResource(R.string.telefonda_acin)
                                AltSira { SahneDugmesi({ onTelefondaAc(TelefondaAc.ANA) }, ac, etiket = ac, tur = DugmeTuru.ANA) }
                            }
                        }
                    }
                }
            }
        }
    }
}

/** Ekranın ortasındaki an. [anahtar] değişmedikçe geçiş oynamaz (sayaç her saniye değişir). */
private sealed interface Katman {
    val anahtar: Any

    data class An(val e: SahneKarari.Ekran, val camide: TelefonKomutu.CamiDurumu.Yer?, val modBitisMs: Long?) : Katman {
        override val anahtar: Any get() = listOf(e.gokyuzu, e.ust, e.saat, e.tus, e.alt::class, camide?.yerId, modBitisMs)
    }
    data class Kabul(val satir: VakitHesabi.Satir) : Katman {
        override val anahtar: Any get() = "kabul_${satir.vakit}"
    }
    data class Soru(val yer: TelefonKomutu.CamiDurumu.Yer) : Katman {
        override val anahtar: Any get() = "soru_${yer.yerId}"
    }
    data class Rekat(val r: RekatGosterimi) : Katman {
        override val anahtar: Any get() = r
    }
    data object Red : Katman { override val anahtar: Any get() = "red" }
    data object Izin : Katman { override val anahtar: Any get() = "izin" }
    data object Bilgi : Katman { override val anahtar: Any get() = "bilgi" }
}

/** [soru] doluysa sayım bitmiştir ve vakit sorulur; boşsa sayım sürüyordur. */
data class RekatGosterimi(val metin: String, val durdur: String = "", val soru: String? = null)

@Composable
private fun BoxScope.RekatIcerigi(r: RekatGosterimi, onDurdur: () -> Unit, onCevap: (kildi: Boolean) -> Unit) {
    val metin = yerelRakam(r.metin)
    YaziBlogu(aciklama = listOfNotNull(metin, r.soru).joinToString(". "), canli = true) {
        SahneCumlesi(metin, boy = if (r.soru == null) 0.12f else 0.09f)
        r.soru?.let { AltYazi(ilkCumle(it), satir = 2) }
    }
    AltSira {
        if (r.soru == null) {
            SahneDugmesi(onDurdur, r.durdur, etiket = r.durdur)
        } else {
            val kildim = stringResource(R.string.kildim)
            val kapat = stringResource(R.string.kapat)
            SahneDugmesi({ onCevap(true) }, kildim, etiket = kildim, tur = DugmeTuru.ANA, enCokGenislik = yuzde(36f))
            SahneDugmesi({ onCevap(false) }, kapat, etiket = kapat, enCokGenislik = yuzde(36f))
        }
    }
}

/** Bileğe sığan kısım: gerisi zaten düğmelerin adıdır, bildirimde tamamı durur. */
private fun ilkCumle(metin: String): String =
    metin.take(BreakIterator.getSentenceInstance().apply { setText(metin) }.next().coerceAtLeast(0)).trim()

@Composable
private fun BoxScope.AnIcerigi(
    k: Katman.An,
    simdi: Long,
    saniyeGoster: Boolean,
    istekSuruyor: Boolean,
    onKildim: (VakitHesabi.Satir) -> Unit,
    onGeriAl: (VakitHesabi.Satir) -> Unit,
    onTesbihat: () -> Unit,
    onKible: () -> Unit,
    onNamazModu: () -> Unit,
) {
    val e = k.e
    val dil = stringResource(R.string.dil_kodu)
    val modBitis = k.modBitisMs?.let { VakitHesabi.saat(it) }
    if (k.camide != null) {
        val baslik = stringResource(R.string.camidesiniz)
        val durum = modBitis?.let { stringResource(R.string.cami_namaz_modu_bitis, it) } ?: k.camide.ad
        YaziBlogu(aciklama = "$baslik. $durum") {
            SahneCumlesi(baslik)
            AltYazi(durum)
        }
    } else {
        YaziBlogu(aciklama = e.aciklama) {
            AdSatiri(e.ust, renk(e.renk))
            if (e.sayac != null) {
                SureGosterimi(
                    e.sayac, saniyeGoster, rakamRengi = Color.White, birimRengi = Color.White,
                    saniyeRengi = if (e.renk == SaatPaleti.ACIL) renk(e.renk) else Color.White,
                )
            } else {
                Text(yerelRakam(e.saat), style = RAKAM, fontSize = sabitBoyut(0.20f), fontWeight = FontWeight.SemiBold, color = Color.White, maxLines = 1)
            }
            altMetni(e.alt)?.let { AltYazi(it, satir = if (e.alt == SahneKarari.Alt.Kerahat) 2 else 1) }
        }
    }
    // Namaz modunu kapatma düğmesi mod sürdüğü sürece elin altında durur.
    val modDugmesi: @Composable () -> Unit = {
        if (modBitis != null) {
            SahneDugmesi(onNamazModu, stringResource(R.string.namaz_modu_acik_aciklama, modBitis), simge = R.drawable.ic_cami, etkin = !istekSuruyor)
        }
    }
    when (e.tus) {
        SahneKarari.Tus.KILDIM -> e.satir?.let { s ->
            AltSira {
                SahneDugmesi(
                    { onKildim(s) }, AnaEkranKarari.dugmeAciklamasi(VakitHesabi.ad(s.vakit, dil), dil),
                    simge = R.drawable.ic_tamam, etiket = stringResource(R.string.kildim), tur = DugmeTuru.ANA, enCokGenislik = yuzde(48f),
                )
                // Gezilen vakitte tek iş işaretlemektir; şimdiki vakitte yanında kıble (camideyken namaz modu) durur.
                if (modBitis != null) modDugmesi()
                else if (e.sayac != null) SahneDugmesi(onKible, stringResource(R.string.kible_ac), simge = R.drawable.ic_kible)
            }
        }
        SahneKarari.Tus.GERI_AL -> e.satir?.let { s ->
            val geri = stringResource(R.string.tesbihat_geri_al)
            AltSira { SahneDugmesi({ onGeriAl(s) }, geri, simge = R.drawable.ic_geri, etiket = geri) }
        }
        SahneKarari.Tus.KISAYOLLAR -> AltSira(kisayol = true) {
            SahneDugmesi(onTesbihat, stringResource(R.string.tesbihat_ac), simge = R.drawable.ic_tesbihat, altEtiket = stringResource(R.string.tesbihat_adi))
            modDugmesi()
            SahneDugmesi(onKible, stringResource(R.string.kible_ac), simge = R.drawable.ic_kible, altEtiket = stringResource(R.string.kible_adi))
        }
        SahneKarari.Tus.YOK -> Unit
    }
}

@Composable
private fun altMetni(a: SahneKarari.Alt): String? = when (a) {
    is SahneKarari.Alt.Metin -> a.yazi
    SahneKarari.Alt.Kerahat -> stringResource(R.string.gurub_namaza_dur)
    is SahneKarari.Alt.KerahatSuresi -> "${stringResource(R.string.komplikasyon_kerahat)} ${a.sure}"
    SahneKarari.Alt.Kilindi -> stringResource(R.string.kilindi_isareti)
    is SahneKarari.Alt.Sonra -> stringResource(R.string.tile_sonra, a.sure)
    SahneKarari.Alt.Yok -> null
}

/** Yazı bloğu tek ekran okuyucu düğümüdür; `liveRegion` yalnız tek seferlik sonuçta (her saniye okunmasın). */
@Composable
fun BoxScope.YaziBlogu(aciklama: String, canli: Boolean = false, icerik: @Composable () -> Unit) {
    val kare = !LocalConfiguration.current.isScreenRound
    Column(
        horizontalAlignment = Alignment.CenterHorizontally,
        modifier = Modifier
            .align(Alignment.TopCenter)
            .padding(top = LocalConfiguration.current.screenHeightDp.dp * 0.20f)
            .fillMaxWidth(if (kare) 0.72f else 0.70f)
            .clearAndSetSemantics {
                contentDescription = aciklama
                if (canli) liveRegion = LiveRegionMode.Polite
            },
    ) { icerik() }
}

@Composable
fun AdSatiri(ad: String, renk: Color) {
    SigdirilanMetin(ad, enFazla = sinirliBoyut(0.09f), renk = renk, agirlik = FontWeight.SemiBold, enAz = sabitBoyut(0.05f))
}

@Composable
fun AltYazi(metin: String, satir: Int = 1) {
    val boy = sinirliBoyut(0.072f)
    val enAz = sabitBoyut(0.05f)
    SigdirilanMetin(
        metin, enFazla = boy, renk = ALT_RENGI, agirlik = FontWeight.Medium, enAz = enAz,
        // Cümle küçülmez, ikinci satıra geçer.
        enCokSatir = satir, tekSatirTabani = if (satir > 1) boy else enAz,
        // Yazı minare ve kubbenin önüne gelir: harfin çevresi koyu kalır.
        stil = TextStyle(shadow = Shadow(Color(0xE6050916), blurRadius = with(LocalDensity.current) { 5.dp.toPx() })),
    )
}

/** Düğme sırası yuvarlak ekranda halkaya değmeyecek kadar yukarıdadır; 48 dp'lik dokunma alanı bu ölçüden düşülür. */
@Composable
fun BoxScope.AltSira(kisayol: Boolean = false, icerik: @Composable () -> Unit) {
    val h = LocalConfiguration.current.screenHeightDp.dp
    val tasma = ((48.dp - yuzde(if (kisayol) 25f else 17f)) / 2).coerceAtLeast(0.dp)
    val alt: Dp = (h * (if (kisayol) 0.085f else 0.12f) - tasma).coerceAtLeast(0.dp)
    Row(
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(yuzde(2.5f)),
        modifier = Modifier.align(Alignment.BottomCenter).padding(bottom = alt),
    ) { icerik() }
}

/** Sistem saati, halkanın içinde ve kullanıcının 12/24 saat ayarıyla. */
@Composable
fun BoxScope.SaatYazisi(simdi: Long, renk: Color = Color.White, ust: Float = 0.075f) {
    val baglam = LocalContext.current
    val yazi = remember(simdi / 60_000) { DateFormat.getTimeFormat(baglam).format(Date(simdi)) }
    Text(
        yerelRakam(yazi), style = RAKAM, fontSize = sabitBoyut(0.074f), fontWeight = FontWeight.SemiBold, color = renk, maxLines = 1,
        modifier = Modifier.align(Alignment.TopCenter).padding(top = LocalConfiguration.current.screenHeightDp.dp * ust),
    )
}

private val ALT_RENGI = Color(0xFFE6EAF2)
private const val SECIM_MS = 9_000L
private const val KABUL_MS = 5_000L
private const val RED_MS = 1_600L
/** Bir vakit ilerlemek için gereken kaydırma; çerçevenin bir tıkı bunu aşar. */
private const val ADIM_DP = 32
