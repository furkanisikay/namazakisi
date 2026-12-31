package com.furkanisikay.namazakisi.saat.hatirlatma

import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat
import com.furkanisikay.namazakisi.saat.R
import com.furkanisikay.namazakisi.saat.cekirdek.CanliIkon
import com.furkanisikay.namazakisi.saat.cekirdek.PlanKaydi
import com.furkanisikay.namazakisi.saat.cekirdek.SaatPaleti
import com.furkanisikay.namazakisi.saat.cekirdek.VakitHesabi
import com.furkanisikay.namazakisi.saat.komplikasyon.KomplikasyonOrtak
import com.furkanisikay.namazakisi.saat.ui.AnaAktivite
import com.furkanisikay.namazakisi.saat.ui.yerelRakamla

/**
 * Saatin KENDİ muhafız bildirimleri (issue #280).
 *
 * Kanal = TON × TİTREŞİM; desenler telefondaki `MuhafizKanallari.kt` ile BİREBİR
 * (`DESEN_NORMAL`/`DESEN_ACIL`, kullanıcı belirgin titreşim açtıysa `DESEN_BELIRGIN_*`).
 * Kanal oluşturulduktan sonra deseni değiştirilemez → kanal YOKSA oluşturulur,
 * mevcut kanala yazılmaz (telefondaki ses/titreşim kanalı dersinin aynısı).
 *
 * Etiket VAKİT KÖKÜDÜR (`muhafiz_<tarih>_vakit_<vakit>`): aynı vaktin yeni uyarısı
 * öncekinin YERİNE geçer (bilekte yığılma olmaz) ve "Kıldım" tek iptalle temizler.
 */
object MuhafizBildirimci {
    private const val BILDIRIM_NO = 4801

    private val DESEN_NORMAL = longArrayOf(0, 500, 200, 500)
    private val DESEN_ACIL = longArrayOf(0, 1000, 500, 1000, 500, 1000)
    private val DESEN_BELIRGIN_NORMAL = longArrayOf(0, 400, 150, 400, 150, 400, 150, 700)
    private val DESEN_BELIRGIN_ACIL = longArrayOf(0, 600, 200, 600, 200, 600, 200, 1200)

    /** Kanal KİMLİĞİ sabittir (çevrilmez); kullanıcıya görünen ad [ad] kaynak dizgesidir. */
    private data class Kanal(val id: String, val ad: Int, val onem: Int, val desen: LongArray)

    private fun kanal(acil: Boolean, titresim: Boolean): Kanal = when {
        acil && titresim -> Kanal("muhafiz_acil_titresimli", R.string.muhafiz_kanal_acil_titresimli, NotificationManager.IMPORTANCE_MAX, DESEN_BELIRGIN_ACIL)
        acil -> Kanal("muhafiz_acil", R.string.muhafiz_kanal_acil, NotificationManager.IMPORTANCE_MAX, DESEN_ACIL)
        titresim -> Kanal("muhafiz_titresimli", R.string.muhafiz_kanal_titresimli, NotificationManager.IMPORTANCE_HIGH, DESEN_BELIRGIN_NORMAL)
        else -> Kanal("muhafiz", R.string.muhafiz_kanal, NotificationManager.IMPORTANCE_HIGH, DESEN_NORMAL)
    }

    fun vakitEtiketi(tarih: String, vakit: String) = "muhafiz_${tarih}_vakit_$vakit"

    /** Bildirimler gösterilebilir mi? (Wear OS 4+'ta POST_NOTIFICATIONS kurulumda kapalı gelir.) */
    fun bildirimIzniVar(context: Context): Boolean =
        NotificationManagerCompat.from(context).areNotificationsEnabled()

    /**
     * Kanal yoksa kurar; varsa yalnız ADI/AÇIKLAMASI cihaz diliyle değiştiyse yeniden bildirir
     * (sistem var olan kanalda yalnız ad/açıklamayı günceller, titreşim ve önem kullanıcınındır).
     */
    private fun kanaliGarantile(context: Context, k: Kanal) {
        val nm = context.getSystemService(NotificationManager::class.java) ?: return
        val ad = context.getString(k.ad)
        val aciklama = context.getString(R.string.muhafiz_kanal_aciklama)
        val mevcut = nm.getNotificationChannel(k.id)
        if (mevcut != null && mevcut.name?.toString() == ad && mevcut.description == aciklama) return
        nm.createNotificationChannel(
            NotificationChannel(k.id, ad, k.onem).apply {
                description = aciklama
                enableVibration(true)
                vibrationPattern = k.desen
            }
        )
    }

    /** Vakte bağlı kısa bilgi ("Akşam 17:51" + tek cümle); düğmesi yok, dokununca uygulama açılır. */
    fun bilgiGoster(context: Context, vakit: String, ms: Long, metin: String) {
        if (!bildirimIzniVar(context)) return
        val k = kanal(acil = false, titresim = false)
        kanaliGarantile(context, k)
        val ac = PendingIntent.getActivity(
            context,
            0,
            Intent(context, AnaAktivite::class.java),
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
        )
        val baslik = "${VakitHesabi.ad(vakit, context.getString(R.string.dil_kodu))} ${VakitHesabi.saat(ms)}"
        val bildirim = NotificationCompat.Builder(context, k.id)
            .setSmallIcon(KomplikasyonOrtak.canliIkonu(CanliIkon.muhafiz(vakit, false)))
            .setColor(SaatPaleti.int(SaatPaleti.vakitRengi(vakit)))
            .setContentTitle(context.yerelRakamla(baslik))
            .setContentText(metin)
            .setStyle(NotificationCompat.BigTextStyle().bigText(metin))
            .setAutoCancel(true)
            .setLocalOnly(true)
            .setContentIntent(ac)
            .build()
        try {
            NotificationManagerCompat.from(context).notify("bilgi", BILDIRIM_NO, bildirim)
        } catch (_: SecurityException) {
            // İzin geri alındı.
        }
    }

    fun goster(context: Context, kayit: PlanKaydi) {
        if (!bildirimIzniVar(context)) return
        val k = kanal(kayit.acil, kayit.titresim)
        kanaliGarantile(context, k)

        val ac = PendingIntent.getActivity(
            context,
            0,
            Intent(context, AnaAktivite::class.java),
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
        )
        val etiket = vakitEtiketi(kayit.tarih, kayit.vakit)
        val kildim = PendingIntent.getBroadcast(
            context,
            etiket.hashCode(),
            Intent(context, KildimAlicisi::class.java)
                .putExtra(KildimAlicisi.TARIH, kayit.tarih)
                .putExtra(KildimAlicisi.VAKIT, kayit.vakit),
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
        )
        val bildirim = NotificationCompat.Builder(context, k.id)
            // Vaktin simgesi; acil uyarıda kum saatli ("vakit çıkıyor") — `CanliIkon`.
            .setSmallIcon(KomplikasyonOrtak.canliIkonu(CanliIkon.muhafiz(kayit.vakit, kayit.acil)))
            .setColor(SaatPaleti.int(if (kayit.acil) SaatPaleti.ACIL else SaatPaleti.vakitRengi(kayit.vakit)))
            // Telefonun hazır metni Batı rakamıyla gelir; görünen rakam saatin yerel ayarıyla.
            .setContentTitle(context.yerelRakamla(kayit.baslik))
            .setContentText(context.yerelRakamla(kayit.govde))
            .setStyle(NotificationCompat.BigTextStyle().bigText(context.yerelRakamla(kayit.govde)))
            .setCategory(if (kayit.acil) NotificationCompat.CATEGORY_ALARM else NotificationCompat.CATEGORY_REMINDER)
            .setPriority(if (kayit.acil) NotificationCompat.PRIORITY_MAX else NotificationCompat.PRIORITY_HIGH)
            .setAutoCancel(true)
            .setLocalOnly(true)
            .setContentIntent(ac)
            // İbadet çağrısı kaydı ("sen") değil, buton etiketi — telefondaki bildirimle aynı.
            .addAction(0, context.getString(R.string.kildim), kildim)
            .build()
        try {
            NotificationManagerCompat.from(context).notify(etiket, BILDIRIM_NO, bildirim)
        } catch (_: SecurityException) {
            // İzin tam bu arada geri alındıysa sessizce geç; zincir yine sürer.
        }
    }

    fun vakitBildiriminiKaldir(context: Context, tarih: String, vakit: String) {
        NotificationManagerCompat.from(context).cancel(vakitEtiketi(tarih, vakit), BILDIRIM_NO)
    }

    /** Ekrandaki bildirimlerden, artık kılınmış sayılan vakitlerinkini kaldır. */
    fun kilinmislariKaldir(context: Context, kilinmisMi: (tarih: String, vakit: String) -> Boolean) {
        val nm = context.getSystemService(NotificationManager::class.java) ?: return
        for (sbn in nm.activeNotifications) {
            val etiket = sbn.tag ?: continue
            if (sbn.id != BILDIRIM_NO || !etiket.startsWith("muhafiz_")) continue
            val tarih = etiket.removePrefix("muhafiz_").substringBefore("_vakit_")
            val vakit = etiket.substringAfter("_vakit_")
            if (kilinmisMi(tarih, vakit)) nm.cancel(etiket, BILDIRIM_NO)
        }
    }
}
