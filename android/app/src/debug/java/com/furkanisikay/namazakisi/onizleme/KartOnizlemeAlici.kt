package com.furkanisikay.namazakisi.onizleme

import android.app.NotificationChannel
import android.app.NotificationManager
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.os.Build
import androidx.core.app.NotificationCompat
import expo.modules.countdownnotification.ArayuzDili
import expo.modules.countdownnotification.BildirimKarti
import expo.modules.countdownnotification.CountdownNotificationHelper
import org.json.JSONArray
import java.io.File

/**
 * YALNIZ DEBUG derlemesinde: resimli bildirim kartlarının ekran görüntüsü için
 * (`scripts/android-bildirim-kartlari.sh`). `files/kart-onizleme.json`'daki örneklerden
 * `sira` ile seçilenleri (virgüllü) gerçek çizim koduyla gösterir; `duz` = kartsız hâli.
 */
class KartOnizlemeAlici : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        val nm = context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
        nm.cancelAll()
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            nm.createNotificationChannel(NotificationChannel(KANAL, "Önizleme", NotificationManager.IMPORTANCE_DEFAULT))
        }
        val ornekler = JSONArray(File(context.filesDir, "kart-onizleme.json").readText())
        val duz = intent.getBooleanExtra("duz", false)
        intent.getStringExtra("sira").orEmpty().split(',').mapNotNull { it.toIntOrNull() }.forEach { sira ->
            val o = ornekler.getJSONObject(sira)
            ArayuzDili.kaydet(context, o.getString("dil"))
            val baslik = o.getString("baslik")
            val govde = o.getString("govde")
            val sayac = o.optJSONObject("sayac")
            if (sayac != null) {
                CountdownNotificationHelper.showCountdownNotification(
                    context, sayac.getString("id"), System.currentTimeMillis() + sayac.getLong("dk") * 60_000,
                    baslik, govde, KANAL, "", sayac.getString("tema"),
                )
                return@forEach
            }
            val kurucu = NotificationCompat.Builder(context, KANAL)
                .setSmallIcon(CountdownNotificationHelper.smallIconRes(context, ""))
                .setContentTitle(baslik)
                .setContentText(govde)
                // Ayrı gruplar: sistem üç bildirimi tek satırlık listeye toplamasın.
                .setGroup("ornek-$sira")
                .setStyle(NotificationCompat.BigTextStyle().bigText(govde))
            o.optString("dugme").takeIf { it.isNotEmpty() }?.let { kurucu.addAction(0, it, CountdownNotificationHelper.launchPendingIntent(context)) }
            val bildirim = kurucu.build()
            nm.notify(1000 + sira, if (duz) bildirim else BildirimKarti.giydir(context, bildirim, o))
        }
    }

    private companion object {
        const val KANAL = "kart_onizleme"
    }
}
