package com.furkanisikay.namazakisi.wear

import android.app.AlarmManager
import android.app.Notification
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.net.Uri
import android.os.BatteryManager
import android.os.Build
import android.os.PowerManager
import android.util.Log
import com.furkanisikay.namazakisi.R
import com.furkanisikay.namazakisi.cekirdek.MuhafizAlarmKurallari
import com.furkanisikay.namazakisi.cekirdek.MuhafizPlanKimligi
import com.furkanisikay.namazakisi.cekirdek.SaatKomutKurallari
import com.furkanisikay.namazakisi.dildeBaglam
import com.furkanisikay.namazakisi.kildim.KildimKuyrugu
import expo.modules.countdownnotification.BildirimKarti
import org.json.JSONObject

/**
 * Telefon ve saat ayrı düşünce hatırlatmayı KİM versin? Karar bildirim çizilirken, saatin o anki
 * hâline sorularak verilir (kurallar saf `SaatKomutKurallari`):
 *  - Telefon şarjda, saat kişiyle uzakta: o vaktin ilk hatırlatması çalar, sonrakiler sessiz.
 *  - "Önce bilek" açık (yükte `gec`): bildirim sessiz gelir, üç dakika sonra hâlâ duruyorsa çalar.
 *  - Saat şarjda dolmuş: hatırlatmaya bir satır eklenir.
 * Belirsizlikte telefon SUSMAZ. Yalnız muhafız planına uygulanır; gerçek alarm her zaman çalar.
 */
object AyriDusme {
    private const val TAG = "AyriDusme"

    /** Ad ve anahtarlar `AnonsReceiver` ile AYNI (modüller birbirini import etmez). */
    private const val DOSYA = "namazakisi_saat_uzak"
    private const val CALAN_VAKIT = "vakit_oneki"
    private const val CALAN_MS = "ms"
    private const val DOLU_GUN = "dolu_gun"

    private const val GECIKME_MS = 3 * 60_000L
    private const val UYANIK_KALMA_MS = 10_000L

    /** Bloke eder (saate sorar) → `ExpoPresentationDelegate`'in arka plan iş parçacığından çağrılır. */
    fun uygula(context: Context, kimlik: String, bildirim: Notification, yuk: JSONObject?): Notification {
        val kilit = (context.getSystemService(Context.POWER_SERVICE) as? PowerManager)
            ?.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "namazakisi:ayridusme")
        return try {
            kilit?.acquire(UYANIK_KALMA_MS)
            kararVer(context, kimlik, bildirim, yuk)
        } catch (e: Exception) {
            Log.w(TAG, "Saate gore karar verilemedi, telefon calar", e)
            bildirim
        } finally {
            if (kilit?.isHeld == true) kilit.release()
        }
    }

    private fun kararVer(context: Context, kimlik: String, bildirim: Notification, yuk: JSONObject?): Notification {
        val hal = SaatSorgusu.sor(context)
        val prefs = context.getSharedPreferences(DOSYA, Context.MODE_PRIVATE)
        val vakit = MuhafizPlanKimligi.vakitOneki(kimlik)
        if (SaatKomutKurallari.telefonSusarMi(hal, telefonSarjdaMi(context))) {
            if (prefs.getString(CALAN_VAKIT, null) == vakit) return sessizlestir(context, bildirim)
            prefs.edit().putString(CALAN_VAKIT, vakit).putLong(CALAN_MS, System.currentTimeMillis()).apply()
            return bildirim
        }
        prefs.edit().remove(CALAN_VAKIT).remove(CALAN_MS).apply()

        val gec = yuk?.optJSONObject("gec")
        if (gec != null && hal?.sarjda == false && OnceBilekAlicisi.kur(context, kimlik, gec.toString(), System.currentTimeMillis() + GECIKME_MS)) {
            return sessizlestir(context, bildirim)
        }
        if (SaatKomutKurallari.saatDolduSoylenirMi(hal, MuhafizPlanKimligi.kimliktenKalanDk(kimlik)) &&
            prefs.getString(DOLU_GUN, null) != MuhafizPlanKimligi.gun(kimlik)
        ) {
            prefs.edit().putString(DOLU_GUN, MuhafizPlanKimligi.gun(kimlik)).apply()
            return Notification.Builder.recoverBuilder(context, bildirim)
                .setSubText(context.dildeBaglam().getString(R.string.saatiniz_doldu))
                .build()
        }
        return bildirim
    }

    private fun telefonSarjdaMi(context: Context): Boolean =
        (context.registerReceiver(null, IntentFilter(Intent.ACTION_BATTERY_CHANGED))?.getIntExtra(BatteryManager.EXTRA_PLUGGED, 0) ?: 0) != 0

    /** Kanal sesini değiştirmeden tek bildirimi susturur (`NotificationCompat.setSilent`'in yaptığı). */
    private fun sessizlestir(context: Context, bildirim: Notification): Notification =
        Notification.Builder.recoverBuilder(context, bildirim).apply {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                if (bildirim.group == null) setGroup("sessiz")
                setGroupAlertBehavior(Notification.GROUP_ALERT_SUMMARY)
            } else {
                @Suppress("DEPRECATION")
                setSound(null).setVibrate(null).setDefaults(0)
            }
        }.build()
}

/** "Önce bilek": sessiz gösterilen bildirim üç dakika sonra hâlâ duruyorsa güncel metniyle çalar. */
class OnceBilekAlicisi : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        val kimlik = intent.data?.lastPathSegment ?: return
        try {
            val nm = context.getSystemService(NotificationManager::class.java) ?: return
            // Kıldım denmiş ya da elle kapatılmışsa bildirim yoktur, bir daha uyarılmaz.
            val duran = nm.activeNotifications.firstOrNull { it.tag == kimlik } ?: return
            val parcalar = MuhafizPlanKimligi.vakitOneki(kimlik)?.removePrefix("muhafiz_")?.split("_vakit_") ?: return
            // Saatteki "Kıldım" kuyrukta bekliyor ama JS henüz bildirimi kaldırmadıysa da çalma.
            if (MuhafizAlarmKurallari.kuyruktaKilindiMi(parcalar[0], parcalar[1], KildimKuyrugu.bekleyenKimlikler(context))) return
            val gec = JSONObject(intent.getStringExtra(GEC) ?: return)
            var b = Notification.Builder.recoverBuilder(context, duran.notification)
                .setContentTitle(gec.getString("baslik"))
                .setGroup(null)
                .setOnlyAlertOnce(false)
                .setWhen(System.currentTimeMillis())
                .apply { if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) setGroupAlertBehavior(Notification.GROUP_ALERT_ALL) }
                .build()
            KopruEtiketliBildirimServisi.rakamlariCevir(context, b)
            b = BildirimKarti.giydir(context, b, gec)
            nm.notify(duran.tag, duran.id, b)
        } catch (e: Exception) {
            Log.w("OnceBilek", "Geciken hatirlatma calinamadi", e)
        }
    }

    companion object {
        private const val GEC = "gec"

        /** @return kurulamadıysa `false` → çağıran susturmaz, telefon hemen çalar. */
        fun kur(context: Context, kimlik: String, gec: String, ms: Long): Boolean = try {
            val am = context.getSystemService(Context.ALARM_SERVICE) as AlarmManager
            val niyet = Intent(context, OnceBilekAlicisi::class.java)
                .setData(Uri.Builder().scheme("namazakisi-alarm").authority("oncebilek").appendPath(kimlik).build())
                .putExtra(GEC, gec)
            val pi = PendingIntent.getBroadcast(context, 0, niyet, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
            am.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, ms, pi)
            true
        } catch (e: Exception) {
            Log.w("OnceBilek", "Geciken hatirlatma kurulamadi", e)
            false
        }
    }
}
