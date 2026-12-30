package com.furkanisikay.namazakisi.saat.ui

import androidx.compose.foundation.ExperimentalFoundationApi
import androidx.compose.foundation.background
import androidx.compose.foundation.combinedClickable
import androidx.compose.foundation.focusable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxScope
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.focus.focusRequester
import androidx.compose.ui.input.rotary.onRotaryScrollEvent
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.LiveRegionMode
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.liveRegion
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.layout.layout
import androidx.compose.foundation.layout.widthIn
import com.furkanisikay.namazakisi.saat.cekirdek.Sigdirma
import androidx.wear.compose.material3.AlertDialog
import androidx.wear.compose.material3.AlertDialogDefaults
import androidx.wear.compose.material3.AppScaffold
import androidx.wear.compose.material3.ButtonDefaults
import androidx.wear.compose.material3.CompactButton
import androidx.wear.compose.material3.LocalTextStyle
import androidx.wear.compose.material3.MaterialTheme
import androidx.wear.compose.material3.Text
import android.os.SystemClock
import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.CubicBezierEasing
import androidx.compose.animation.core.LinearEasing
import androidx.compose.animation.core.Spring
import androidx.compose.animation.core.spring
import androidx.compose.animation.core.tween
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.ui.platform.LocalConfiguration
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.text.rememberTextMeasurer
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.PathMeasure
import androidx.compose.ui.graphics.StrokeJoin
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.foundation.Canvas
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.text.font.FontWeight
import com.furkanisikay.namazakisi.saat.R
import com.furkanisikay.namazakisi.saat.cekirdek.AnaEkranKarari
import com.furkanisikay.namazakisi.saat.cekirdek.SaatPaleti
import com.furkanisikay.namazakisi.saat.cekirdek.TesbihatYaylari
import kotlinx.coroutines.launch
import kotlin.math.PI
import kotlin.math.cos
import kotlin.math.min
import kotlin.math.sin
import com.furkanisikay.namazakisi.saat.cekirdek.TacBiriktirici
import com.furkanisikay.namazakisi.saat.cekirdek.Tesbihat

/**
 * Tesbihat sayacı ekranı (issue #293). Ekranın TAMAMI tek dokunma hedefidir (+1);
 * taç/çerçeve saat yönünde çevrilince sayar, ters yönde son sayımı geri alır. Kenarda
 * otuz üç taneli tesbih: çekilen tane yanar. Ortada zikrin adı ve büyük rakam. Uzun basış =
 * "baştan başla" (onaylı). Arayüz dili kibar "siz".
 *
 * Taşma kuralı: halkanın içindeki her metin `guvenliGenislikOrani()` sütununda, tek satır
 * (tehlil hariç) + üç nokta; boyu `sinirliBoyut` (yazı ölçeği en fazla 1,15×) ya da
 * `sabitBoyut`. 454 yuvarlak / 384 kare ekranda ve 2× yazı ölçeğinde de kenara taşmaz.
 *
 * Taç dönüşü ancak ekran AÇIKKEN gelir (Wear OS ekran kapalıyken rotary olayını
 * uygulamaya iletmez); ekran uyanınca sayım diskten kaldığı yerden sürer.
 */
@OptIn(ExperimentalFoundationApi::class)
@Composable
fun TesbihatEkrani(
    durum: Tesbihat.Durum,
    tacEsigi: Float,
    onSay: () -> Unit,
    onGeriAl: () -> Unit,
    onSifirla: () -> Unit,
) {
    val odak = remember { FocusRequester() }
    val tac = remember(tacEsigi) { TacBiriktirici(tacEsigi) }
    var sifirlamaOnayi by remember { mutableStateOf(false) }
    // Rotary olayları odaklı öğeye gelir.
    LaunchedEffect(Unit) { odak.requestFocus() }

    // Zikir adları ve kaynak o dilin Müslüman topluluğunun yaygın okunuşuyla (çeviri değil;
    // bilinmeyen dil Türkçe).
    val dil = stringResource(R.string.dil_kodu)
    val aciklama = if (durum.tamamMi) {
        stringResource(
            R.string.tesbihat_tamam_erisim,
            AnaEkranKarari.kabulDuasi(dil), Tesbihat.TOPLAM, Tesbihat.TOPLAM, Tesbihat.kaynak(dil),
        )
    } else {
        stringResource(
            R.string.tesbihat_sayim_erisim,
            durum.faz.ad(dil), durum.fazSayisi, durum.faz.hedef, durum.toplam, Tesbihat.TOPLAM,
        )
    }
    val sayinEtiketi = stringResource(R.string.tesbihat_sayin)
    val bastanEtiketi = stringResource(R.string.tesbihat_bastan_baslayin)

    SaatTemasi {
        // Sistem saati tanelerin üstüne binerdi: saat dizinin içinde yazılır.
        AppScaffold(timeText = { }) {
            Box(
                contentAlignment = Alignment.Center,
                modifier = Modifier
                    .fillMaxSize()
                    .background(TESBIH_ZEMINI)
                    .onRotaryScrollEvent { olay ->
                        // Saat yönü sayar, ters yön son sayımı geri alır (tamamken de: 100 → 99).
                        when (tac.olay(olay.verticalScrollPixels, olay.uptimeMillis)) {
                            TacBiriktirici.Adim.SAY -> if (!durum.tamamMi) onSay()
                            TacBiriktirici.Adim.GERI_AL -> if (durum.toplam > 0) onGeriAl()
                            TacBiriktirici.Adim.YOK -> Unit
                        }
                        true
                    }
                    .focusRequester(odak)
                    .focusable()
                    .combinedClickable(
                        enabled = !durum.tamamMi,
                        onClickLabel = sayinEtiketi,
                        onLongClickLabel = bastanEtiketi,
                        onLongClick = { if (durum.toplam > 0) sifirlamaOnayi = true },
                        onClick = onSay,
                    )
                    .semantics {
                        contentDescription = aciklama
                        liveRegion = LiveRegionMode.Polite
                    },
            ) {
                TesbihDizisi(durum)
                if (durum.tamamMi) {
                    TamamIcerigi(onYenidenBasla = onSifirla)
                } else {
                    SaatYazisi(remember(durum.toplam) { System.currentTimeMillis() }, ust = 0.135f)
                    SayimIcerigi(durum)
                    GeriAlDugmesi(durum.toplam > 0, onGeriAl)
                }
            }

            AlertDialog(
                visible = sifirlamaOnayi,
                onDismissRequest = { sifirlamaOnayi = false },
                title = { Text(stringResource(R.string.tesbihat_bastan_soru), textAlign = TextAlign.Center) },
                text = { Text(stringResource(R.string.tesbihat_sifirlanir), textAlign = TextAlign.Center) },
                confirmButton = {
                    AlertDialogDefaults.ConfirmButton(onClick = {
                        sifirlamaOnayi = false
                        onSifirla()
                    })
                },
                dismissButton = {
                    AlertDialogDefaults.DismissButton(onClick = { sifirlamaOnayi = false })
                },
            )
        }
    }
}

@Composable
private fun SayimIcerigi(durum: Tesbihat.Durum) {
    val dil = stringResource(R.string.dil_kodu)
    val azalt = hareketAzaltilmis()
    // Sayım "vuruşu": rakam bir kez hafifçe büyüyüp yaylanarak yerine oturur (olay tetikli;
    // hızlı çevirmede — önceki sayımdan < 120 ms — atlanır, boşta hareket yok).
    val vurus = remember { Animatable(1f) }
    // Açılış anıyla başlar: ilk kompozisyon "hızlı" sayılır, ekran açılırken rakam vurmaz.
    val sonVurus = remember { longArrayOf(SystemClock.uptimeMillis()) }
    LaunchedEffect(durum.toplam) {
        val an = SystemClock.uptimeMillis()
        val hizli = azalt || an - sonVurus[0] < ILERLEME_MS
        sonVurus[0] = an
        if (hizli) {
            vurus.snapTo(1f)
        } else {
            vurus.snapTo(VURUS_OLCEGI)
            vurus.animateTo(1f, spring(dampingRatio = Spring.DampingRatioMediumBouncy, stiffness = Spring.StiffnessMedium))
        }
    }
    val halkaIci = rememberHalkaIci()
    // Ekranda bir kez sıkışınca sıkışık kalır (faz değişiminde açılıp kapanıp titremesin).
    var sikistir by remember { mutableStateOf(false) }
    Column(
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.Center,
        modifier = Modifier
            .fillMaxWidth(guvenliGenislikOrani(kareOran = HALKA_ICI_KARE_ORANI))
            .offset(y = -yuzde(3f)),
    ) {
        if (durum.faz == Tesbihat.Faz.TEHLIL) {
            // Yüzü tamamlayan tek söz: rakam yerine metnin kendisi okunur. Boyu yazı ölçeğinden
            // bağımsız (uzun metin; büyük ölçekte yuvarlak ekranın kenarına taşıyordu).
            Text(
                Tesbihat.tehlilMetni(dil),
                fontSize = sabitBoyut(0.052f),
                lineHeight = sabitBoyut(0.064f),
                textAlign = TextAlign.Center,
                color = renk(SaatPaleti.METIN),
                maxLines = 5,
                overflow = TextOverflow.Ellipsis,
            )
        } else {
            // Zikir adı sütunun TEPESİNDE durur; orada dairenin kirişi sütundan dardır. Genişlik
            // adın EKRANDAKİ dikey konumundan hesaplanır (halkanın o yükseklikteki kirişi): göz
            // kararı oranlar (%82 / %48) Latin glif boyuna göreydi, Tamilce/Malayalamca ad yuvarlakta
            // yaya değiyor, karede "சுப்ஹானல்…" diye kesiliyordu. Konum bilinene dek (ilk kare)
            // eski oran. Sığmazsa küçülür, kesilmez. En küçük boyda da sığmazsa (kare saat, 384 px:
            // tepedeki kiriş ~125 px, Tamilce ad ~160 px) blok SIKIŞTIRILIR: rakamın boş üst/alt
            // payı kırpılır, ortalanmış sütunda ad ~13 px aşağı, kirişin geniş yerine iner ve
            // taban 0,6×'ten 0,5×'e iner. Sığan dilde (tr, en) hiç tetiklenmez: görünüm aynı.
            val adAraligi = remember { mutableStateOf<Pair<Float, Float>?>(null) }
            val adSiniri = adAraligi.value?.let { (ust, alt) -> halkaIci(ust, alt) }
            val adBoyu = sinirliBoyut(0.072f)
            SigdirilanMetin(
                durum.faz.ad(dil),
                enFazla = adBoyu,
                renk = ZIKIR_ADI_RENGI,
                modifier = (
                    if (adSiniri != null) Modifier.widthIn(max = adSiniri).fillMaxWidth()
                    else Modifier.fillMaxWidth(if (LocalConfiguration.current.isScreenRound) ZIKIR_ADI_ORANI else ZIKIR_ADI_KARE_ORANI)
                    ).dikeyAraligiIzle(adAraligi),
                enAz = (adBoyu.value * if (sikistir) ZIKIR_ADI_SIKI_TABAN else ZIKIR_ADI_TABAN).sp,
                // Konum ölçülmeden (ilk karede yedek oran) karar verilmez.
                onSigmadi = if (adSiniri != null) ({ sikistir = true }) else null,
            )
            val rakamBoyu = sabitBoyut(0.26f)
            val rakamBoyuPx = with(LocalDensity.current) { rakamBoyu.toPx() }
            Text(
                yerelRakam(durum.fazSayisi.toString()),
                style = RAKAM,
                fontSize = rakamBoyu,
                fontWeight = FontWeight.SemiBold,
                color = renk(SaatPaleti.METIN),
                maxLines = 1,
                modifier = (if (sikistir) Modifier.dikeyPayiKirp(rakamBoyuPx) else Modifier).graphicsLayer {
                    scaleX = vurus.value
                    scaleY = vurus.value
                },
            )
        }
        // Fazın hedefi; toplam 100 halkadan okunur (üç yay).
        Text(
            yerelRakam(if (durum.faz == Tesbihat.Faz.TEHLIL) "${durum.toplam} / ${Tesbihat.TOPLAM}" else "/ ${durum.faz.hedef}"),
            fontSize = sinirliBoyut(0.052f),
            color = MaterialTheme.colorScheme.onSurfaceVariant,
            maxLines = 1,
        )
    }
}

/**
 * Tesbihat halkasının İÇİNDE, pencerede dikey [ust]..[alt] px aralığını kaplayan satırın
 * halkaya değmeden alabileceği genişlik (dp). Halka kare saatte de dairedir.
 */
@Composable
private fun rememberHalkaIci(): (Float, Float) -> Dp {
    val konf = LocalConfiguration.current
    val y = LocalDensity.current
    return remember(konf.screenWidthDp, konf.screenHeightDp, y) {
        val en = konf.screenWidthDp * y.density
        val boy = konf.screenHeightDp * y.density
        val r = min(en, boy) / BIRIM * (DIZI_YARICAPI - TANE_YARICAPI)
        val pay = with(y) { HALKA_METIN_PAYI.toPx() }
        val hesap: (Float, Float) -> Dp = { ust, alt -> with(y) { Sigdirma.guvenliGenislik(r, boy / 2f, ust, alt, pay).toDp() } }
        hesap
    }
}

/**
 * Büyük rakam satırının yazı tipi kaynaklı boş üst/alt payını yerleşimden çıkarır
 * ([Sigdirma.rakamKirpmasi]); rakam aynı yerde çizilir, yalnız kapladığı yükseklik azalır.
 */
private fun Modifier.dikeyPayiKirp(rakamBoyuPx: Float): Modifier = layout { olculecek, kisit ->
    val p = olculecek.measure(kisit.copy(minHeight = 0))
    val (ust, alt) = Sigdirma.rakamKirpmasi(rakamBoyuPx)
    val boy = (p.height - ust - alt).coerceAtLeast(0)
    layout(p.width, boy) { p.placeRelative(0, -ust) }
}

/**
 * Bitiş ekranı: ortada onay işareti çizilir (300 ms) ve dışına bir halka bir kez yayılıp
 * söner (520 ms) — "Kıldım" onayıyla aynı dil. Metin kısa ve tek satırlık: eski düzende
 * başlık + tehlil adı + kaynak + geniş düğme 384 dp kare ekranda / büyük yazı ölçeğinde
 * taşıyordu. Kaynak ekran okuyucu açıklamasında da okunur.
 */
@Composable
private fun TamamIcerigi(onYenidenBasla: () -> Unit) {
    val azalt = hareketAzaltilmis()
    val tik = remember { Animatable(if (azalt) 1f else 0f) }
    val halka = remember { Animatable(if (azalt) 1f else 0f) }
    LaunchedEffect(Unit) {
        if (azalt) return@LaunchedEffect
        launch { halka.animateTo(1f, tween(BITIS_HALKA_MS, easing = CubicBezierEasing(0.2f, 0f, 0f, 1f))) }
        tik.animateTo(1f, tween(BITIS_TIK_MS, easing = LinearEasing))
    }
    val yesil = renk(SaatPaleti.EYLEM)
    val ust = renk(SaatPaleti.EYLEM_USTU)
    // Kare ekran (384 px ≈ 192 dp) küçüktür ve halka yine DAİREDİR: sabit 44 dp onay işareti
    // + metin + 48 dp dokunma payılı düğme dairenin iç karesine sığmıyor, düğme alttaki
    // yeşil yayın üstüne biniyordu. Onay işareti ekran genişliğiyle ölçeklenir ve sütun
    // hafifçe yukarı alınır (alt yay, üstteki boşluktan daha geniştir).
    val genislik = LocalConfiguration.current.screenWidthDp
    val isaretBoyu = (genislik * 0.17f).coerceAtMost(44f).dp
    Column(
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.Center,
        modifier = Modifier
            .fillMaxWidth(guvenliGenislikOrani(kareOran = HALKA_ICI_KARE_ORANI))
            .offset(y = -(genislik * 0.03f).dp),
    ) {
        Canvas(Modifier.size(isaretBoyu).clearAndSetSemantics { }) {
            val h = halka.value
            // 0 ve 1'de çizilmez: halka yalnız sahne sürerken vardır (boşta sıfır çizim).
            if (h > 0f && h < 1f) {
                drawCircle(
                    yesil.copy(alpha = 1f - h),
                    radius = size.minDimension / 2f + 16.dp.toPx() * h,
                    style = Stroke(width = 3.dp.toPx() * (1f - h * 0.5f)),
                )
            }
            drawCircle(yesil)
            val yol = Path().apply {
                moveTo(size.width * 0.27f, size.height * 0.53f)
                lineTo(size.width * 0.44f, size.height * 0.69f)
                lineTo(size.width * 0.74f, size.height * 0.34f)
            }
            val olcu = PathMeasure().apply { setPath(yol, false) }
            val parca = Path()
            olcu.getSegment(0f, olcu.length * tik.value, parca, true)
            drawPath(parca, ust, style = Stroke(width = 3.5.dp.toPx(), cap = StrokeCap.Round, join = StrokeJoin.Round))
        }
        Spacer(Modifier.height(2.dp))
        // Tesbihat bitince dua (sahip isteği: "Tamamlandı" yerine "Allah kabul etsin"). Dua
        // KESİLMEZ, sığmazsa küçülür (Almanca "Möge Allah es annehmen" "…" ile kesiliyordu);
        // okunmaz boya inmeden önce İKİ satıra sarılır (Tamilce "அல்லாஹ் ஏற்றுக்கொள்வா…"
        // tek satırda 0,6× tabanda bile kesiliyordu).
        val dil = stringResource(R.string.dil_kodu)
        val duaBoyu = sinirliBoyut(0.075f)
        SigdirilanMetin(
            AnaEkranKarari.kabulDuasi(dil),
            enFazla = duaBoyu,
            renk = renk(SaatPaleti.METIN),
            agirlik = FontWeight.SemiBold,
            modifier = Modifier.fillMaxWidth(),
            enCokSatir = 2,
            tekSatirTabani = (duaBoyu.value * 0.85f).sp,
            enAz = (duaBoyu.value * 0.7f).sp,
        )
        // Künye dile göre ("Riwayat Muslim, Masajid 146" Türkçeden uzun): kesilmez, küçülür.
        SigdirilanMetin(
            Tesbihat.kaynak(dil),
            enFazla = sinirliBoyut(0.048f),
            renk = MaterialTheme.colorScheme.onSurfaceVariant,
            agirlik = FontWeight.Normal,
            modifier = Modifier.fillMaxWidth(),
        )
        Spacer(Modifier.height(2.dp))
        val yenidenAciklama = stringResource(R.string.tesbihat_yeniden_aciklama)
        // Etiket kesilmez, sığmazsa küçülür (Oromo "Irra deebi'aa jalqabaa" kare ekranda
        // "Irra deebi'aa jal…" oluyordu). Genişlik düğmenin DIŞINDA ölçülür: CompactButton
        // etiketi iç ölçümle (IntrinsicSize) ölçer ve etikete konan BoxWithConstraints
        // (SigdirilanMetin) bu ekranı açılışta çökertiyordu (2026-10-30, saat kare hattı).
        BoxWithConstraints(Modifier.fillMaxWidth(), contentAlignment = Alignment.Center) {
            val etiketGenisligi = constraints.maxWidth -
                with(LocalDensity.current) { DUGME_YATAY_PAYI.roundToPx() }
            CompactButton(
                onClick = onYenidenBasla,
                colors = ButtonDefaults.buttonColors(containerColor = yesil, contentColor = ust),
                modifier = Modifier.semantics { contentDescription = yenidenAciklama },
                label = {
                    val stil = LocalTextStyle.current
                    val yazi = stringResource(R.string.tesbihat_yeniden)
                    val olcer = rememberTextMeasurer()
                    val boy = remember(yazi, etiketGenisligi, stil) {
                        sigdirilanBoy(olcer, yazi, etiketGenisligi, stil.fontSize, stil, FontWeight.Bold)
                    }
                    Text(
                        yazi,
                        style = stil,
                        fontSize = boy,
                        fontWeight = FontWeight.Bold,
                        color = ust,
                        textAlign = TextAlign.Center,
                        maxLines = 1,
                        softWrap = false,
                        overflow = TextOverflow.Ellipsis,
                    )
                },
            )
        }
    }
}

private const val VURUS_OLCEGI = 1.12f

/** Halka ekran kare olsa da dairedir → kare ekranda da dairenin iç karesi (≈ %71) güvenli. */
private const val HALKA_ICI_KARE_ORANI = 0.70f

/**
 * Zikir adının sütundaki payı YALNIZ İLK KARE YEDEĞİDİR (adın ekrandaki konumu ölçülene dek);
 * asıl genişlik halkanın kirişinden hesaplanır (`rememberHalkaIci`).
 */
private const val ZIKIR_ADI_ORANI = 0.82f

/** Kare saat için ilk kare yedeği (bkz. [ZIKIR_ADI_ORANI]). */
private const val ZIKIR_ADI_KARE_ORANI = 0.48f

/** Zikir adının küçülme tabanı (en büyük boyun katı); sıkışık blokta bir adım daha iner. */
private const val ZIKIR_ADI_TABAN = 0.6f
private const val ZIKIR_ADI_SIKI_TABAN = 0.5f
private const val BITIS_TIK_MS = 300

/** CompactButton'ın etiket dışı yatay payı (iki yan iç boşluk; kitaplık ~12 dp/yan, güvenli tarafta). */
private val DUGME_YATAY_PAYI = 32.dp

/** CompactButton'ın görünen hap yüksekliği (dokunma kutusu 48 dp). */
private val DUGME_GORUNEN_BOY = 32.dp

/** Halkanın iç kenarı ile metin arasında her yanda bırakılan boşluk. */
private val HALKA_METIN_PAYI = 4.dp
private const val BITIS_HALKA_MS = 520

private const val ILERLEME_MS = 120
private const val PARLAMA_MS = 300

/** Ekranın 200'de biri; tesbihin çizim birimi. */
private const val BIRIM = 200f
private const val DIZI_YARICAPI = 84f
private const val TANE_YARICAPI = 6.6f
private val TESBIH_ZEMINI = Brush.radialGradient(listOf(Color(0xFF3A2413), Color(0xFF120A06)))
private val ZIKIR_ADI_RENGI = Color(0xFFFFD9A0)

/** Yanlış dokunuşu geri alan küçük düğme (tacı olmayan saatte tek yol). */
@Composable
private fun BoxScope.GeriAlDugmesi(etkin: Boolean, onGeriAl: () -> Unit) {
    SahneDugmesi(
        onGeriAl, stringResource(R.string.tesbihat_geri_al_aciklama), simge = R.drawable.ic_geri, etkin = etkin,
        modifier = Modifier.align(Alignment.BottomCenter).padding(bottom = yuzde(13f)),
    )
}

/**
 * Otuz üç taneli tesbih, imamesi altta: çekilen tane yanar, son çekilenin hâlesi vardır. Yeni
 * zikirde taneler yeniden başlar; 33, 66 ve 99'da bütün dizi 300 ms bir kez parlar (titreşimi
 * `TesbihatHissi` verir). Dekoratiftir: sayı ve faz ekranın tek düğümlü açıklamasında okunur.
 */
@Composable
private fun TesbihDizisi(durum: Tesbihat.Durum) {
    val azalt = hareketAzaltilmis()
    val parlama = remember { Animatable(0f) }
    val onceki = remember { intArrayOf(durum.toplam) }
    LaunchedEffect(durum.toplam) {
        val biten = TesbihatYaylari.parlayan(onceki[0], durum.toplam)
        onceki[0] = durum.toplam
        if (biten != null && !azalt) {
            parlama.snapTo(1f)
            parlama.animateTo(0f, tween(PARLAMA_MS))
        } else {
            parlama.snapTo(0f)
        }
    }
    val cekilen = if (durum.faz == Tesbihat.Faz.TEHLIL) Tesbihat.FAZ_HEDEFI else durum.fazSayisi
    Canvas(Modifier.fillMaxSize().clearAndSetSemantics { }) {
        val b = size.minDimension / BIRIM
        fun yer(i: Float): Offset {
            val a = i / (Tesbihat.FAZ_HEDEFI + 1.8f) * 2 * PI.toFloat()
            return Offset(center.x - DIZI_YARICAPI * b * sin(a), center.y + DIZI_YARICAPI * b * cos(a))
        }
        drawCircle(Color(0xFF7A5A35), DIZI_YARICAPI * b, style = Stroke(b))
        repeat(Tesbihat.FAZ_HEDEFI) { i ->
            val m = yer(i + 1.4f)
            val yanik = i < cekilen
            val hale = if (i == cekilen - 1) 0.8f else 0.8f * parlama.value
            if (hale > 0f) {
                drawCircle(
                    Brush.radialGradient(listOf(Color(0xFFFFCF7A).copy(alpha = hale), Color(0x00FFCF7A)), m, 15f * b),
                    15f * b, m,
                )
            }
            val r = TANE_YARICAPI * b
            val renkler = if (yanik) arrayOf(0f to Color(0xFFFFE2A8), 0.45f to Color(0xFFE79A3C), 1f to Color(0xFF8A4A12))
            else arrayOf(0f to Color(0xFF7A5A3C), 1f to Color(0xFF3A2716))
            drawCircle(Brush.radialGradient(*renkler, center = m, radius = r), r, m)
            drawCircle(Color.White, 1.3f * b, m + Offset(-1.8f * b, -2f * b), alpha = if (yanik) 0.8f else 0.2f)
        }
        // İmame ve püskül.
        val i = yer(0f)
        for (x in listOf(-2f to 13f, 0f to 15f, 2f to 13f)) {
            drawLine(Color(0xFFC23B3B), i + Offset(x.first * b, 5 * b), i + Offset(x.first * b, x.second * b), 1.3f * b, StrokeCap.Round)
        }
        val govde = Path().apply {
            moveTo(i.x - 4 * b, i.y - 9 * b)
            lineTo(i.x + 4 * b, i.y - 9 * b)
            lineTo(i.x + 3 * b, i.y + 5 * b)
            lineTo(i.x - 3 * b, i.y + 5 * b)
            close()
        }
        drawPath(govde, Color(0xFFE8B94A))
        drawCircle(Color(0xFFC98A2C), 4.4f * b, i + Offset(0f, -10 * b))
    }
}
