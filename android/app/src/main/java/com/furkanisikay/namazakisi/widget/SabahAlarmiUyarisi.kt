package com.furkanisikay.namazakisi.widget

import android.app.AlarmManager
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.os.Build
import android.provider.AlarmClock
import android.util.Log
import androidx.core.app.NotificationCompat
import com.furkanisikay.namazakisi.R
import com.furkanisikay.namazakisi.arayuzDili
import com.furkanisikay.namazakisi.cekirdek.SabahAlarmiKarari
import com.furkanisikay.namazakisi.cekirdek.SabahAlarmiUyari
import com.furkanisikay.namazakisi.cekirdek.SabahAlarmiYuku
import com.furkanisikay.namazakisi.cekirdek.VakitCizelgesi
import com.furkanisikay.namazakisi.cekirdek.VakitKodlari
import com.furkanisikay.namazakisi.cekirdek.saatMetni
import com.furkanisikay.namazakisi.rakamSifiri
import com.furkanisikay.namazakisi.rakamla
import expo.modules.countdownnotification.BildirimKarti
import expo.modules.countdownnotification.cekirdek.KartVerisi
import java.util.Calendar

/**
 * Telefonun sıradaki alarmı güneşten sonraya kalıyorsa yatsıda (kullanıcı alarmı akşam değiştirirse
 * hemen) tek bildirim; düğmesi telefonun kendi saatine alarm kurar. Uygun alarm kurulunca kalkar.
 *
 * Aynı saat için her gece yinelenmez: o gün sabahı uyarıya uymadan kılan zaten kalkabiliyordur.
 * Uyarıyla alarm kuran kişiye ertesi akşam yeniden söylenir (kurulan alarm tek seferliktir).
 */
object SabahAlarmiUyarisi {
    private const val TAG = "SabahAlarmi"
    private const val KANAL_ID = "sabah_alarmi"
    private const val NUMARA = 7_298
    private const val KEY_SON = "sabah_alarmi_son"

    fun tazele(context: Context, alarmDegisti: Boolean) {
        try {
            val nm = context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
            val yuk = WidgetVeriDeposu.sabahAlarmi(context)
            val simdi = System.currentTimeMillis()
            val vakitler = WidgetVeriDeposu.vakitler(context)
            val alarm = kullaniciAlarmi(context)
            val prefs = context.getSharedPreferences(WidgetVeriDeposu.PREFS_NAME, Context.MODE_PRIVATE)
            val (sonTarih, sonSaat) = (prefs.getString(KEY_SON, null) ?: "|").split("|")
            if (SabahAlarmiKarari.duzeltildi(vakitler, simdi, alarm, sonTarih)) prefs.edit().remove(KEY_SON).apply()
            val u = yuk?.let { SabahAlarmiKarari.karar(vakitler, simdi, alarm, it.gunler) }
            if (yuk == null || u == null) return nm.cancel(NUMARA)
            if (u.aksam && !alarmDegisti) return
            val saat = saatMetni(u.alarmMs)
            val bugun = VakitCizelgesi.durumHesapla(vakitler, simdi).aktif?.tarih
            val sabahKilindi = VakitKodlari.SABAH in WidgetVeriDeposu.kilinanlar(context)[bugun].orEmpty()
            if (sonSaat == saat && (sonTarih == u.tarih || sabahKilindi)) return
            if (!nm.areNotificationsEnabled()) return
            goster(context, nm, yuk, u)
            prefs.edit().putString(KEY_SON, "${u.tarih}|$saat").apply()
        } catch (e: Exception) {
            Log.w(TAG, "Sabah alarmi uyarisi tazelenemedi", e)
        }
    }

    /** Sıradaki alarm bizimse (kuşluk, öğle) kullanıcının kendi alarmını gizliyordur → bilinmiyor say. */
    private fun kullaniciAlarmi(context: Context): Long? =
        (context.getSystemService(Context.ALARM_SERVICE) as AlarmManager).nextAlarmClock
            ?.takeIf { it.showIntent?.creatorPackage != context.packageName }
            ?.triggerTime

    private fun goster(context: Context, nm: NotificationManager, yuk: SabahAlarmiYuku, u: SabahAlarmiUyari) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            nm.createNotificationChannel(NotificationChannel(KANAL_ID, yuk.baslik, NotificationManager.IMPORTANCE_DEFAULT))
        }
        val sifir = context.rakamSifiri()
        val gunes = VakitKodlari.gorunenAd(VakitKodlari.GUNES, context.arayuzDili())
        val cumle = "${saatMetni(u.alarmMs)} · $gunes ${saatMetni(u.gunesMs)}".rakamla(sifir)
        val c = Calendar.getInstance().apply { timeInMillis = u.onerilenMs }
        val kur = Intent(AlarmClock.ACTION_SET_ALARM)
            .putExtra(AlarmClock.EXTRA_HOUR, c.get(Calendar.HOUR_OF_DAY))
            .putExtra(AlarmClock.EXTRA_MINUTES, c.get(Calendar.MINUTE))
            .putExtra(AlarmClock.EXTRA_SKIP_UI, true)
        val bildirim = NotificationCompat.Builder(context, KANAL_ID)
            .setSmallIcon(R.drawable.ic_qs_kildim)
            .setContentTitle(yuk.uyari)
            .setContentText(cumle)
            .setContentIntent(etkinlik(context, Intent(AlarmClock.ACTION_SHOW_ALARMS)))
            .addAction(0, "${saatMetni(u.onerilenMs)} · ${yuk.kur}".rakamla(sifir), etkinlik(context, kur))
            .setAutoCancel(true)
            .setOnlyAlertOnce(true)
            .setShowWhen(false)
            .setTimeoutAfter(u.gunesMs - System.currentTimeMillis())
            .setCategory(NotificationCompat.CATEGORY_REMINDER)
            .build()
        nm.notify(NUMARA, BildirimKarti.giydir(context, bildirim, KartVerisi(yuk.baslik, yuk.uyari, cumle, gok = "yatsi")))
    }

    private fun etkinlik(context: Context, niyet: Intent): PendingIntent = PendingIntent.getActivity(
        context, 0, niyet.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK), PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
    )
}
