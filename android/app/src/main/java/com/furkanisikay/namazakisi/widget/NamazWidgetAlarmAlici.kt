package com.furkanisikay.namazakisi.widget

import android.app.AlarmManager
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import com.furkanisikay.namazakisi.otomasyon.OtomasyonOlaylari

/**
 * Widget'ı yeniden hesaplatan olaylar (issue #275):
 * - vakit sınırı alarmı ([WidgetGuncelleyici.SINIR_EYLEMI]) — dakikalık alarm YOK,
 * - Widget 1.0'ın eylemsiz dakika alarmı (güncellemeden sonra son kez gelebilir),
 * - açılış, uygulama güncellemesi,
 * - saat / saat dilimi / tarih değişimi: kalan süre `Chronometer` tabanı ve sınır
 *   alarmı duvar saatine göre kurulduğu için elle saat değişince yeniden kurulmalı.
 *
 * Bunların hepsinde iş: [WidgetGuncelleyici.tumunuGuncelle] (çiz + tek alarm + kutu). Vakit sınırı ve
 * telefonun sıradaki alarmının değişmesi ayrıca sabah alarmı uyarısını tazeler ([SabahAlarmiUyarisi]).
 */
class NamazWidgetAlarmAlici : BroadcastReceiver() {

    override fun onReceive(context: Context, intent: Intent) {
        if (intent.action == null || intent.action in EYLEMLER) {
            WidgetGuncelleyici.tumunuGuncelle(context)
        }
        when (intent.action) {
            WidgetGuncelleyici.SINIR_EYLEMI -> SabahAlarmiUyarisi.tazele(context, alarmDegisti = false)
            AlarmManager.ACTION_NEXT_ALARM_CLOCK_CHANGED -> SabahAlarmiUyarisi.tazele(context, alarmDegisti = true)
        }
        // Otomasyon "vakit girdi" olayı (issue #278): yalnız sınır alarmında; koşul paketi
        // yoksa hiçbir şey yapmaz, aynı vakit için ikinci kez olay üretmez.
        if (intent.action == WidgetGuncelleyici.SINIR_EYLEMI) OtomasyonOlaylari.vakitSiniri(context)
        // Günün ayeti (#380/#381) aynı sistem olaylarında yeniden hesaplanır: manifest filtresi
        // ikinci kez yazılmaz, paket içi açık yayınla kendi alıcısına iletilir (duvar kâğıdı
        // işi orada `goAsync` ile). Kilitli açılışta depo okunamaz → BOOT_COMPLETED beklenir.
        if (intent.action in AYETE_ILETILEN) GununAyetiGuncelleyici.yenidenHesaplat(context)
    }

    companion object {
        private val AYETE_ILETILEN = setOf(
            Intent.ACTION_BOOT_COMPLETED,
            Intent.ACTION_MY_PACKAGE_REPLACED,
            Intent.ACTION_TIME_CHANGED,
            Intent.ACTION_TIMEZONE_CHANGED,
            Intent.ACTION_DATE_CHANGED,
        )

        private val EYLEMLER = setOf(
            WidgetGuncelleyici.SINIR_EYLEMI,
            Intent.ACTION_BOOT_COMPLETED,
            "android.intent.action.LOCKED_BOOT_COMPLETED",
            Intent.ACTION_MY_PACKAGE_REPLACED,
            Intent.ACTION_TIME_CHANGED,
            Intent.ACTION_TIMEZONE_CHANGED,
            Intent.ACTION_DATE_CHANGED,
        )
    }
}
