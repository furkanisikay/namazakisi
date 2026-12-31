package com.furkanisikay.namazakisi.saat.tile

import android.content.Intent
import androidx.concurrent.futures.CallbackToFutureAdapter
import androidx.core.content.edit
import androidx.wear.protolayout.ActionBuilders
import androidx.wear.protolayout.DimensionBuilders
import androidx.wear.protolayout.DimensionBuilders.degrees
import androidx.wear.protolayout.DimensionBuilders.dp
import androidx.wear.protolayout.DimensionBuilders.expand
import androidx.wear.protolayout.LayoutElementBuilders
import androidx.wear.protolayout.ModifiersBuilders
import androidx.wear.protolayout.ResourceBuilders
import androidx.wear.protolayout.TimelineBuilders
import androidx.wear.tiles.RequestBuilders
import androidx.wear.tiles.TileBuilders
import androidx.wear.tiles.TileService
import com.furkanisikay.namazakisi.saat.R
import com.furkanisikay.namazakisi.saat.cekirdek.AnaEkranKarari
import com.furkanisikay.namazakisi.saat.cekirdek.BugunTileKarari
import com.furkanisikay.namazakisi.saat.cekirdek.GunDurumu
import com.furkanisikay.namazakisi.saat.cekirdek.KalanSure
import com.furkanisikay.namazakisi.saat.cekirdek.SaatPaleti
import com.furkanisikay.namazakisi.saat.cekirdek.SahneKarari
import com.furkanisikay.namazakisi.saat.cekirdek.VakitHesabi
import com.furkanisikay.namazakisi.saat.cekirdek.Yuk
import com.furkanisikay.namazakisi.saat.cekirdek.rakamlariYerellestir
import com.furkanisikay.namazakisi.saat.hatirlatma.KildimAlicisi
import com.furkanisikay.namazakisi.saat.ui.AnaAktivite
import com.furkanisikay.namazakisi.saat.ui.TesbihatAktivite
import com.furkanisikay.namazakisi.saat.ui.yerelSifirRakami
import com.furkanisikay.namazakisi.saat.veri.YukDeposu
import com.google.common.util.concurrent.ListenableFuture

/**
 * "Bugün" tile'ı (issue #281): ana ekranın kart hâli. Vaktin gökyüzü, kenarda günün halkası
 * (kılınan vaktin yayı parlak, nokta şu an; `SahneKarari.halka`), ortada şu anki vakit
 * (`VakitHesabi.sayilanAn`), dakikalık kalan süre ve tek dokunuşla "Kıldım". Kalan süre ve
 * nokta çizicide dinamik (bkz. `TileOrtak`). Renk tek başına durumu taşımaz: düğme metni
 * ("✓ Kılındı") ve ekran okuyucu açıklaması aynı bilgiyi verir.
 *
 * Dokunuş `LoadAction`'dır; karar `BugunTileKarari`'nda (saf, testli). Dokunuştan sonra
 * 8 sn geçerli bir "Geri al" (eski telefonda "Tekrar") girdisi üretilir — zaman çizelgesinde en KISA geçerlilikli
 * girdi kazandığı için normal girdilerin üstüne biner ve süre bitince tile kendiliğinden
 * normal görünüme döner (uyandırma yok).
 *
 * "Kıldım" uygulamadaki/bildirimdeki ile AYNI yoldan geçer: iyimser bekleyen kimlik
 * hemen yazılır (tile anında ✓ gösterir), gerisi `KildimAlicisi` → `Senkron.kildimGonder`
 * (yerel zincir iptali + bildirimi kaldırma + kalıcı Data Layer kuyruğu).
 */
class BugunTileServisi : TileService() {

    override fun onTileRequest(requestParams: RequestBuilders.TileRequest): ListenableFuture<TileBuilders.Tile> =
        CallbackToFutureAdapter.getFuture { tamamlayici ->
            tamamlayici.set(isle(requestParams.currentState.lastClickableId))
            "BugunTile"
        }

    override fun onTileResourcesRequest(
        requestParams: RequestBuilders.ResourcesRequest,
    ): ListenableFuture<ResourceBuilders.Resources> =
        CallbackToFutureAdapter.getFuture { tamamlayici ->
            tamamlayici.set(TileOrtak.kaynaklar())
            "BugunTileKaynak"
        }

    /** Metin dili: kaynak sisteminin seçtiği values-xx (cihaz dili; tile her istekte kurulur). */
    private val dil: String get() = getString(R.string.dil_kodu)

    /** Rakam: cihaz yerel ayarının sıfırı (ar-SA'da '٠'); her statik metin bundan geçer. */
    private val sifir: Char get() = yerelSifirRakami()

    private fun isle(tiklanan: String?): TileBuilders.Tile {
        val depo = YukDeposu(this)
        val yuk = depo.yuk()
        val simdi = System.currentTimeMillis()
        var onay: BugunTileKarari.Karar.OnayBekle? = null
        var geri: BugunTileKarari.Karar.OnayBekle? = null
        if (yuk != null) {
            val prefs = getSharedPreferences(PREFS, MODE_PRIVATE)
            val sonIslenen = prefs.getString(SON_ISLENEN, null)
            val satirlar = VakitHesabi.satirlar(yuk, simdi, VakitHesabi.tarih(simdi), depo.bekleyenler())
                .associateBy { VakitHesabi.kimlik(it.tarih, it.vakit) }
            val isaretlenebilir = { k: String -> satirlar[k]?.isaretlenebilir == true }
            val karar = BugunTileKarari.karar(tiklanan, sonIslenen, simdi, yuk.geriAlinir, isaretlenebilir)
            prefs.edit {
                if (!tiklanan.isNullOrEmpty()) putString(SON_ISLENEN, tiklanan)
                when (karar) {
                    is BugunTileKarari.Karar.OnayBekle -> {
                        putString(ONAY_KIMLIK, karar.kimlik)
                        putLong(ONAY_SECIM, karar.secimMs)
                    }
                    is BugunTileKarari.Karar.Isaretle -> {
                        remove(ONAY_KIMLIK)
                        putString(GERI_KIMLIK, karar.kimlik)
                        putLong(GERI_ISARET, simdi)
                    }
                    is BugunTileKarari.Karar.GeriAl -> remove(GERI_KIMLIK)
                    BugunTileKarari.Karar.Yok -> Unit
                }
            }
            when (karar) {
                is BugunTileKarari.Karar.OnayBekle -> onay = karar
                is BugunTileKarari.Karar.Isaretle -> kildim(depo, karar.kimlik, geri = false)
                is BugunTileKarari.Karar.GeriAl -> kildim(depo, karar.kimlik, geri = true)
                BugunTileKarari.Karar.Yok -> onay = BugunTileKarari.etkinOnay(
                    prefs.getString(ONAY_KIMLIK, null), prefs.getLong(ONAY_SECIM, 0L), simdi, isaretlenebilir,
                )
            }
            if (yuk.geriAlinir) {
                val kilinan = VakitHesabi.satirlar(yuk, simdi, VakitHesabi.tarih(simdi), depo.bekleyenler())
                    .filter { it.kilindi }.map { VakitHesabi.kimlik(it.tarih, it.vakit) }
                geri = BugunTileKarari.etkinOnay(prefs.getString(GERI_KIMLIK, null), prefs.getLong(GERI_ISARET, 0L), simdi) { it in kilinan }
            }
        }
        return tileOlustur(yuk, depo.bekleyenler(), simdi, onay, geri)
    }

    private fun kildim(depo: YukDeposu, kimlik: String, geri: Boolean) {
        // İyimser işaret senkron: bu istekle dönen tile zaten ✓ göstersin.
        val (tarih, vakit) = VakitHesabi.coz(kimlik)
        depo.bekleyenEkle(if (geri) VakitHesabi.geriKimligi(tarih, vakit) else kimlik)
        sendBroadcast(
            Intent(this, KildimAlicisi::class.java)
                .putExtra(KildimAlicisi.TARIH, tarih)
                .putExtra(KildimAlicisi.VAKIT, vakit)
                .putExtra(KildimAlicisi.GERI, geri)
        )
    }

    private fun tileOlustur(
        yuk: Yuk?,
        bekleyen: Set<String>,
        simdi: Long,
        onay: BugunTileKarari.Karar.OnayBekle?,
        geri: BugunTileKarari.Karar.OnayBekle?,
    ): TileBuilders.Tile {
        val cizelge = TimelineBuilders.Timeline.Builder()
        // Geçerliliksiz yedek girdi: yük yoksa ya da çizelge tükendiyse tile boş kalmaz.
        cizelge.addTimelineEntry(girdi(bosDuzen(), null, null))
        if (yuk != null) {
            for (a in GunDurumu.cizelge(yuk, simdi, bekleyen, { VakitHesabi.tarih(it) }, MAKS_GIRDI)) {
                cizelge.addTimelineEntry(girdi(duzen(yuk, a.ozet, a.baslangic, simdi, null), a.baslangic, a.bitis))
            }
            (onay ?: geri)?.let { gecici ->
                GunDurumu.ozet(yuk, simdi, VakitHesabi.tarih(simdi), bekleyen)?.let { ozet ->
                    cizelge.addTimelineEntry(girdi(duzen(yuk, ozet, simdi, simdi, onay, geri), simdi, gecici.bitisMs))
                }
            }
        }
        return TileBuilders.Tile.Builder()
            .setResourcesVersion(TileOrtak.KAYNAK_SURUMU)
            .setTileTimeline(cizelge.build())
            .setFreshnessIntervalMillis(TAZELIK_MS)
            .build()
    }

    private fun girdi(duzen: LayoutElementBuilders.LayoutElement, bas: Long?, bitis: Long?): TimelineBuilders.TimelineEntry {
        val b = TimelineBuilders.TimelineEntry.Builder().setLayout(LayoutElementBuilders.Layout.fromLayoutElement(duzen))
        if (bas != null && bitis != null) {
            b.setValidity(TimelineBuilders.TimeInterval.Builder().setStartMillis(bas).setEndMillis(bitis).build())
        }
        return b.build()
    }

    // --- Düzen ------------------------------------------------------------------

    private fun bosDuzen(): LayoutElementBuilders.LayoutElement =
        TileOrtak.sahne("yatsi")
            .setModifiers(tiklanabilir(UYGULAMAYI_AC, uygulamayiAc(), getString(R.string.uygulamayi_acin)))
            .addContent(
                LayoutElementBuilders.Column.Builder()
                    .setHorizontalAlignment(LayoutElementBuilders.HORIZONTAL_ALIGN_CENTER)
                    .addContent(TileOrtak.metin(getString(R.string.bugun_tile_adi), 16f, SaatPaleti.METIN, true, sifir = sifir))
                    .addContent(bosluk(6f))
                    .addContent(TileOrtak.metin(getString(R.string.bugun_bos_satir1), 14f, TileOrtak.ALT_YAZI, sifir = sifir))
                    .addContent(TileOrtak.metin(getString(R.string.bugun_bos_satir2), 14f, TileOrtak.ALT_YAZI, sifir = sifir))
                    .build()
            )
            .build()

    /**
     * Gökyüzü, günün halkası, ortada şu anki vakit + dakikalık kalan + tek "Kıldım".
     *
     * @param an bu girdinin başladığı an (sayılan an ve statik yedekler ona göre)
     * @param uretim kimlik nonce'u: her çizimde değişir (tekrar koruması, bkz. `BugunTileKarari`)
     */
    private fun duzen(
        yuk: Yuk,
        ozet: GunDurumu.Ozet,
        an: Long,
        uretim: Long,
        onay: BugunTileKarari.Karar.OnayBekle?,
        geri: BugunTileKarari.Karar.OnayBekle? = null,
    ): LayoutElementBuilders.LayoutElement {
        val sayilan = VakitHesabi.sayilanAn(yuk, an)
        val aktif = sayilan?.takeIf { it.mod == KalanSure.Mod.CIKIS }?.let { s ->
            ozet.satirlar.indexOfFirst { it.tarih == s.tarih && it.vakit == s.vakit }.takeIf { it >= 0 }
        }
        val aktifSatir = aktif?.let { ozet.satirlar[it] }
        val kalanVar = ozet.haller.contains(GunDurumu.Hal.KALAN)

        // "Bugün 2/5" yazısı KALDIRILDI: çevredeki beş yay aynı şeyi metinsiz söylüyor
        // (kılınan parlak). Sayı ekran okuyucuda kalır; uygulamayı açma dokunuşu vakit adına geçti.
        val sutun = LayoutElementBuilders.Column.Builder()
            .setHorizontalAlignment(LayoutElementBuilders.HORIZONTAL_ALIGN_CENTER)
        val dil = this.dil
        val acmaAciklamasi = getString(R.string.bugun_acma_aciklamasi, ozet.kilinanSayisi, GunDurumu.FARZ_SAYISI)
        if (sayilan != null) {
            val girisMi = sayilan.mod == KalanSure.Mod.GIRIS
            sutun.addContent(
                LayoutElementBuilders.Box.Builder()
                    .setModifiers(tiklanabilir(UYGULAMAYI_AC, uygulamayiAc(), acmaAciklamasi))
                    .addContent(TileOrtak.metin(sayilan.ad(dil), 20f, SaatPaleti.vakitRengi(sayilan.vakit), true, sifir = sifir))
                    .build()
            )
            sutun.addContent(
                TileOrtak.dinamikMetin(
                    TileOrtak.kalanMetni(
                        sayilan.hedef,
                        getString(if (girisMi) R.string.tile_giris else R.string.tile_cikis, VakitHesabi.saat(sayilan.hedef)),
                        dil,
                        sifir = sifir,
                    ),
                    22f, SaatPaleti.METIN, true,
                    // En geniş kalıp ("23 sa 59 dk sonra") — Türkçede eski sabitle aynı genişlik.
                    kalip = TileOrtak.kalanKalibi(dil, getString(R.string.tile_sonra, TileOrtak.YER_TUTUCU)),
                    sifir = sifir,
                )
            )
            sutun.addContent(TileOrtak.metin(AnaEkranKarari.altYazi(sayilan.mod, dil), 13f, TileOrtak.ALT_YAZI, sifir = sifir))
        } else {
            sutun.addContent(
                LayoutElementBuilders.Box.Builder()
                    .setModifiers(tiklanabilir(UYGULAMAYI_AC, uygulamayiAc(), acmaAciklamasi))
                    .addContent(
                        TileOrtak.metin(
                            getString(R.string.bugun_sayi, ozet.kilinanSayisi, GunDurumu.FARZ_SAYISI),
                            12f,
                            SaatPaleti.METIN2,
                            sifir = sifir,
                        )
                    )
                    .build()
            )
        }
        sutun.addContent(bosluk(6f))
        val dugme = aktifSatir?.let { s ->
            val benim = { k: BugunTileKarari.Karar.OnayBekle -> k.kimlik == VakitHesabi.kimlik(s.tarih, s.vakit) }
            kildimDugmesi(s, uretim, onay?.takeIf(benim), geri?.takeIf(benim), dil)
        }
        if (dugme != null) {
            sutun.addContent(dugme)
            sutun.addContent(bosluk(4f))
        }
        sutun.addContent(
            // Yapılacak iş yokken ipucu satırı tesbihat kısayoluna döner (issue #293).
            if (BugunTileKarari.tesbihatKisayoluGoster(onay != null, kalanVar)) {
                tesbihatKisayolu()
            } else {
                ipucuSatiri(ipucu(yuk, ozet, an, onay, aktif, dil), if (onay != null) SaatPaleti.KERAHAT else TileOrtak.ALT_YAZI)
            }
        )
        val gokyuzu = VakitHesabi.simdiki(yuk, an)?.vakit ?: "yatsi"
        return TileOrtak.sahne(gokyuzu, *halka(yuk, ozet, an), sutun.build()).build()
    }

    /**
     * İpucu dairenin alt kirişine sığacak genişlikte, gerekirse iki satır: genişliksiz tek
     * satır uzun dilde ("Inayofuata: Magharibi 18:10") halkanın üstüne taşıyordu (2026-10-30).
     */
    private fun ipucuSatiri(yazi: String, renk: Long): LayoutElementBuilders.LayoutElement =
        LayoutElementBuilders.Box.Builder()
            .setWidth(dp(resources.configuration.screenWidthDp * IPUCU_GENISLIK_ORANI + 2 * TileOrtak.ZEMIN_PAYI))
            .addContent(
                LayoutElementBuilders.Text.Builder()
                    .setText(rakamlariYerellestir(yazi, sifir))
                    .setMaxLines(2)
                    .setMultilineAlignment(LayoutElementBuilders.TEXT_ALIGN_CENTER)
                    .setFontStyle(TileOrtak.yaziStili(13f, renk, false))
                    .setModifiers(TileOrtak.koyuZemin())
                    .build()
            )
            .build()

    private fun ipucu(
        yuk: Yuk,
        ozet: GunDurumu.Ozet,
        an: Long,
        onay: BugunTileKarari.Karar.OnayBekle?,
        aktif: Int?,
        dil: String,
    ): String = when {
        onay != null && VakitHesabi.kerahatMi(yuk, an) -> getString(R.string.bugun_kerahat_tekrar)
        onay != null -> getString(R.string.bugun_onay_tekrar)
        ozet.kilinanSayisi == GunDurumu.FARZ_SAYISI -> getString(R.string.bugun_tamam)
        else -> ozet.satirlar.withIndex()
            .firstOrNull { (i, s) -> i != aktif && GunDurumu.halBul(s) == GunDurumu.Hal.KALAN }
            ?.let { getString(R.string.bugun_kilinmadi, VakitHesabi.ad(it.value.vakit, dil)) }
            ?: ozet.satirlar.firstOrNull { !it.girdi }?.let {
                getString(R.string.bugun_siradaki, VakitHesabi.ad(it.vakit, dil), VakitHesabi.saat(it.ms))
            }
            ?: ""
    }

    /** "Kıldım" (iki dokunuş) / "Tekrar dokunun" / "✓ Kılındı". Yalnız şu anki vakit. */
    private fun kildimDugmesi(
        s: VakitHesabi.Satir,
        uretim: Long,
        onay: BugunTileKarari.Karar.OnayBekle?,
        geri: BugunTileKarari.Karar.OnayBekle?,
        dil: String,
    ): LayoutElementBuilders.LayoutElement? {
        val hal = GunDurumu.halBul(s)
        val kimlik = VakitHesabi.kimlik(s.tarih, s.vakit)
        val ad = VakitHesabi.ad(s.vakit, dil)
        val g = when {
            onay != null -> Gorunum(
                SaatPaleti.KERAHAT, SaatPaleti.ZEMIN,
                getString(R.string.bugun_tekrar_dokunun), getString(R.string.bugun_onay_tekrar),
            )
            geri != null -> Gorunum(
                CAM, SaatPaleti.METIN, getString(R.string.tesbihat_geri_al), getString(R.string.tesbihat_geri_al), TileOrtak.GERI,
            )
            hal == GunDurumu.Hal.KILINDI -> Gorunum(
                CAM, SaatPaleti.EYLEM, getString(R.string.kilindi_isareti),
                getString(if (s.esitleniyor) R.string.bugun_kilindi_esitleniyor else R.string.bugun_kilindi, ad),
            )
            s.isaretlenebilir -> Gorunum(
                SaatPaleti.EYLEM, SaatPaleti.EYLEM_USTU,
                getString(R.string.kildim), AnaEkranKarari.dugmeAciklamasi(ad, dil), TileOrtak.TAMAM,
            )
            else -> return null
        }
        val belirtec = ModifiersBuilders.Modifiers.Builder()
            .setBackground(
                ModifiersBuilders.Background.Builder()
                    .setColor(TileOrtak.renk(g.zemin))
                    .setCorner(ModifiersBuilders.Corner.Builder().setRadius(dp(DUGME_YUKSEKLIK_DP / 2)).build())
                    .build()
            )
            .setPadding(ModifiersBuilders.Padding.Builder().setStart(dp(16f)).setEnd(dp(16f)).build())
            .setSemantics(
                ModifiersBuilders.Semantics.Builder()
                    .setContentDescription(g.aciklama)
                    .setRole(ModifiersBuilders.SEMANTICS_ROLE_BUTTON)
                    .build()
            )
        // Yalnız işaretlenebilir vakit tıklanabilir; yükleme eylemi tile'ı yeniden ister.
        if (onay != null || geri != null || (hal != GunDurumu.Hal.KILINDI && s.isaretlenebilir)) {
            val id = when {
                onay != null -> BugunTileKarari.onayKimligi(kimlik, onay.secimMs)
                geri != null -> BugunTileKarari.geriKimligi(kimlik, geri.secimMs)
                else -> BugunTileKarari.secKimligi(kimlik, uretim)
            }
            belirtec.setClickable(
                ModifiersBuilders.Clickable.Builder()
                    .setId(id)
                    .setOnClick(ActionBuilders.LoadAction.Builder().build())
                    .build()
            )
        }
        return LayoutElementBuilders.Box.Builder()
            .setHeight(dp(DUGME_YUKSEKLIK_DP))
            .setModifiers(belirtec.build())
            .addContent(
                LayoutElementBuilders.Row.Builder().setVerticalAlignment(LayoutElementBuilders.VERTICAL_ALIGN_CENTER).apply {
                    g.simge?.let {
                        addContent(TileOrtak.simge(it, 20f, g.yazi))
                        addContent(LayoutElementBuilders.Spacer.Builder().setWidth(dp(4f)).build())
                    }
                    addContent(TileOrtak.metin(g.etiket, 17f, g.yazi, true, sifir = sifir))
                }.build(),
            )
            .build()
    }

    private data class Gorunum(val zemin: Long, val yazi: Long, val etiket: String, val aciklama: String, val simge: String? = null)

    /** Günün halkası: ana ekranla aynı açılar (protolayout'ta 0° saat 12'dir, Compose'da saat 3). */
    private fun halka(yuk: Yuk, ozet: GunDurumu.Ozet, an: Long): Array<LayoutElementBuilders.LayoutElement> {
        val yaylar = SahneKarari.halka(yuk, ozet.tarih, ozet.satirlar).map { d ->
            val ton = SaatPaleti.vakitRengi(d.vakit)
            yay(degrees(d.basAci + 90f), LayoutElementBuilders.ARC_ANCHOR_START, d.tarama, YAY_KALINLIK_DP, if (d.kilindi) ton else ton and SONUK)
        }
        val nokta = yay(
            TileOrtak.yuruyenAci(SahneKarari.aci(an) + 90f, an), LayoutElementBuilders.ARC_ANCHOR_CENTER, 0.5f, NOKTA_DP, NOKTA_RENGI,
        )
        return (yaylar + nokta).toTypedArray()
    }

    private fun yay(aci: DimensionBuilders.DegreesProp, capa: Int, uzunluk: Float, kalinlik: Float, renk: Long) = yayKutusu(
        LayoutElementBuilders.Arc.Builder().setAnchorAngle(aci).setAnchorType(capa)
            .addContent(
                LayoutElementBuilders.ArcLine.Builder()
                    .setLength(degrees(uzunluk)).setThickness(dp(kalinlik)).setColor(TileOrtak.renk(renk)).build(),
            )
            .build(),
    )

    private fun yayKutusu(yay: LayoutElementBuilders.Arc): LayoutElementBuilders.LayoutElement =
        LayoutElementBuilders.Box.Builder()
            .setWidth(expand()).setHeight(expand())
            .setModifiers(
                ModifiersBuilders.Modifiers.Builder()
                    .setPadding(ModifiersBuilders.Padding.Builder().setAll(dp(4f)).build())
                    .build()
            )
            .addContent(yay)
            .build()

    private fun tiklanabilir(id: String, eylem: ActionBuilders.Action, aciklama: String) =
        ModifiersBuilders.Modifiers.Builder()
            .setClickable(ModifiersBuilders.Clickable.Builder().setId(id).setOnClick(eylem).build())
            .setSemantics(ModifiersBuilders.Semantics.Builder().setContentDescription(aciklama).build())
            .build()

    /** Küçük hap düğme: ipucu satırının yerini alır, yükseklik neredeyse aynı kalır. */
    private fun tesbihatKisayolu(): LayoutElementBuilders.LayoutElement =
        LayoutElementBuilders.Box.Builder()
            .setHeight(dp(KISAYOL_YUKSEKLIK_DP))
            .setModifiers(
                ModifiersBuilders.Modifiers.Builder()
                    .setClickable(
                        ModifiersBuilders.Clickable.Builder()
                            .setId(TESBIHAT_AC)
                            .setOnClick(
                                ActionBuilders.LaunchAction.Builder()
                                    .setAndroidActivity(
                                        ActionBuilders.AndroidActivity.Builder()
                                            .setPackageName(packageName)
                                            .setClassName(TesbihatAktivite::class.java.name)
                                            .build()
                                    )
                                    .build()
                            )
                            .build()
                    )
                    .setSemantics(
                        ModifiersBuilders.Semantics.Builder()
                            .setContentDescription(getString(R.string.tesbihat_ac))
                            .setRole(ModifiersBuilders.SEMANTICS_ROLE_BUTTON)
                            .build()
                    )
                    .setBackground(
                        ModifiersBuilders.Background.Builder()
                            .setColor(TileOrtak.renk(CAM))
                            .setCorner(ModifiersBuilders.Corner.Builder().setRadius(dp(KISAYOL_YUKSEKLIK_DP / 2)).build())
                            .build()
                    )
                    .setPadding(
                        ModifiersBuilders.Padding.Builder().setStart(dp(10f)).setEnd(dp(10f)).build()
                    )
                    .build()
            )
            .addContent(TileOrtak.metin(getString(R.string.tesbihat_adi), 13f, SaatPaleti.METIN, sifir = sifir))
            .build()

    private fun uygulamayiAc(): ActionBuilders.Action =
        ActionBuilders.LaunchAction.Builder()
            .setAndroidActivity(
                ActionBuilders.AndroidActivity.Builder()
                    .setPackageName(packageName)
                    .setClassName(AnaAktivite::class.java.name)
                    .build()
            )
            .build()

    private fun bosluk(yukseklik: Float) = LayoutElementBuilders.Spacer.Builder().setHeight(dp(yukseklik)).build()

    companion object {
        private const val PREFS = "saat_bugun_tile"
        private const val SON_ISLENEN = "son_islenen_tik"
        private const val ONAY_KIMLIK = "onay_kimlik"
        private const val ONAY_SECIM = "onay_secim_ms"
        private const val GERI_KIMLIK = "geri_kimlik"
        private const val GERI_ISARET = "geri_isaret_ms"
        /** Sahne düğmesinin koyu camı (`DugmeTuru.CAM`). */
        private const val CAM = 0xD1121A2AL
        private const val UYGULAMAYI_AC = "uygulamayi_ac"
        private const val TESBIHAT_AC = "tesbihat_ac"

        /**
         * Kısayol hapı ipucu satırından (11 sp ≈ 15 dp) yalnız birkaç dp yüksek: küçük
         * yuvarlak ekranda düzen kenara itilmesin. Dokunma hedefi 48 dp'nin altındadır —
         * tile'ın birincil eylemi değil, uygulamada da aynı giriş var.
         */
        private const val KISAYOL_YUKSEKLIK_DP = 26f

        /** "Kıldım" hapı: tile'ın birincil eylemi, dokunma hedefi 48 dp (Wear yönergesi). */
        private const val DUGME_YUKSEKLIK_DP = 48f

        /**
         * Girdi tavanı: her girdi tam bir düzen taşır (yük 31 gün ≈ 186 sınır).
         * 60 girdi ≈ 10 gün; tazelikte (6 sa) çizelge diskteki yükten yeniden kurulduğu
         * için ufuk kayar — telefon günlerce susa bile tile yükün sonuna kadar dolu kalır.
         */
        private const val MAKS_GIRDI = 60
        private const val TAZELIK_MS = 6L * 60 * 60 * 1000

        private const val YAY_KALINLIK_DP = 5f
        private const val NOKTA_DP = 9f
        private const val NOKTA_RENGI = 0xFFFFF3CFL
        /** Kılınmamış vaktin yayı %30 görünür (`GunHalkasi` ile aynı). */
        private const val SONUK = 0x4DFFFFFFL

        /**
         * İpucu kutusunun ekran genişliğine oranı: satır dairenin alt kirişinde durur (192 dp
         * ekranda ≈ 138 dp), halka ve yay payı düşülmüş.
         */
        private const val IPUCU_GENISLIK_ORANI = 0.72f
    }
}
