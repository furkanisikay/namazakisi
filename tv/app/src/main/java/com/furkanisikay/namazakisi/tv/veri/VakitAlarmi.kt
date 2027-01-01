package com.furkanisikay.namazakisi.tv.veri

import android.app.AlarmManager
import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.os.PowerManager
import android.provider.Settings
import com.furkanisikay.namazakisi.tv.cekirdek.Il
import com.furkanisikay.namazakisi.tv.cekirdek.PanoHesabi
import com.furkanisikay.namazakisi.tv.cekirdek.Vakit
import com.furkanisikay.namazakisi.tv.cekirdek.VakitHesabi
import com.furkanisikay.namazakisi.tv.ui.PanoActivity
import com.furkanisikay.namazakisi.tv.ui.ozelGunler
import java.time.LocalDate
import java.time.ZoneId

/**
 * "Vakit girince açılsın": başka uygulama açıkken vakit girince panoyu öne getirir. Yalnız
 * "diğer uygulamaların üzerinde göster" izni verildiyse kurulur ve yalnız ekran AÇIKSA açar,
 * ses çıkarmaz. Her vakitte bir sonrakini kurar. Kapalı televizyonu yalnız kişinin ayrıca açtığı
 * "Sahurda" ayarı uyandırmayı dener; televizyon izin vermeyebilir, bu yüzden [dene] var.
 */
class VakitAlarmi : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        val ayar = PanoAyarlari(context)
        val ekranAcik = context.getSystemService(PowerManager::class.java).isInteractive
        if (izinVar(context) && !PanoActivity.gorunur) when (intent.action) {
            EYLEM -> if (ayar.vakitSahnesi && ekranAcik) ac(context, PanoActivity.KENDILIGINDEN)
            SAHUR -> if (ayar.sahur) ac(context, PanoActivity.UYANDIR)
            DENEME -> ac(context, PanoActivity.UYANDIR)
            Intent.ACTION_BOOT_COMPLETED -> if (ayar.acilis) ac(context, PanoActivity.ACILIS)
        }
        kur(context)
    }

    private fun ac(context: Context, neden: String) =
        context.startActivity(Intent(context, PanoActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK).putExtra(neden, true))

    companion object {
        private const val EYLEM = "com.furkanisikay.namazakisi.tv.VAKIT_GIRDI"
        private const val SAHUR = "com.furkanisikay.namazakisi.tv.SAHUR"
        private const val DENEME = "com.furkanisikay.namazakisi.tv.SAHUR_DENEME"

        fun izinVar(context: Context) = Settings.canDrawOverlays(context)

        /** Sıradaki vakte ve sahura kurar; ayar kapalıysa, izin ya da konum yoksa kurulu olanı kaldırır. */
        fun kur(context: Context) {
            val ayar = PanoAyarlari(context)
            val bolge = ZoneId.systemDefault()
            val il = KonumDeposu(context).seciliIl()?.takeIf { izinVar(context) && VakitHesabi.olusuyor(it, LocalDate.now(bolge)) }
            zamanla(context, EYLEM, il?.takeIf { ayar.vakitSahnesi }?.let { vakitAni(it, bolge) })
            zamanla(context, SAHUR, il?.takeIf { ayar.sahur && it.turkiyede() }?.let {
                val ozel = ozelGunler(context)
                sahurAni(it, bolge) { gun -> ozel.ramazanMi(gun) || ayar.orucluMu(gun) }
            })
        }

        /** Televizyon kapalıyken açılabiliyor mu: bir dakika sonra açmayı dener. */
        fun dene(context: Context) = zamanla(context, DENEME, System.currentTimeMillis() + 60_000)

        /** Sıradaki oruç gecesinin (Ramazan ya da "Evet" denen gün) imsakından 45 dk öncesi. */
        private fun sahurAni(il: Il, bolge: ZoneId, orucluMu: (LocalDate) -> Boolean): Long? {
            val simdi = System.currentTimeMillis()
            return generateSequence(LocalDate.now(bolge)) { it.plusDays(1) }.take(400).filter(orucluMu)
                .map { VakitHesabi.hesapla(il.lat, il.lng, it, il.hesap).imsak - PanoAyarlari.SAHUR_ONCESI_MS }
                .firstOrNull { it > simdi }
        }

        private fun vakitAni(il: Il, bolge: ZoneId): Long {
            fun durum(ms: Long) = PanoHesabi.hesapla(ms, bolge) { VakitHesabi.hesapla(il.lat, il.lng, it, il.hesap) }
            var sonraki = durum(System.currentTimeMillis())
            // Güneşin doğuşu namaz vakti değildir, atlanır.
            if (sonraki.siradaki == Vakit.GUNES) sonraki = durum(sonraki.siradakiMs)
            return sonraki.siradakiMs + 500
        }

        /** [an] null ise kurulu olan kalkar. */
        private fun zamanla(context: Context, eylem: String, an: Long?) {
            val alarm = context.getSystemService(AlarmManager::class.java)
            val niyet = PendingIntent.getBroadcast(
                context, 0, Intent(context, VakitAlarmi::class.java).setAction(eylem),
                PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
            )
            if (an == null) return alarm.cancel(niyet)
            try {
                alarm.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, an, niyet)
            } catch (_: SecurityException) {
                // Tam zamanlı alarm hakkı yoksa birkaç dakika sapabilir.
                alarm.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, an, niyet)
            }
        }
    }
}
