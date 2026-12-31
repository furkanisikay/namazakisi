package com.furkanisikay.namazakisi.tv.veri

import android.annotation.SuppressLint
import android.content.Context
import android.location.Location
import android.location.LocationListener
import android.location.LocationManager
import android.os.Bundle
import android.os.Looper
import kotlinx.coroutines.suspendCancellableCoroutine
import kotlinx.coroutines.withTimeoutOrNull
import kotlin.coroutines.resume

/**
 * Televizyonun yaklaşık konumu: önce bilinen son yer (`static` = kurulumda girilen posta kodu;
 * developer.android.com/training/tv/get-started/hardware), yoksa ağdan tek okuma. Bulunamazsa null.
 * Çağıran [android.Manifest.permission.ACCESS_COARSE_LOCATION] iznini almış olmalı.
 */
@SuppressLint("MissingPermission")
suspend fun televizyonunKonumu(baglam: Context): Location? {
    val y = baglam.getSystemService(LocationManager::class.java) ?: return null
    val son = (y.allProviders + "static").distinct().mapNotNull { dene { y.getLastKnownLocation(it) } }.maxByOrNull { it.time }
    if (son != null) return son
    if (dene { y.isProviderEnabled(LocationManager.NETWORK_PROVIDER) } != true) return null
    return withTimeoutOrNull(AZAMI_MS) {
        suspendCancellableCoroutine { d ->
            val dinleyici = object : LocationListener {
                override fun onLocationChanged(l: Location) {
                    if (d.isActive) d.resume(l)
                }

                override fun onProviderDisabled(saglayici: String) {
                    if (d.isActive) d.resume(null)
                }

                override fun onProviderEnabled(saglayici: String) = Unit

                @Deprecated("Android 9 ve öncesi çağırır")
                override fun onStatusChanged(saglayici: String?, durum: Int, ek: Bundle?) = Unit
            }
            d.invokeOnCancellation { y.removeUpdates(dinleyici) }
            @Suppress("DEPRECATION")
            if (dene { y.requestSingleUpdate(LocationManager.NETWORK_PROVIDER, dinleyici, Looper.getMainLooper()) } == null) d.resume(null)
        }
    }
}

private const val AZAMI_MS = 15_000L

/** Üretici yazılımı olmayan sağlayıcıda ya da kapalı konumda istisna atabilir. */
private inline fun <T> dene(is_: () -> T): T? = try {
    is_()
} catch (_: SecurityException) {
    null
} catch (_: IllegalArgumentException) {
    null
}
