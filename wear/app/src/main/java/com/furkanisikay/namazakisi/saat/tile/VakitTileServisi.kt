package com.furkanisikay.namazakisi.saat.tile

import androidx.concurrent.futures.CallbackToFutureAdapter
import androidx.wear.protolayout.ActionBuilders
import androidx.wear.protolayout.DimensionBuilders.dp
import androidx.wear.protolayout.LayoutElementBuilders
import androidx.wear.protolayout.ModifiersBuilders
import androidx.wear.protolayout.ResourceBuilders
import androidx.wear.protolayout.TimelineBuilders
import androidx.wear.tiles.RequestBuilders
import androidx.wear.tiles.TileBuilders
import androidx.wear.tiles.TileService
import com.furkanisikay.namazakisi.saat.R
import com.furkanisikay.namazakisi.saat.cekirdek.SaatPaleti
import com.furkanisikay.namazakisi.saat.cekirdek.VakitHesabi
import com.furkanisikay.namazakisi.saat.cekirdek.Yuk
import com.furkanisikay.namazakisi.saat.cekirdek.ZamanCizelgesi
import com.furkanisikay.namazakisi.saat.ui.AnaAktivite
import com.furkanisikay.namazakisi.saat.ui.yerelSifirRakami
import com.furkanisikay.namazakisi.saat.veri.YukDeposu
import com.google.common.util.concurrent.ListenableFuture

/**
 * "Sıradaki vakit" tile'ı (issue #269; yeniden tasarım W1): "sıradaki NAMAZ ne zaman giriyor?"
 * Güneş namaz değildir: sabah vaktinde sıradaki Öğle'dir (`ZamanCizelgesi` `yalnizNamaz`).
 * (ana ekran "ne zaman çıkıyor?" sorusunu cevaplar; ikisi aynı sayıyı tekrarlamaz).
 *
 * Zemin o vaktin gökyüzüdür. Giriş saati en büyük öğe, üstünde vaktin adı kendi tonunda, altında "ne kadar sonra";
 * altta sıradaki iki vakit. Konum kalktı (ana ekranda ve telefonda var).
 *
 * Saniye YOK (karar 5). Dakikalık "ne kadar sonra" çizicide dinamik (şema 1.2,
 * `TileOrtak`); eski çizici statik yedeği ("Sıradaki vakit") gösterir. Her vakit
 * sınırında zaman çizelgesi kendiliğinden bir sonraki girdiye geçer (uyandırma yok).
 */
class VakitTileServisi : TileService() {

    override fun onTileRequest(requestParams: RequestBuilders.TileRequest): ListenableFuture<TileBuilders.Tile> =
        CallbackToFutureAdapter.getFuture { tamamlayici ->
            tamamlayici.set(tileOlustur(YukDeposu(this).yuk(), System.currentTimeMillis()))
            "VakitTile"
        }

    override fun onTileResourcesRequest(
        requestParams: RequestBuilders.ResourcesRequest,
    ): ListenableFuture<ResourceBuilders.Resources> =
        CallbackToFutureAdapter.getFuture { tamamlayici ->
            tamamlayici.set(TileOrtak.kaynaklar())
            "VakitTileKaynak"
        }

    /** Metin dili: kaynak sisteminin seçtiği values-xx (cihaz dili; tile her istekte kurulur). */
    private val dil: String get() = getString(R.string.dil_kodu)

    /** Rakam: cihaz yerel ayarının sıfırı (ar-SA'da '٠'); her statik metin bundan geçer. */
    private val sifir: Char get() = yerelSifirRakami()

    private fun tileOlustur(yuk: Yuk?, simdi: Long): TileBuilders.Tile {
        val cizelge = TimelineBuilders.Timeline.Builder()
        // GEÇERLİLİK SÜRESİZ YEDEK GİRDİ: yük yoksa ya da zaman çizelgesindeki tüm
        // girdiler geçmişte kaldıysa tile boş kalmaz. Yük varken girdiler ancak tavan
        // (≈4 gün) boyunca tazelik gelmezse biter → uygulamaya yönlendirir.
        cizelge.addTimelineEntry(
            TimelineBuilders.TimelineEntry.Builder()
                .setLayout(LayoutElementBuilders.Layout.fromLayoutElement(bosDuzen(yuk != null)))
                .build()
        )
        if (yuk != null) {
            // Güneş namaz değildir: sıradaki ve alttaki iki satır yalnız NAMAZ vakitleri.
            val tum = VakitHesabi.tumVakitler(yuk).filter { VakitHesabi.namazMi(it.vakit) }
            for (a in ZamanCizelgesi.araliklar(yuk, simdi, maksGirdi = ZamanCizelgesi.TILE_MAKS_GIRDI, yalnizNamaz = true)) {
                val sonrakiler = tum.drop(tum.indexOf(a.siradaki) + 1).take(SONRAKI_SAYISI)
                cizelge.addTimelineEntry(
                    TimelineBuilders.TimelineEntry.Builder()
                        .setValidity(
                            TimelineBuilders.TimeInterval.Builder()
                                .setStartMillis(a.baslangic)
                                .setEndMillis(a.bitis)
                                .build()
                        )
                        .setLayout(LayoutElementBuilders.Layout.fromLayoutElement(duzen(a.siradaki, sonrakiler)))
                        .build()
                )
            }
        }
        return TileBuilders.Tile.Builder()
            .setResourcesVersion(TileOrtak.KAYNAK_SURUMU)
            .setTileTimeline(cizelge.build())
            // Asıl yenilemeyi telefon verisi tetikler (Senkron.yuzeyleriTazele); tazelik
            // girdi tavanının ufkunu diskteki yükle kaydırır (telefon susarken de dolu kalır).
            .setFreshnessIntervalMillis(ZamanCizelgesi.TILE_TAZELIK_MS)
            .build()
    }

    private fun bosDuzen(yukVar: Boolean): LayoutElementBuilders.LayoutElement =
        kutu(
            LayoutElementBuilders.Column.Builder()
                .setHorizontalAlignment(LayoutElementBuilders.HORIZONTAL_ALIGN_CENTER)
                .addContent(TileOrtak.metin(getString(R.string.app_name), 18f, SaatPaleti.METIN, true, sifir = sifir))
                .addContent(
                    TileOrtak.metin(
                        getString(if (yukVar) R.string.tile_vakitler_icin else R.string.tile_telefonda_acin),
                        13f,
                        TileOrtak.ALT_YAZI,
                        sifir = sifir,
                    )
                )
                .build(),
            "yatsi",
            getString(R.string.uygulamayi_acin),
        )

    private fun duzen(siradaki: VakitHesabi.VakitAni, sonrakiler: List<VakitHesabi.VakitAni>): LayoutElementBuilders.LayoutElement {
        val dil = this.dil
        val saat = VakitHesabi.saat(siradaki.ms)
        val ad = siradaki.ad(dil)
        val sonra = getString(R.string.tile_sonra, TileOrtak.YER_TUTUCU)
        val sutun = LayoutElementBuilders.Column.Builder()
            .setHorizontalAlignment(LayoutElementBuilders.HORIZONTAL_ALIGN_CENTER)
            .addContent(TileOrtak.metin(ad, 19f, SaatPaleti.vakitRengi(siradaki.vakit), true, sifir = sifir))
            .addContent(TileOrtak.metin(saat, 44f, SaatPaleti.METIN, true, sifir = sifir))
            .addContent(
                TileOrtak.dinamikMetin(
                    TileOrtak.kalanMetni(siradaki.ms, getString(R.string.tile_adi), dil, sonra, sifir = sifir),
                    14f,
                    TileOrtak.ALT_YAZI,
                    kalip = TileOrtak.kalanKalibi(dil, sonra),
                    sifir = sifir,
                )
            )
        if (sonrakiler.isNotEmpty()) {
            sutun.addContent(LayoutElementBuilders.Spacer.Builder().setHeight(dp(8f)).build())
            // Koyu zemin: caminin ışıklı pencereleri bu iki satırın arkasına denk gelir.
            sutun.addContent(
                LayoutElementBuilders.Column.Builder()
                    .setModifiers(
                        ModifiersBuilders.Modifiers.Builder()
                            .setBackground(
                                ModifiersBuilders.Background.Builder()
                                    .setColor(TileOrtak.renk(0xD9101624))
                                    .setCorner(ModifiersBuilders.Corner.Builder().setRadius(dp(14f)).build())
                                    .build()
                            )
                            .setPadding(
                                ModifiersBuilders.Padding.Builder()
                                    .setStart(dp(14f)).setEnd(dp(14f)).setTop(dp(5f)).setBottom(dp(5f))
                                    .build()
                            )
                            .build()
                    )
                    .apply { for (v in sonrakiler) addContent(sonrakiSatiri(v, dil)) }
                    .build()
            )
        }
        return kutu(sutun.build(), siradaki.vakit, getString(R.string.tile_siradaki_aciklama, ad, saat))
    }

    /** "İkindi   15:56": ad solda ikincil, saat sağda birincil. */
    private fun sonrakiSatiri(v: VakitHesabi.VakitAni, dil: String): LayoutElementBuilders.LayoutElement =
        LayoutElementBuilders.Row.Builder()
            .setVerticalAlignment(LayoutElementBuilders.VERTICAL_ALIGN_CENTER)
            .addContent(TileOrtak.metin(v.ad(dil), 13f, TileOrtak.ALT_YAZI, sifir = sifir))
            .addContent(LayoutElementBuilders.Spacer.Builder().setWidth(dp(10f)).build())
            .addContent(TileOrtak.metin(VakitHesabi.saat(v.ms), 13f, SaatPaleti.METIN, true, sifir = sifir))
            .build()

    private fun kutu(icerik: LayoutElementBuilders.LayoutElement, gokyuzu: String, aciklama: String): LayoutElementBuilders.LayoutElement =
        TileOrtak.sahne(gokyuzu, icerik)
            .setModifiers(
                ModifiersBuilders.Modifiers.Builder()
                    .setClickable(
                        ModifiersBuilders.Clickable.Builder()
                            .setId("uygulamayi_ac")
                            .setOnClick(
                                ActionBuilders.LaunchAction.Builder()
                                    .setAndroidActivity(
                                        ActionBuilders.AndroidActivity.Builder()
                                            .setPackageName(packageName)
                                            .setClassName(AnaAktivite::class.java.name)
                                            .build()
                                    )
                                    .build()
                            )
                            .build()
                    )
                    .setSemantics(ModifiersBuilders.Semantics.Builder().setContentDescription(aciklama).build())
                    .build()
            )
            .build()

    companion object {
        private const val SONRAKI_SAYISI = 2
    }
}
