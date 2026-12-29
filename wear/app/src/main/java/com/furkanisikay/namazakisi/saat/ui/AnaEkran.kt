package com.furkanisikay.namazakisi.saat.ui

import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxScope
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.stringResource
import com.furkanisikay.namazakisi.saat.R
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.runtime.withFrameNanos
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.platform.LocalConfiguration
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.dp
import androidx.wear.compose.foundation.lazy.TransformingLazyColumn
import androidx.wear.compose.foundation.lazy.items
import androidx.wear.compose.foundation.lazy.rememberTransformingLazyColumnState
import androidx.wear.compose.material3.AppScaffold
import androidx.wear.compose.material3.Button
import androidx.wear.compose.material3.ButtonDefaults
import androidx.wear.compose.material3.CompactButton
import androidx.wear.compose.material3.Icon
import androidx.wear.compose.material3.ScreenScaffold
import androidx.wear.compose.material3.Text
import androidx.wear.compose.material3.TimeText
import androidx.wear.compose.material3.lazy.rememberTransformationSpec
import androidx.wear.compose.material3.lazy.transformedHeight
import androidx.compose.runtime.LaunchedEffect
import com.furkanisikay.namazakisi.saat.cekirdek.AnaEkranKarari
import com.furkanisikay.namazakisi.saat.cekirdek.BilekJesti
import com.furkanisikay.namazakisi.saat.telefon.TelefondaAc
import com.furkanisikay.namazakisi.saat.cekirdek.TelefonKomutu
import com.furkanisikay.namazakisi.saat.cekirdek.KalanSure
import com.furkanisikay.namazakisi.saat.cekirdek.SaatPaleti
import com.furkanisikay.namazakisi.saat.cekirdek.VakitHesabi
import com.furkanisikay.namazakisi.saat.cekirdek.Yuk
import java.text.BreakIterator

/**
 * Ana ekran (yeniden tasarım W1): ilk öğe TAM EKRAN vakit yayı + sayaç; aşağı kaydırınca
 * günün vakitleri, en altta konum adı, tesbihat ve kıble girişleri.
 *
 * Ekran metinleri arayüz dilidir: kibar "siz" (AGENTS.md). Dokunma hedefleri ≥48 dp
 * (CompactButton görünürde 32 dp, dokunma payıyla 48 dp). Taç: `TransformingLazyColumn`'ın
 * varsayılan `rotaryScrollableBehavior`'ı.
 *
 * @param saniyeGoster etkileşimli + ön planda ve ekran görüntüsü kipinde DEĞİLKEN true
 */
@Composable
fun AnaEkran(
    yuk: Yuk?,
    bekleyen: Set<String>,
    guncellemeGerekli: Boolean,
    bildirimIzni: Boolean,
    simdi: Long,
    bugun: String,
    saniyeGoster: Boolean,
    jest: BilekJesti.Istek,
    onKildim: (tarih: String, vakit: String) -> Unit,
    onTesbihat: () -> Unit,
    onKible: () -> Unit,
    /** "Telefonda açın" (saat W3, fikir 4): `TelefondaAc` bağlantısı. */
    onTelefondaAc: (String) -> Unit = {},
    /** Telefondan gelen Camideyim / Namaz modu gösterimi (saat W3); bitişler süzülmüş. */
    cami: TelefonKomutu.CamiDurumu? = null,
    /** Namaz modu aç/kapat (saat W3, fikir 1) — telefona RPC. */
    onNamazModu: () -> Unit = {},
    /** Camideyim cevabı (saat W3, fikir 5): "evet" | "hayir" | "camiDegil". */
    onCamiCevap: (cevap: String, yerId: String) -> Unit = { _, _ -> },
    /** Telefona istek sürüyor (düğmeler kilitli, çift dokunuş olmasın). */
    istekSuruyor: Boolean = false,
    /**
     * Saat sesli anonsu (saat W3, fikir 9): konuşamıyorsa nedeni (hoparlör / motor / Türkçe
     * ses yok) — kibar bilgi satırı; null = sorun yok ya da saat bu ayarla konuşmaz.
     */
    sesBilgisi: String? = null,
    /** "Sesi deneyin" düğmesinin açıklaması (ör. otomatik ayarda telefon yanındayken susar). */
    sesAciklamasi: String? = null,
    /** Saat bu ayarla konuşabiliyorsa deneme (null = düğme yok). */
    onSesDene: (() -> Unit)? = null,
    /** Rekât sayma düğmesinin metni (telefondan gelir); null = düğme yok (eski telefon, algılayıcı yok). */
    rekatMetni: String? = null,
    rekatSuruyor: Boolean = false,
    onRekat: () -> Unit = {},
    /** Eksik ya da fazla sayılan namaz (başlık, soru); null = soru yok. */
    rekatSorusu: Pair<String, String>? = null,
    onRekatCevap: (kildi: Boolean) -> Unit = {},
) {
    val liste = rememberTransformingLazyColumnState()
    val donusum = rememberTransformationSpec()
    var onay by remember { mutableStateOf<VakitHesabi.Satir?>(null) }
    val ekran = LocalConfiguration.current
    val yanBosluk = (ekran.screenWidthDp * 0.08f).dp

    val dil = stringResource(R.string.dil_kodu)
    val gorunum = yuk?.let { AnaEkranKarari.kur(it, simdi, bugun, bekleyen, dil) }
    val satirlar = yuk?.let { VakitHesabi.satirlar(it, simdi, bugun, bekleyen) } ?: emptyList()
    val sayilan = gorunum?.sayilan
    val namazModuAcik = cami?.modBitisMs != null
    val namazModu: @Composable () -> Unit = {
        NamazModuSatiri(
            acikBitis = cami?.modBitisMs?.let { VakitHesabi.saat(it) },
            kilitli = istekSuruyor,
            onDokun = onNamazModu,
        )
    }

    // Bilek jesti (saat W3): merkezdeki öğeden bir adım; ilk kompozisyonda (sira 0) yok.
    LaunchedEffect(jest.sira) {
        if (jest.sira == 0) return@LaunchedEffect
        liste.animateScrollToItem(BilekJesti.hedef(liste.anchorItemIndex, liste.layoutInfo.totalItemsCount, jest.yon))
    }

    // Sayım başlayınca satır listenin başına taşınır; görünüm onu izlemezse dokunan kişi düğmeyi kaybeder.
    // Bitince sayaca dönülür: "Kılındı" orada yazar.
    val sayimSatirda = rekatMetni != null && rekatSuruyor
    var sayimIzlendi by remember { mutableStateOf(false) }
    val rekatOnde = sayimSatirda || rekatSorusu != null
    LaunchedEffect(sayimSatirda, rekatSorusu) {
        if (!rekatOnde && !sayimIzlendi) return@LaunchedEffect
        sayimIzlendi = rekatOnde
        withFrameNanos { }
        liste.animateScrollToItem(if (rekatOnde) 1 + listOfNotNull(cami?.soru, cami?.camide).size else 0)
    }

    SaatTemasi {
        // Sayarken liste yarım kaydırılmış durur; saat yazısı sayacın üstüne binmesin.
        AppScaffold(timeText = { if (!rekatOnde) TimeText() }) {
            // Onay katmanı açıkken alttaki ekran erişilebilirlik ağacından çıkar: katman
            // görsel olarak modal, TalkBack için de modal olmalı.
            val katmanAcik = onay != null && yuk != null
            ScreenScaffold(
                scrollState = liste,
                contentPadding = PaddingValues(bottom = 36.dp),
                modifier = if (katmanAcik) Modifier.clearAndSetSemantics { } else Modifier,
            ) { icBosluk ->
                TransformingLazyColumn(
                    state = liste,
                    contentPadding = icBosluk,
                    modifier = Modifier.fillMaxWidth(),
                ) {
                    // Tam ekran ilk öğe: kenar dönüşümü UYGULANMAZ (sayaç kaydırılırken küçülmesin).
                    item(key = "sayac") {
                        Box(
                            contentAlignment = Alignment.Center,
                            modifier = Modifier.fillMaxWidth().height(ekran.screenHeightDp.dp),
                        ) {
                            when {
                                gorunum != null -> VakitSayaci(
                                    g = gorunum,
                                    saniyeGoster = saniyeGoster,
                                    onKildim = { onay = gorunum.satir },
                                    ortuluMu = onay != null,
                                    modifier = Modifier.fillMaxWidth().height(ekran.screenHeightDp.dp),
                                )
                                yuk == null && guncellemeGerekli -> BilgiMetni(
                                    stringResource(R.string.guncelleme_gerekli),
                                    Modifier.padding(horizontal = 16.dp),
                                )
                                yuk == null -> BilgiMetni(
                                    stringResource(R.string.yuk_yok),
                                    Modifier.padding(horizontal = 16.dp),
                                )
                                // Yük tükendi (telefon günlerce veri göndermedi).
                                else -> BilgiMetni(
                                    stringResource(R.string.yuk_eskidi),
                                    Modifier.padding(horizontal = 16.dp),
                                )
                            }
                        }
                    }
                    // Camideyim (saat W3, fikir 5): soru ve camide hâli telefonun kararıdır.
                    cami?.soru?.let { soru ->
                        item(key = "cami_soru") {
                            CamiSatiri(
                                baslik = stringResource(R.string.cami_soru),
                                alt = soru.ad,
                                dugmeler = listOf(
                                    Triple(stringResource(R.string.cami_evet), stringResource(R.string.cami_evet_aciklama)) {
                                        onCamiCevap("evet", soru.yerId)
                                    },
                                    Triple(stringResource(R.string.cami_hayir), stringResource(R.string.cami_hayir_aciklama)) {
                                        onCamiCevap("hayir", soru.yerId)
                                    },
                                ),
                                kilitli = istekSuruyor,
                            )
                        }
                    }
                    cami?.camide?.let { yer ->
                        item(key = "cami_camide") {
                            CamiSatiri(
                                baslik = stringResource(R.string.camidesiniz),
                                alt = yer.ad,
                                dugmeler = listOf(
                                    Triple(stringResource(R.string.cami_degil), stringResource(R.string.cami_degil_aciklama)) {
                                        onCamiCevap("camiDegil", yer.yerId)
                                    },
                                ),
                                kilitli = istekSuruyor,
                            )
                        }
                    }
                    rekatSorusu?.let { (baslik, metin) ->
                        item(key = "rekat_soru") {
                            val kildim = stringResource(R.string.kildim)
                            val kapat = stringResource(R.string.kapat)
                            CamiSatiri(
                                baslik = baslik,
                                alt = ilkCumle(metin),
                                dugmeler = listOf(
                                    Triple(kildim, kildim) { onRekatCevap(true) },
                                    Triple(kapat, kapat) { onRekatCevap(false) },
                                ),
                                kilitli = false,
                            )
                        }
                    }
                    if (sayimSatirda) item(key = "rekat") { RekatSatiri(rekatMetni.orEmpty(), true, onRekat, Modifier.padding(horizontal = yanBosluk)) }
                    if (namazModuAcik) item(key = "namaz_modu") { namazModu() }
                    if (yuk != null && guncellemeGerekli) {
                        item(key = "guncelleme") { BilgiMetni(stringResource(R.string.guncelleme_gerekli)) }
                    }
                    if (sesBilgisi != null) {
                        item(key = "ses_bilgisi") { BilgiMetni(sesBilgisi) }
                    }
                    if (yuk != null && !bildirimIzni) {
                        item(key = "izin") {
                            BilgiMetni(stringResource(R.string.bildirim_izni))
                        }
                    }
                    items(satirlar, key = { "${it.tarih}_${it.vakit}" }) { satir ->
                        val aktif = sayilan?.mod == KalanSure.Mod.CIKIS &&
                            sayilan.tarih == satir.tarih && sayilan.vakit == satir.vakit
                        VakitSatiri(
                            satir = satir,
                            aktif = aktif,
                            kalanMetni = if (aktif) VakitHesabi.kalanMetni(sayilan.kalanMs(simdi), dil) else null,
                            onSec = { onay = satir },
                            modifier = Modifier
                                .padding(horizontal = yanBosluk)
                                .transformedHeight(this, donusum)
                                .graphicsLayer { with(donusum) { applyContainerTransformation(scrollProgress) } },
                        )
                    }
                    // Namaz modu bilekten (saat W3, fikir 1). Durum telefondan gelir; telefon yoksa
                    // düğme yine çizilir, basınca "Telefonunuza ulaşılamadı" denir. Vakit
                    // listesinin ALTINDA: kaydırınca ilk görülen şey günün vakitleri olsun.
                    // Açıkken (kapatma eylemi) listenin üstünde durur — açık modun izi görünür kalsın.
                    if (!namazModuAcik) item(key = "namaz_modu") { namazModu() }
                    if (rekatMetni != null && !rekatSuruyor) item(key = "rekat") { RekatSatiri(rekatMetni, false, onRekat, Modifier.padding(horizontal = yanBosluk)) }
                    if (yuk != null) {
                        item(key = "konum") { BilgiMetni(yuk.konumAdi, Modifier.padding(top = 6.dp)) }
                    }
                    // Tesbihat telefon verisine bağlı değildir: yük yokken de açılır.
                    item(key = "tesbihat") {
                        val aciklama = stringResource(R.string.tesbihat_ac)
                        CompactButton(
                            onClick = onTesbihat,
                            colors = ButtonDefaults.filledTonalButtonColors(),
                            modifier = Modifier.semantics { contentDescription = aciklama },
                            icon = { DugmeIkonu(R.drawable.ic_tesbihat) },
                            label = { Text(stringResource(R.string.tesbihat_adi)) },
                        )
                    }
                    // Kıble (saat W2): yük/konum yoksa ekran kendisi yönlendirir.
                    item(key = "kible") {
                        val aciklama = stringResource(R.string.kible_ac)
                        CompactButton(
                            onClick = onKible,
                            colors = ButtonDefaults.filledTonalButtonColors(),
                            modifier = Modifier.semantics { contentDescription = aciklama },
                            icon = { DugmeIkonu(R.drawable.ic_kible) },
                            label = { Text(stringResource(R.string.kible_adi)) },
                        )
                    }
                    // Sesli okuma denemesi: vakit beklemeden "saat konuşuyor mu?" sorusunu cevaplar.
                    if (onSesDene != null) {
                        item(key = "ses_dene") {
                            val aciklama = stringResource(R.string.ses_dene_aciklama)
                            CompactButton(
                                onClick = onSesDene,
                                colors = ButtonDefaults.filledTonalButtonColors(),
                                modifier = Modifier.semantics { contentDescription = aciklama },
                                label = { Text(stringResource(R.string.ses_dene)) },
                            )
                        }
                        if (sesAciklamasi != null) {
                            item(key = "ses_aciklama") { BilgiMetni(sesAciklamasi) }
                        }
                    }
                    // Saate sığmayan ekranlar telefonda açılır (yalnız gezinme bağlantıları).
                    item(key = "telefonda") { BilgiMetni(stringResource(R.string.telefonda_acin), Modifier.padding(top = 8.dp)) }
                    for ((anahtar, etiketKaynagi, baglanti) in TELEFON_EKRANLARI) {
                        item(key = anahtar) {
                            val etiket = stringResource(etiketKaynagi)
                            val aciklama = stringResource(R.string.telefonda_ekran_ac, etiket)
                            CompactButton(
                                onClick = { onTelefondaAc(baglanti) },
                                colors = ButtonDefaults.filledTonalButtonColors(),
                                modifier = Modifier.semantics { contentDescription = aciklama },
                                label = { Text(etiket) },
                            )
                        }
                    }
                }
            }

            val secili = onay
            if (secili != null && yuk != null) {
                val anaVakit = sayilan?.mod == KalanSure.Mod.CIKIS &&
                    sayilan.tarih == secili.tarih && sayilan.vakit == secili.vakit
                KildimOnayi(
                    ad = VakitHesabi.ad(secili.vakit, dil),
                    vakitRengi = SaatPaleti.vakitRengi(secili.vakit),
                    kalanOran = if (anaVakit) gorunum.kalanOran else 0f,
                    kerahat = VakitHesabi.kerahatMi(yuk, simdi),
                    onOnayla = {
                        // Karar dokunuş anında YENİDEN doğrulanır: arada telefon işaretlediyse
                        // ya da vakit değiştiyse yazılmaz ve katman başarı göstermez.
                        val hala = AnaEkranKarari.onayGecerliMi(
                            yuk, System.currentTimeMillis(), bugun, bekleyen, secili.tarih, secili.vakit,
                        )
                        if (hala) onKildim(secili.tarih, secili.vakit)
                        hala
                    },
                    onKapat = { onay = null },
                )
            }
        }
    }
}

/** Bileğe sığan kısım: gerisi zaten düğmelerin adıdır, bildirimde tamamı durur. */
private fun ilkCumle(metin: String): String =
    metin.take(BreakIterator.getSentenceInstance().apply { setText(metin) }.next().coerceAtLeast(0)).trim()

/** Rekât sayma: dokununca başlar, sürerken aynı düğme durdurur. */
@Composable
private fun RekatSatiri(metin: String, suruyor: Boolean, onDokun: () -> Unit, modifier: Modifier) {
    val renkler = if (suruyor) ButtonDefaults.buttonColors() else ButtonDefaults.filledTonalButtonColors()
    val ikon: @Composable BoxScope.() -> Unit = { DugmeIkonu(R.drawable.ic_rekat) }
    // Küçük düğme tek satırdır; "Namaza durmanız bekleniyor" gibi uzun metin orada kesilir.
    if (suruyor || metin.length > 14) {
        Button(modifier = modifier, onClick = onDokun, colors = renkler, icon = ikon, label = { Text(yerelRakam(metin), maxLines = 3) })
    } else {
        CompactButton(onClick = onDokun, colors = renkler, icon = ikon, label = { Text(yerelRakam(metin)) })
    }
}

/**
 * Telefon saatin tanımadığı DAHA YENİ bir şema gönderdi → güncellenmesi gereken SAAT
 * uygulamasıdır (eski metin telefonu işaret ediyordu).
 */
/** Liste düğmelerinin simgesi: tile'daki kısayollarla aynı tek renkli çizim (dekoratif). */
@Composable
private fun DugmeIkonu(kaynak: Int) {
    Icon(painterResource(kaynak), contentDescription = null, modifier = Modifier.size(18.dp))
}

private val TELEFON_EKRANLARI = listOf(
    Triple("tel_kaza", R.string.ekran_kaza, TelefondaAc.KAZA),
    Triple("tel_cami", R.string.ekran_camideyim, TelefondaAc.CAMIDEYIM),
    Triple("tel_ayar", R.string.ekran_ayarlar, TelefondaAc.AYARLAR),
)
