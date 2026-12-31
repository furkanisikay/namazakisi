package expo.modules.countdownnotification

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.os.BatteryManager
import android.util.Log

/**
 * Sesli anons alarmini karsilar ve TTS ile konusur.
 *
 * `goAsync()` ile ~10 sn'lik pencere acilir; [AnonsKonusucu] konusma bitince
 * (veya hata/zaman asiminda) pencereyi kapatir. Foreground Service YOKTUR —
 * kisa anons bu pencereye sigar (bkz. [AnonsZamanlayici] mimari notu).
 */
class AnonsReceiver : BroadcastReceiver() {
    companion object {
        const val ACTION_ANONS = "expo.countdown.ACTION_ANONS"
        const val EXTRA_ID = "anons_id"
        const val EXTRA_METIN = "anons_metin"
        private const val ETIKET = "AnonsReceiver"
    }

    /** Ad/anahtar `expo-cami-geofence` CamiDepo ile AYNI olmalı (modüller birbirini import etmez). */
    private fun camidenSessizMi(context: Context): Boolean = try {
        context.getSharedPreferences("namazakisi_cami_durum", Context.MODE_PRIVATE)
            .getLong("sessiz_bitis_ms", 0L) > System.currentTimeMillis()
    } catch (_: Exception) {
        false
    }

    /**
     * Ofiste şarjda kalan telefon bir kez konuştu, kişi saatiyle uzakta: aynı vaktin sonraki
     * hatırlatmalarını okumaz. Ad/anahtar uygulamadaki `AyriDusme` ile AYNI olmalı.
     * shortcut: bir dakikadan yeni kayıt yok sayılır, çünkü aynı anın bildirimi onu yeni yazmıştır;
     * kişi döndüyse bu bilgi bir hatırlatma geç kalır, bildirimin sesi yine çalar.
     */
    private fun saatleUzaktaMi(context: Context, id: String): Boolean = try {
        val p = context.getSharedPreferences("namazakisi_saat_uzak", Context.MODE_PRIVATE)
        val vakit = p.getString("vakit_oneki", null)
        val sarjda = (context.applicationContext.registerReceiver(null, IntentFilter(Intent.ACTION_BATTERY_CHANGED))
            ?.getIntExtra(BatteryManager.EXTRA_PLUGGED, 0) ?: 0) != 0
        sarjda && vakit != null && id.startsWith(vakit + "_") && System.currentTimeMillis() - p.getLong("ms", 0L) > 60_000L
    } catch (_: Exception) {
        false
    }

    override fun onReceive(context: Context, intent: Intent) {
        if (intent.action != ACTION_ANONS) return

        val id = intent.getStringExtra(EXTRA_ID).orEmpty()
        val metin = intent.getStringExtra(EXTRA_METIN)?.trim().orEmpty()

        // Alarm tuketildi -> kayittan dus (iptal listesi sismesin).
        if (id.isNotEmpty()) {
            try { AnonsZamanlayici.kayittanCikar(context.applicationContext, id) } catch (_: Exception) { /* yok sayilir */ }
        }

        if (metin.isEmpty()) return

        // CAMİDEYKEN KONUŞMA (Camideyim, issue #297): `USAGE_ALARM` sessiz modu ve
        // Rahatsız Etmeyin'i deler → namazdaki kişinin yanında anons olurdu. Bayrağı
        // `expo-cami-geofence` (CamiDepo.SESSIZ_DOSYA) yazar; alarm KURULU kalır ama
        // konuşmaz — çıkışta yeniden planlamaya gerek kalmaz, bildirim yine gelir.
        if (camidenSessizMi(context) || saatleUzaktaMi(context, id)) return

        val sonuc = goAsync()
        var kapatildi = false
        try {
            AnonsKonusucu.konus(context.applicationContext, metin) {
                if (!kapatildi) {
                    kapatildi = true
                    try { sonuc.finish() } catch (_: Exception) { /* yok sayilir */ }
                }
            }
        } catch (e: Exception) {
            Log.e(ETIKET, "Anons calistirilamadi: ${e.message}")
            if (!kapatildi) {
                kapatildi = true
                try { sonuc.finish() } catch (_: Exception) { /* yok sayilir */ }
            }
        }
    }
}
