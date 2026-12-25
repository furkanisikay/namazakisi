package com.furkanisikay.namazakisi.widget

import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.os.Bundle

/** Seri widget'ı. Çizim ve zamanlama [SeriGuncelleyici]'de. Sınıf adı yayımdan sonra DEĞİŞTİRİLMEZ. */
class SeriWidget : AppWidgetProvider() {
    override fun onUpdate(context: Context, appWidgetManager: AppWidgetManager, appWidgetIds: IntArray) {
        SeriGuncelleyici.guncelle(context)
    }

    override fun onAppWidgetOptionsChanged(
        context: Context,
        appWidgetManager: AppWidgetManager,
        appWidgetId: Int,
        newOptions: Bundle,
    ) {
        SeriGuncelleyici.guncelle(context)
    }
}

/** Çizelgenin sıradaki girişi, bekleyen simge değişimi ve `NamazWidgetAlarmAlici`'nin ilettiği sistem olayları. */
class SeriAlarmAlici : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        if (intent.action == SeriGuncelleyici.EYLEM) SeriGuncelleyici.guncelle(context)
    }
}
