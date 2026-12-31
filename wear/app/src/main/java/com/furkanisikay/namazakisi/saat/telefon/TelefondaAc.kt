package com.furkanisikay.namazakisi.saat.telefon

import android.app.Activity
import android.content.Intent
import android.net.Uri
import android.util.Log
import androidx.wear.remote.interactions.RemoteActivityHelper
import androidx.wear.widget.ConfirmationOverlay
import com.furkanisikay.namazakisi.saat.R
import java.util.concurrent.Executors

/**
 * "Telefonda açın" (saat W3, fikir 4): saate sığmayan ekranı telefondaki uygulamada
 * açar. `RemoteActivityHelper` yalnız `ACTION_VIEW` + `CATEGORY_BROWSABLE` + veri URI'si
 * kabul eder → telefondaki `namazakisi://` derin bağlantıları (MainActivity'nin BROWSABLE
 * filtresi; JS `derinBaglantilar.ts`). Yalnız GEZİNME bağlantısı açılır — `kildim`
 * bağlantısı (eylem) buradan ASLA gönderilmez.
 *
 * Sonuç sistem onay animasyonuyla gösterilir (başarı: "telefonda aç" animasyonu).
 */
object TelefondaAc {
    const val ANA = "namazakisi://ana"
    const val KAZA = "namazakisi://kaza"
    const val KIBLE = "namazakisi://kible"
    const val CAMIDEYIM = "namazakisi://camideyim"
    const val AYARLAR = "namazakisi://ayarlar"

    private val IZINLI = setOf(ANA, KAZA, KIBLE, CAMIDEYIM, AYARLAR)
    private val yurutucu = Executors.newSingleThreadExecutor()

    fun ac(activity: Activity, baglanti: String) {
        require(baglanti in IZINLI) { "Yalniz gezinme baglantisi" }
        val niyet = Intent(Intent.ACTION_VIEW, Uri.parse(baglanti)).addCategory(Intent.CATEGORY_BROWSABLE)
        val gelecek = try {
            RemoteActivityHelper(activity, yurutucu).startRemoteActivity(niyet)
        } catch (e: Exception) {
            Log.w("TelefondaAc", "Uzak etkinlik baslatilamadi", e)
            goster(activity, false)
            return
        }
        gelecek.addListener({
            val tamam = try {
                gelecek.get()
                true
            } catch (e: Exception) {
                Log.w("TelefondaAc", "Telefona ulasilamadi", e)
                false
            }
            activity.runOnUiThread { goster(activity, tamam) }
        }, yurutucu)
    }

    private fun goster(activity: Activity, tamam: Boolean) {
        val mesaj = activity.getString(if (tamam) R.string.telefonda_acildi else R.string.telefona_ulasilamadi)
        onay(activity, tamam, mesaj, telefonda = tamam)
    }

    /** Sistem onay animasyonu (saat komutlarının sonucu da bununla gösterilir). */
    fun onay(activity: Activity, tamam: Boolean, mesaj: CharSequence, telefonda: Boolean = false) {
        if (activity.isFinishing || activity.isDestroyed) return
        ConfirmationOverlay()
            .setType(
                when {
                    !tamam -> ConfirmationOverlay.FAILURE_ANIMATION
                    telefonda -> ConfirmationOverlay.OPEN_ON_PHONE_ANIMATION
                    else -> ConfirmationOverlay.SUCCESS_ANIMATION
                },
            )
            // CharSequence aşırı yüklemesi (String olanı kullanımdan kalktı).
            .setMessage(mesaj)
            .showOn(activity)
    }
}
