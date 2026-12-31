package com.furkanisikay.namazakisi.saat.hatirlatma

import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.os.BatteryManager

/**
 * Saat şarjda mı? (saat W3, fikir 3) — yapışkan `ACTION_BATTERY_CHANGED` yayınından
 * okunur: izin istemez, alıcı kaydı bırakmaz (`registerReceiver(null, …)`).
 *
 * Takma/çıkarma ANINDA haber alınmaz (`ACTION_POWER_CONNECTED` manifest alıcısına
 * Android 8+'da gelmez); karar zincirin her tetiğinde ve her tazelemede yeniden okunur.
 * Okunamazsa "şarjda değil" (güvenli taraf: saat çalmaya devam eder).
 */
object SarjDurumu {
    fun sarjdaMi(context: Context): Boolean = (oku(context)?.getIntExtra(BatteryManager.EXTRA_PLUGGED, 0) ?: 0) != 0

    /** Pil yüzdesi; okunamazsa null. */
    fun pil(context: Context): Int? = oku(context)?.let {
        val olcek = it.getIntExtra(BatteryManager.EXTRA_SCALE, 0)
        val seviye = it.getIntExtra(BatteryManager.EXTRA_LEVEL, -1)
        if (olcek > 0 && seviye >= 0) seviye * 100 / olcek else null
    }

    private fun oku(context: Context): Intent? = try {
        context.registerReceiver(null, IntentFilter(Intent.ACTION_BATTERY_CHANGED))
    } catch (_: Exception) {
        null
    }
}
