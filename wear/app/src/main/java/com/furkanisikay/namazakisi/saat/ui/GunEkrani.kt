package com.furkanisikay.namazakisi.saat.ui

import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.stringResource
import com.furkanisikay.namazakisi.saat.R
import androidx.compose.runtime.Composable
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.hapticfeedback.HapticFeedbackType
import androidx.compose.ui.platform.LocalConfiguration
import androidx.compose.ui.platform.LocalHapticFeedback
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.dp
import androidx.wear.compose.foundation.lazy.TransformingLazyColumn
import androidx.wear.compose.foundation.lazy.items
import androidx.wear.compose.foundation.lazy.rememberTransformingLazyColumnState
import androidx.wear.compose.material3.AppScaffold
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
import com.furkanisikay.namazakisi.saat.cekirdek.SahneKarari
import com.furkanisikay.namazakisi.saat.cekirdek.VakitHesabi
import com.furkanisikay.namazakisi.saat.cekirdek.Yuk
import com.furkanisikay.namazakisi.saat.cekirdek.saatDili

/**
 * Gün ekranı: ana ekranın ortasına dokununca açılır, sağa kaydırınca kapanır. Aktif günün beş
 * vakti (dokununca işaretlenir, bir daha dokununca geri alınır); altında namaz modu, televizyonda
 * "Birlikte kılalım", konum, ses denemesi ve telefonda açılan ekranlar.
 *
 * Ekran metinleri arayüz dilidir: kibar "siz" (AGENTS.md). Dokunma hedefleri ≥48 dp. Taç:
 * `TransformingLazyColumn`'ın varsayılan `rotaryScrollableBehavior`'ı.
 */
@Composable
fun GunEkrani(
    yuk: Yuk?,
    bekleyen: Set<String>,
    guncellemeGerekli: Boolean,
    bildirimIzni: Boolean,
    onIzin: () -> Unit,
    simdi: Long,
    bugun: String,
    jest: BilekJesti.Istek,
    onKildim: (VakitHesabi.Satir) -> Unit,
    onGeriAl: (VakitHesabi.Satir) -> Unit,
    /** "Telefonda açın" (saat W3, fikir 4): `TelefondaAc` bağlantısı. */
    onTelefondaAc: (String) -> Unit = {},
    /** Telefondan gelen Camideyim / Namaz modu gösterimi (saat W3); bitişler süzülmüş. */
    cami: TelefonKomutu.CamiDurumu? = null,
    /** Namaz modu aç/kapat (saat W3, fikir 1) — telefona RPC. */
    onNamazModu: () -> Unit = {},
    /** Camideyim cevabı (saat W3, fikir 5): "evet" | "hayir" | "camiDegil". */
    onCamiCevap: (cevap: String, yerId: String) -> Unit = { _, _ -> },
    /** Televizyonda "Birlikte kılalım" (dakika); yalnız eşleşik televizyon varken çizilir. */
    onTvBirlikte: (Int) -> Unit = {},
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
    /** Süren vaktin altındaki "Rekât say"; null = düğme yok (eski telefon, algılayıcı yok, sayım sürüyor). */
    rekatSay: String? = null,
    onRekatSay: () -> Unit = {},
) {
    val liste = rememberTransformingLazyColumnState()
    val donusum = rememberTransformationSpec()
    val titresim = LocalHapticFeedback.current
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

    // Beş satır 48 dp dokunma payıyla ekrana sığmaz: liste süren vakitte açılır. Üstte haber ya da
    // soru varsa tepeden başlar.
    var acildi by rememberSaveable { mutableStateOf(false) }
    val aktifSira = satirlar.indexOfFirst { sayilan?.mod == KalanSure.Mod.CIKIS && sayilan.tarih == it.tarih && sayilan.vakit == it.vakit }
    val ustBos = cami?.soru == null && cami?.camide == null && !namazModuAcik && !guncellemeGerekli && sesBilgisi == null && bildirimIzni
    LaunchedEffect(satirlar.isNotEmpty()) {
        if (acildi || satirlar.isEmpty()) return@LaunchedEffect
        acildi = true
        if (ustBos && aktifSira > 1) liste.scrollToItem(aktifSira)
    }

    // Bilek jesti (saat W3): merkezdeki öğeden bir adım; ilk kompozisyonda (sira 0) yok.
    LaunchedEffect(jest.sira) {
        if (jest.sira == 0) return@LaunchedEffect
        liste.animateScrollToItem(BilekJesti.hedef(liste.anchorItemIndex, liste.layoutInfo.totalItemsCount, jest.yon))
    }

    SaatTemasi {
        AppScaffold(timeText = { TimeText() }) {
            ScreenScaffold(
                scrollState = liste,
                contentPadding = PaddingValues(top = 34.dp, bottom = 36.dp),
            ) { icBosluk ->
                TransformingLazyColumn(
                    state = liste,
                    contentPadding = icBosluk,
                    modifier = Modifier.fillMaxWidth(),
                ) {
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
                    if (namazModuAcik) item(key = "namaz_modu") { namazModu() }
                    if (yuk != null && guncellemeGerekli) {
                        item(key = "guncelleme") { BilgiMetni(stringResource(R.string.guncelleme_gerekli)) }
                    }
                    if (sesBilgisi != null) {
                        item(key = "ses_bilgisi") { BilgiMetni(sesBilgisi) }
                    }
                    if (yuk != null && !bildirimIzni) {
                        item(key = "izin") {
                            BilgiMetni(stringResource(R.string.bildirim_izni), Modifier.clickable(role = Role.Button, onClick = onIzin))
                        }
                    }
                    items(satirlar, key = { "${it.tarih}_${it.vakit}" }) { satir ->
                        val aktif = sayilan?.mod == KalanSure.Mod.CIKIS &&
                            sayilan.tarih == satir.tarih && sayilan.vakit == satir.vakit
                        Column(
                            horizontalAlignment = Alignment.CenterHorizontally,
                            modifier = Modifier
                                .padding(horizontal = yanBosluk)
                                .transformedHeight(this, donusum)
                                .graphicsLayer { with(donusum) { applyContainerTransformation(scrollProgress) } },
                        ) {
                            VakitSatiri(
                                satir = satir,
                                aktif = aktif,
                                kalanMetni = if (aktif) VakitHesabi.kalanMetni(sayilan.kalanMs(simdi), dil) else null,
                                onSec = {
                                    titresim.performHapticFeedback(HapticFeedbackType.Confirm)
                                    if (satir.kilindi) onGeriAl(satir) else onKildim(satir)
                                },
                                geriAlinabilir = yuk != null && SahneKarari.geriAlinabilirMi(yuk, satir),
                                modifier = Modifier,
                            )
                            if (aktif && rekatSay != null) {
                                CompactButton(
                                    onClick = onRekatSay,
                                    colors = ButtonDefaults.filledTonalButtonColors(),
                                    icon = { Icon(painterResource(R.drawable.ic_rekat), contentDescription = null, modifier = Modifier.size(18.dp)) },
                                    label = { Text(rekatSay) },
                                )
                            }
                        }
                    }
                    // Namaz modu bilekten (saat W3, fikir 1). Durum telefondan gelir; telefon yoksa
                    // düğme yine çizilir, basınca "Telefonunuza ulaşılamadı" denir. Vakit
                    // listesinin ALTINDA: kaydırınca ilk görülen şey günün vakitleri olsun.
                    // Açıkken (kapatma eylemi) listenin üstünde durur — açık modun izi görünür kalsın.
                    if (!namazModuAcik) item(key = "namaz_modu") { namazModu() }
                    cami?.tv?.let { tv ->
                        item(key = "tv_birlikte") {
                            val birlikte = stringResource(R.string.birlikte_kilalim)
                            val d = saatDili(dil)
                            CamiSatiri(
                                baslik = birlikte,
                                alt = tv,
                                dugmeler = TelefonKomutu.TV_DAKIKALARI.map { dk ->
                                    val sure = yerelRakam("$dk${d.birimAyirici}${d.birimDk}")
                                    Triple(sure, "$birlikte, $sure") { onTvBirlikte(dk) }
                                },
                                kilitli = istekSuruyor,
                            )
                        }
                    }
                    if (yuk != null) {
                        item(key = "konum") { BilgiMetni(yuk.konumAdi, Modifier.padding(top = 6.dp)) }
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
        }
    }
}

private val TELEFON_EKRANLARI = listOf(
    Triple("tel_kaza", R.string.ekran_kaza, TelefondaAc.KAZA),
    Triple("tel_cami", R.string.ekran_camideyim, TelefondaAc.CAMIDEYIM),
    Triple("tel_ayar", R.string.ekran_ayarlar, TelefondaAc.AYARLAR),
)
