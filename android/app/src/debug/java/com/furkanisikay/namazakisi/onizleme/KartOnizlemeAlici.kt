package com.furkanisikay.namazakisi.onizleme

import android.app.NotificationChannel
import android.app.NotificationManager
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.os.Build
import android.view.View
import android.view.ViewGroup
import android.widget.FrameLayout
import android.widget.TextView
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
 * `olc` = "bas-son": `files/kart-olcum.json`'daki kartları göstermeden ölçer.
 * `eylemler` / `uzaktanBas`: bildirimi BAŞKA cihaz gibi okur (saat ve bilgisayar yalnız
 * bildirimin kendi düğmelerini görür, basınca o düğmenin `PendingIntent`'i çalışır).
 */
class KartOnizlemeAlici : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        val nm = context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
        intent.getStringExtra("olc")?.let { return olc(context, it) }
        intent.getStringExtra("eylemler")?.let { return eylemleriYaz(context, nm, it) }
        intent.getStringExtra("uzaktanBas")?.let { ad ->
            nm.activeNotifications.flatMap { it.notification.actions.orEmpty().toList() }.first { it.title.toString() == ad }.actionIntent.send()
            return
        }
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
                .setStyle(NotificationCompat.BigTextStyle().bigText(govde))
            o.optString("dugme").split('|').filter { it.isNotEmpty() }.forEach { kurucu.addAction(0, it, CountdownNotificationHelper.launchPendingIntent(context)) }
            val bildirim = kurucu.build()
            nm.notify(1000 + sira, if (duz) bildirim else BildirimKarti.giydir(context, bildirim, o))
        }
    }

    private fun eylemleriYaz(context: Context, nm: NotificationManager, ad: String) {
        val adlar = nm.activeNotifications.flatMap { it.notification.actions.orEmpty().toList() }.map { it.title.toString() }
        File(context.filesDir, "kart-eylemler.txt").appendText("$ad\t${adlar.joinToString("|")}\n")
    }

    /** Satır: ad, kapalı yükseklik, açık yükseklik (dp), üç noktayla kesilen alanlar. */
    private fun olc(context: Context, aralik: String) {
        val (bas, son) = aralik.split('-').map { it.toInt() }
        val ornekler = JSONArray(File(context.filesDir, "kart-olcum.json").readText())
        val yogunluk = context.resources.displayMetrics.density
        // Kartın telefonda aldığı en dar genişlik (`BildirimKarti.MetinOlcusu.alanDp`).
        val en = ((context.resources.configuration.screenWidthDp.coerceIn(320, 480) - 100) * yogunluk).toInt()
        // Kapalı kartın sağında sistemin açma oku durur (`darYaziDp`).
        val acmaOku = (40 * yogunluk).toInt()
        val cikti = StringBuilder()
        for (i in bas until minOf(son, ornekler.length())) {
            val o = ornekler.getJSONObject(i)
            ArayuzDili.kaydet(context, o.getString("dil"))
            val duz = NotificationCompat.Builder(context, KANAL).setSmallIcon(CountdownNotificationHelper.smallIconRes(context, ""))
                .setContentTitle(o.getString("baslik")).setContentText(o.getString("govde")).build()
            val n = BildirimKarti.giydir(context, duz, o)
            val kesik = mutableListOf<String>()
            @Suppress("DEPRECATION")
            val boylar = listOf(n.contentView, n.bigContentView).map { rv ->
                val v = rv.apply(context, FrameLayout(context))
                v.measure(View.MeasureSpec.makeMeasureSpec(if (rv === n.contentView) en - acmaOku else en, View.MeasureSpec.EXACTLY), View.MeasureSpec.UNSPECIFIED)
                v.layout(0, 0, v.measuredWidth, v.measuredHeight)
                kesikleriBul(v, if (rv === n.contentView) "kapali" else "acik", kesik)
                (v.measuredHeight / yogunluk).toInt()
            }
            cikti.append("${o.getString("ad")}\t${boylar[0]}\t${boylar[1]}\t${kesik.joinToString(",")}\n")
        }
        File(context.filesDir, "kart-olcum.txt").appendText(cikti.toString())
    }

    private fun kesikleriBul(v: View, yer: String, kesik: MutableList<String>) {
        if (v.visibility != View.VISIBLE) return
        if (v is ViewGroup) for (i in 0 until v.childCount) kesikleriBul(v.getChildAt(i), yer, kesik)
        val d = (v as? TextView)?.layout ?: return
        if (d.lineCount > 0 && d.getEllipsisCount(d.lineCount - 1) > 0) kesik += "$yer:${v.resources.getResourceEntryName(v.id)}"
    }

    private companion object {
        const val KANAL = "kart_onizleme"
    }
}
