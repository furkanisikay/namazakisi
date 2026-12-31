package com.furkanisikay.namazakisi.wear

import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.content.ServiceConnection
import android.os.Binder
import android.os.Handler
import android.os.IBinder
import android.os.Looper
import android.util.Log
import com.facebook.react.HeadlessJsTaskService
import com.facebook.react.bridge.Arguments
import com.facebook.react.jstasks.HeadlessJsTaskConfig
import com.furkanisikay.namazakisi.cekirdek.SaatKomutKurallari
import com.google.android.gms.tasks.Task
import com.google.android.gms.tasks.TaskCompletionSource

/**
 * Saatten "Birlikte kılalım": televizyonun anahtarları JS tarafında (SecureStore) durduğu için isteği
 * JS gönderir. Görev adı `index.ts > registerHeadlessTask('TvBirlikte', …)` ile AYNI.
 *
 * Servis başlatılmaz, BAĞLANILIR: `startService` arka planda yasaklanabilir, bağlanmak yasaklanmaz.
 */
class TvIstekServisi : HeadlessJsTaskService() {
    override fun onBind(intent: Intent): IBinder {
        val veri = Arguments.createMap().apply {
            putString("id", intent.getStringExtra(EK_ID))
            putInt("dk", intent.getIntExtra(EK_DK, 0))
        }
        startTask(HeadlessJsTaskConfig(GOREV_ADI, veri, ZAMAN_ASIMI_MS, true))
        return Binder()
    }

    companion object {
        const val GOREV_ADI = "TvBirlikte"

        /** Saatin bekleme süresinden (`TelefonIstemcisi.TV_ZAMAN_ASIMI_MS`) kısa: "ulaşılamadı"yı telefon söylesin. */
        private const val ZAMAN_ASIMI_MS = 18_000L
        private const val EK_ID = "id"
        private const val EK_DK = "dk"
        private val bekleyen = mutableMapOf<String, (String) -> Unit>()

        fun gonder(context: Context, dk: Int): Task<ByteArray> {
            val ctx = context.applicationContext
            val kaynak = TaskCompletionSource<ByteArray>()
            Handler(Looper.getMainLooper()).post {
                val id = System.nanoTime().toString()
                val baglanti = object : ServiceConnection {
                    override fun onServiceConnected(ad: ComponentName?, b: IBinder?) = Unit
                    override fun onServiceDisconnected(ad: ComponentName?) = Unit
                }
                bekleyen[id] = { json ->
                    bekleyen.remove(id)
                    kaynak.trySetResult(json.toByteArray(Charsets.UTF_8))
                    ctx.unbindService(baglanti)
                }
                try {
                    // Eylem isteğe özel: aynı niyetle ikinci bağlanış `onBind`'ı yeniden çağırmaz.
                    val niyet = Intent(ctx, TvIstekServisi::class.java).setAction(id).putExtra(EK_ID, id).putExtra(EK_DK, dk)
                    ctx.bindService(niyet, baglanti, Context.BIND_AUTO_CREATE)
                } catch (e: Exception) {
                    Log.w("TvIstek", "Televizyon istegi baslatilamadi", e)
                }
                Handler(Looper.getMainLooper()).postDelayed({ bitti(id, SaatKomutKurallari.cevap("ulasilamadi")) }, ZAMAN_ASIMI_MS)
            }
            return kaynak.task
        }

        /** JS'in cevabı (`WearSenkron.tvCevabi`); ana iş parçacığında, bilinmeyen kimlik yok sayılır. */
        fun bitti(id: String, json: String) {
            Handler(Looper.getMainLooper()).post { bekleyen[id]?.invoke(json) }
        }
    }
}
