package com.furkanisikay.namazakisi.tv.veri

import android.app.AlarmManager
import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.os.PowerManager
import android.provider.Settings
import com.furkanisikay.namazakisi.tv.cekirdek.PanoHesabi
import com.furkanisikay.namazakisi.tv.cekirdek.Vakit
import com.furkanisikay.namazakisi.tv.cekirdek.VakitHesabi
import com.furkanisikay.namazakisi.tv.ui.PanoActivity
import java.time.LocalDate
import java.time.ZoneId

/**
 * "Vakit girince açılsın": başka uygulama açıkken vakit girince panoyu öne getirir. Yalnız
 * "diğer uygulamaların üzerinde göster" izni verildiyse kurulur ve yalnız ekran AÇIKSA açar;
 * kapalı televizyonu uyandırmaz, ses çıkarmaz. Her vakitte bir sonrakini kurar.
 */
class VakitAlarmi : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        if (intent.action == EYLEM && acikMi(context) && !PanoActivity.gorunur &&
            context.getSystemService(PowerManager::class.java).isInteractive
        ) {
            context.startActivity(
                Intent(context, PanoActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK).putExtra(PanoActivity.KENDILIGINDEN, true),
            )
        }
        kur(context)
    }

    companion object {
        private const val EYLEM = "com.furkanisikay.namazakisi.tv.VAKIT_GIRDI"

        fun izinVar(context: Context) = Settings.canDrawOverlays(context)

        private fun acikMi(context: Context) = izinVar(context) && PanoAyarlari(context).vakitSahnesi

        /** Sıradaki vakte kurar; ayar kapalıysa, izin ya da konum yoksa kurulu olanı kaldırır. */
        fun kur(context: Context) {
            val alarm = context.getSystemService(AlarmManager::class.java)
            val niyet = PendingIntent.getBroadcast(
                context, 0, Intent(context, VakitAlarmi::class.java).setAction(EYLEM),
                PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
            )
            val il = KonumDeposu(context).seciliIl()
            val bolge = ZoneId.systemDefault()
            if (il == null || !acikMi(context) || !VakitHesabi.olusuyor(il, LocalDate.now(bolge))) {
                alarm.cancel(niyet)
                return
            }
            fun durum(ms: Long) = PanoHesabi.hesapla(ms, bolge) { VakitHesabi.hesapla(il.lat, il.lng, it, il.hesap) }
            var sonraki = durum(System.currentTimeMillis())
            // Güneşin doğuşu namaz vakti değildir, atlanır.
            if (sonraki.siradaki == Vakit.GUNES) sonraki = durum(sonraki.siradakiMs)
            val an = sonraki.siradakiMs + 500
            try {
                alarm.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, an, niyet)
            } catch (_: SecurityException) {
                // Tam zamanlı alarm hakkı yoksa birkaç dakika sapabilir.
                alarm.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, an, niyet)
            }
        }
    }
}
