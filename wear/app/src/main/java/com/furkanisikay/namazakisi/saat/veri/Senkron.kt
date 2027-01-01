package com.furkanisikay.namazakisi.saat.veri

import android.content.ComponentName
import android.content.Context
import android.net.Uri
import android.util.Log
import androidx.wear.tiles.TileService
import androidx.wear.watchface.complications.datasource.ComplicationDataSourceUpdateRequester
import com.furkanisikay.namazakisi.saat.cekirdek.TelefonKomutu
import com.furkanisikay.namazakisi.saat.cekirdek.VakitHesabi
import com.furkanisikay.namazakisi.saat.telefon.CamiDurumDeposu
import com.furkanisikay.namazakisi.saat.telefon.CamideBildirimi
import com.furkanisikay.namazakisi.saat.hatirlatma.Hatirlatici
import com.furkanisikay.namazakisi.saat.hatirlatma.MuhafizBildirimci
import com.furkanisikay.namazakisi.saat.komplikasyon.GunDagilimiKomplikasyonServisi
import com.furkanisikay.namazakisi.saat.komplikasyon.GunDagilimiYedekKomplikasyonServisi
import com.furkanisikay.namazakisi.saat.komplikasyon.GunlukIlerlemeKomplikasyonServisi
import com.furkanisikay.namazakisi.saat.komplikasyon.GunlukIlerlemeYedekKomplikasyonServisi
import com.furkanisikay.namazakisi.saat.komplikasyon.KerahatKomplikasyonServisi
import com.furkanisikay.namazakisi.saat.komplikasyon.KibleKomplikasyonServisi
import com.furkanisikay.namazakisi.saat.komplikasyon.SiradakiNamazKomplikasyonServisi
import com.furkanisikay.namazakisi.saat.komplikasyon.VakitCikisSaatiKomplikasyonServisi
import com.furkanisikay.namazakisi.saat.komplikasyon.VakitKomplikasyonServisi
import com.furkanisikay.namazakisi.saat.tile.BugunTileServisi
import com.furkanisikay.namazakisi.saat.tile.VakitTileServisi
import com.google.android.gms.wearable.DataMapItem
import com.google.android.gms.wearable.PutDataMapRequest
import com.google.android.gms.wearable.Wearable
import kotlinx.coroutines.tasks.await

/**
 * Data Layer yolları — telefon tarafının aynası (`WearSenkronModulu.kt`,
 * `WearDinleyiciServisi.kt`). Yollar iki tarafta AYNI olmalı.
 */
object Senkron {
    const val DURUM_YOLU = "/namazakisi/durum"
    const val KILDIM_YOLU_ONEKI = "/namazakisi/kildim/"
    private const val TAG = "SaatSenkron"

    /**
     * Yerel veri değişti (yeni yük ya da saatte "Kıldım") → yüzeyler + bağımsız
     * hatırlatma zinciri (issue #280) birlikte tazelenir.
     */
    fun yerelVeriDegisti(context: Context) {
        yuzeyleriTazele(context)
        Hatirlatici.tazele(context)
    }

    private val TILELAR = listOf(VakitTileServisi::class.java, BugunTileServisi::class.java)

    /**
     * Tüm komplikasyon veri kaynakları. Yeni bir kaynak eklenirse BURAYA da eklenmeli —
     * yoksa kılınmışlık değişince o yuva bir sonraki vakit sınırına kadar eski kalır.
     * Yedek ikizler (API 33 öncesi) cihazda devre dışıysa istek zararsızdır.
     */
    private val KOMPLIKASYONLAR = listOf(
        VakitKomplikasyonServisi::class.java,
        VakitCikisSaatiKomplikasyonServisi::class.java,
        SiradakiNamazKomplikasyonServisi::class.java,
        GunlukIlerlemeKomplikasyonServisi::class.java,
        GunlukIlerlemeYedekKomplikasyonServisi::class.java,
        GunDagilimiKomplikasyonServisi::class.java,
        GunDagilimiYedekKomplikasyonServisi::class.java,
        KerahatKomplikasyonServisi::class.java,
        // Kıble açısı yalnız konumla değişir; yeni yük (konum) gelince tazelenmeli.
        KibleKomplikasyonServisi::class.java,
    )

    /** Tile ve komplikasyonları tazele (zaman çizelgeleri yeniden kurulur). */
    fun yuzeyleriTazele(context: Context) {
        // Her yüzey kendi try'ında: biri patlarsa diğerleri yine tazelensin.
        for (tile in TILELAR) {
            try {
                TileService.getUpdater(context).requestUpdate(tile)
            } catch (e: Exception) {
                Log.w(TAG, "Tile tazelenemedi: ${tile.simpleName}", e)
            }
        }
        for (kaynak in KOMPLIKASYONLAR) {
            try {
                ComplicationDataSourceUpdateRequester
                    .create(context, ComponentName(context, kaynak))
                    .requestUpdateAll()
            } catch (e: Exception) {
                Log.w(TAG, "Komplikasyon tazelenemedi: ${kaynak.simpleName}", e)
            }
        }
    }

    /**
     * Uygulama açılışında Data Layer'daki SON yükü oku: dinleyici servis saat
     * kapalıyken gelen değişikliği kaçırmış olabilir; DataItem kalıcıdır.
     */
    suspend fun sonYukuCek(context: Context) {
        sonDurumuOku(context)
        gonderilmeyenleriYolla(context)
    }

    private suspend fun sonDurumuOku(context: Context) {
        try {
            val tampon = Wearable.getDataClient(context)
                .getDataItems(Uri.parse("wear://*$DURUM_YOLU"))
                .await()
            try {
                for (oge in tampon) {
                    val json = DataMapItem.fromDataItem(oge).dataMap.getString("yuk") ?: continue
                    if (YukDeposu(context).kaydet(json)) yerelVeriDegisti(context)
                }
            } finally {
                tampon.release()
            }
            // Camideyim durumu (saat W3) — saat kapalıyken gelmiş olabilir.
            val cami = Wearable.getDataClient(context)
                .getDataItems(Uri.parse("wear://*${TelefonKomutu.CAMI_DURUM_YOLU}"))
                .await()
            try {
                for (oge in cami) {
                    DataMapItem.fromDataItem(oge).dataMap.getString("durum")?.let { camiDurumuGeldi(context, it) }
                }
            } finally {
                cami.release()
            }
        } catch (e: Exception) {
            Log.w(TAG, "Son yuk cekilemedi", e)
        }
    }

    /** Camideyim / Namaz modu gösterimi geldi (saat W3): önbellek + kadran simgesi. */
    fun camiDurumuGeldi(context: Context, json: String) {
        val depo = CamiDurumDeposu(context)
        if (depo.kaydet(json)) CamideBildirimi.guncelle(context, depo.durum())
    }

    /**
     * Saatten "Kıldım": DataItem (MessageClient DEĞİL — bağlantı yokken kuyrukta
     * bekler). Telefon işleyince öğeyi siler ve güncel durumu geri gönderir.
     */
    suspend fun kildimGonder(context: Context, tarih: String, vakit: String, kaynak: String? = null, baslangicMs: Long = 0) {
        YukDeposu(context).bekleyenEkle(VakitHesabi.kimlik(tarih, vakit))
        // Telefon uzakta olsa da o vaktin kalan uyarıları HEMEN susar: bekleyen
        // kimlik zinciri o vakti atlatır, ekrandaki bildirim kaldırılır.
        MuhafizBildirimci.vakitBildiriminiKaldir(context, tarih, vakit)
        yerelVeriDegisti(context)
        kildimYaz(context, VakitHesabi.kimlik(tarih, vakit), kaynak, baslangicMs)
    }

    /**
     * Saatten "Geri al": AYNI öğe yoluna yazılır, böylece henüz gitmemiş "Kıldım"ın yerine geçer.
     * Vaktin kalan uyarıları yeniden kurulur ([yerelVeriDegisti]).
     */
    suspend fun kildimGeriAl(context: Context, tarih: String, vakit: String) {
        val kimlik = VakitHesabi.geriKimligi(tarih, vakit)
        YukDeposu(context).bekleyenEkle(kimlik)
        yerelVeriDegisti(context)
        kildimYaz(context, kimlik)
    }

    /** Yazılamamış "Kıldım"ları yeniden dener (uygulama açılışı ve telefondan her yeni yük). */
    suspend fun gonderilmeyenleriYolla(context: Context) {
        for (kimlik in YukDeposu(context).gonderilmeyenler()) {
            kildimYaz(context, kimlik)
        }
    }

    private suspend fun kildimYaz(context: Context, kimlik: String, kaynak: String? = null, baslangicMs: Long = 0) {
        val (tarih, vakit) = VakitHesabi.coz(kimlik)
        try {
            val istek = PutDataMapRequest.create("$KILDIM_YOLU_ONEKI${tarih}_$vakit").apply {
                dataMap.putString("tarih", tarih)
                dataMap.putString("vakit", vakit)
                dataMap.putLong("zamanMs", System.currentTimeMillis())
                // Rekât sayma: telefon Kıldım'ın kaynağını ve namazın başladığı anı bilsin.
                if (kaynak != null) dataMap.putString("kaynak", kaynak)
                if (baslangicMs > 0) dataMap.putLong("baslangic", baslangicMs)
                if (VakitHesabi.geriMi(kimlik)) dataMap.putBoolean("geri", true)
            }.asPutDataRequest().setUrgent()
            Wearable.getDataClient(context).putDataItem(istek).await()
            YukDeposu(context).gonderildi(kimlik)
        } catch (e: Exception) {
            // Öğe YAZILMADI (Data Layer'ın kuyruğunda değil) → `gonderilmeyenler`de kalır.
            Log.w(TAG, "Kildim istegi yazilamadi, yeniden denenecek", e)
        }
    }
}
