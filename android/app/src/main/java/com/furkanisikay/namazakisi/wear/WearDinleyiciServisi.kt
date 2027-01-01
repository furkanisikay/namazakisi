package com.furkanisikay.namazakisi.wear

import android.util.Log
import com.furkanisikay.namazakisi.cekirdek.KildimKuyruguKurallari
import com.furkanisikay.namazakisi.cekirdek.SaatKomutKurallari
import com.furkanisikay.namazakisi.kildim.KildimKuyrugu
import com.furkanisikay.namazakisi.ortak.rekat.RekatEsi
import com.furkanisikay.namazakisi.widget.WidgetGuncelleyici
import com.google.android.gms.tasks.Task
import com.google.android.gms.tasks.Tasks
import com.google.android.gms.wearable.DataEvent
import com.google.android.gms.wearable.DataEventBuffer
import com.google.android.gms.wearable.DataItem
import com.google.android.gms.wearable.DataMapItem
import com.google.android.gms.wearable.MessageEvent
import com.google.android.gms.wearable.Wearable
import com.google.android.gms.wearable.WearableListenerService

/**
 * Saat → telefon "Kıldım" alıcısı (issue #269).
 *
 * Saat `/namazakisi/kildim/<tarih>_<vakit>` DataItem'ı yazar; burada:
 * 1. öğe doğrulanıp KALICI kuyruğa alınır ([KildimKuyrugu], kaynak `wear` — widget,
 *    hızlı ayarlar ve kısayolla ORTAK kuyruk, issue #275/#276) ve DataItem silinir,
 *    `geri` işaretliyse işaret kaldırılır (saatteki "Geri al"),
 * 2. widget "işaretleniyor" çizilir, JS uyandırılır ([KildimKuyrugu.jsUyandir]:
 *    ön plandaysa olay, değilse headless görev).
 *
 * `startService` API 26+'da arka plan kısıtına takılabilir ("Not allowed to start
 * service"). Bu bir HATA DEĞİLDİR: öğe kuyrukta kalır, uygulama ön plana gelince
 * ve 15 dk'lık arka plan görevinde işlenir. Foreground service bilinçli olarak
 * KULLANILMAZ (AGENTS.md).
 */
class WearDinleyiciServisi : WearableListenerService() {

    companion object {
        private const val TAG = "WearDinleyici"
        const val KILDIM_YOLU_ONEKI = "/namazakisi/kildim/"
    }

    /**
     * Saat → telefon KOMUTLARI (saat W3): Namaz modu, Camideyim cevabı, uyandırma kapandı.
     * RPC (`MessageClient.sendRequest`): cevap aynı turda saate döner. Yollar manifest
     * filtresinde (`REQUEST_RECEIVED`) AYRICA listelidir; kurallar `SaatKomutKurallari`'nda.
     */
    override fun onRequest(nodeId: String, path: String, request: ByteArray): Task<ByteArray>? {
        if (path == SaatKomutKurallari.TV_BIRLIKTE_YOLU) {
            val dk = SaatKomutKurallari.tvBirlikteDk(request.toString(Charsets.UTF_8))
                ?: return Tasks.forResult(SaatKomutKurallari.cevap("gecersiz").toByteArray(Charsets.UTF_8))
            return TvIstekServisi.gonder(this, dk)
        }
        val cevap = SaatKomutIsleyici.isle(this, path, request)
        // Durum değiştiyse saatteki çip hemen tazelensin (modül yayını da gelir; içerik aynıysa yazılmaz).
        SaatDurumu.gonder(this)
        return Tasks.forResult(cevap.toByteArray(Charsets.UTF_8))
    }

    /** Saat rekât saymaya başladı ya da bitirdi (`RekatEsi`): ikisi birden saymaz. */
    override fun onMessageReceived(olay: MessageEvent) {
        RekatEsi.geldi(this, olay.path)
    }

    /** Telefon uzaktayken verilen uyandırma cevabı: anlık komutla AYNI gövdeden işlenir. */
    private fun uyandirmaCevabi(oge: DataItem) {
        try {
            val govde = DataMapItem.fromDataItem(oge).dataMap.getString("govde")
            SaatKomutIsleyici.isle(this, SaatKomutKurallari.UYANDIRMA_KAPANDI_YOLU, govde?.toByteArray(Charsets.UTF_8))
        } catch (e: Exception) {
            Log.w(TAG, "Uyandirma cevabi okunamadi", e)
        } finally {
            Wearable.getDataClient(this).deleteDataItems(oge.uri)
        }
    }

    override fun onDataChanged(dataEvents: DataEventBuffer) {
        var yeniOge = false
        for (olay in dataEvents) {
            if (olay.type != DataEvent.TYPE_CHANGED) continue
            val oge = olay.dataItem
            val yol = oge.uri.path ?: continue
            if (yol.startsWith(SaatKomutKurallari.UYANDIRMA_CEVAP_ONEKI)) {
                uyandirmaCevabi(oge)
                continue
            }
            if (!yol.startsWith(KILDIM_YOLU_ONEKI)) continue
            try {
                val harita = DataMapItem.fromDataItem(oge).dataMap
                val tarih = harita.getString("tarih")
                val vakit = harita.getString("vakit")
                val simdi = System.currentTimeMillis()
                // Basış anı saatten gelir: bağlantı geç kurulsa da işaretin anı ve sırası doğru kalır.
                val ms = harita.getLong("zamanMs", simdi).takeIf { it in 1..simdi } ?: simdi
                // Saatte rekât sayımı farzı tamamladıysa kaynak ve başlangıç da gelir.
                val kaynak = if (harita.getString("kaynak") == KildimKuyruguKurallari.KAYNAK_REKAT_SAAT) KildimKuyruguKurallari.KAYNAK_REKAT_SAAT
                else KildimKuyruguKurallari.KAYNAK_WEAR
                val eklendi = if (harita.getBoolean("geri", false)) {
                    KildimKuyrugu.geriEkle(this, tarih, vakit, kaynak, ms)
                } else {
                    KildimKuyrugu.ekle(this, tarih, vakit, kaynak, ms, harita.getLong("baslangic", 0))
                }
                if (eklendi) {
                    yeniOge = true
                } else {
                    Log.w(TAG, "Gecersiz kildim istegi atlandi: $yol")
                }
            } catch (e: Exception) {
                Log.w(TAG, "Kildim istegi okunamadi: $yol", e)
            } finally {
                // İşlendi (ya da geçersiz) — saat tarafında birikmesin.
                Wearable.getDataClient(this).deleteDataItems(oge.uri)
            }
        }
        if (yeniOge) {
            WidgetGuncelleyici.tumunuGuncelle(this)
            KildimKuyrugu.jsUyandir(this)
        }
    }
}
