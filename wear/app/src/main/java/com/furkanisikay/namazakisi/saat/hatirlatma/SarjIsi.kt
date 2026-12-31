package com.furkanisikay.namazakisi.saat.hatirlatma

import android.app.job.JobInfo
import android.app.job.JobParameters
import android.app.job.JobScheduler
import android.app.job.JobService
import android.content.ComponentName
import android.content.Context
import android.os.PersistableBundle
import android.util.Log
import androidx.core.content.edit
import com.furkanisikay.namazakisi.saat.cekirdek.TelefonKomutu
import com.furkanisikay.namazakisi.saat.cekirdek.UyandirmaZinciri
import com.furkanisikay.namazakisi.saat.telefon.TelefonIstemcisi
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancel
import kotlinx.coroutines.launch

/**
 * Uyandırmaya az kala saat şarja takılırsa telefona haber verir: şarjdaki saat uyandırmaz, telefon
 * "sizi ben uyandıracağım" der. Takma anı alıcıyla duyulamaz (`ACTION_POWER_CONNECTED` Android
 * 8+'da gelmez), sistem işinin şarj koşulu duyar. Her uyandırma için en çok bir kez.
 */
class SarjIsi : JobService() {
    private val kapsam = CoroutineScope(SupervisorJob() + Dispatchers.IO)

    override fun onStartJob(is_: JobParameters): Boolean {
        val id = is_.extras.getString(ID) ?: return false
        getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit { putString(ID, id) }
        kapsam.launch {
            TelefonIstemcisi.gonder(applicationContext, TelefonKomutu.UYANDIRMA_SARJDA_YOLU, id)
            jobFinished(is_, false)
        }
        return true
    }

    override fun onStopJob(is_: JobParameters): Boolean = false

    override fun onDestroy() {
        kapsam.cancel()
        super.onDestroy()
    }

    companion object {
        private const val IS_NO = 4807
        private const val ID = "id"
        private const val PREFS = "saat_sarj_isi"
        private const val ONCESI_MS = 10 * 60 * 60_000L

        fun kur(context: Context, siradaki: UyandirmaZinciri.Aday?, simdi: Long) {
            try {
                val js = context.getSystemService(JobScheduler::class.java) ?: return
                val id = siradaki?.kayit?.id
                if (id == null) return js.cancel(IS_NO)
                if (js.getPendingJob(IS_NO)?.extras?.getString(ID) == id) return
                if (context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getString(ID, null) == id) return
                js.schedule(
                    JobInfo.Builder(IS_NO, ComponentName(context, SarjIsi::class.java))
                        .setRequiresCharging(true)
                        .setMinimumLatency((siradaki.ms - ONCESI_MS - simdi).coerceAtLeast(0L))
                        .setExtras(PersistableBundle().apply { putString(ID, id) })
                        .build(),
                )
            } catch (e: Exception) {
                Log.w("SarjIsi", "Sarj isi kurulamadi", e)
            }
        }
    }
}
