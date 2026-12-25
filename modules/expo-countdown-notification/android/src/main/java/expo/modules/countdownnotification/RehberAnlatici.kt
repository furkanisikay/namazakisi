package expo.modules.countdownnotification

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.media.AudioAttributes
import android.media.AudioDeviceInfo
import android.media.AudioFocusRequest
import android.media.AudioManager
import android.os.Build
import android.os.Handler
import android.os.Looper
import android.speech.tts.TextToSpeech
import android.speech.tts.UtteranceProgressListener
import android.util.Log
import androidx.core.content.ContextCompat
import java.util.Locale

/**
 * Namaz rehberinin sesli anlatimi: ekran acikken, kullanici istedigi icin konusur.
 *
 * [AnonsKonusucu]'dan ayri olmasinin nedeni: o ALARM sesinden konusur (sessiz modu asar), 14 sn'de
 * kesilir ve durdurulamaz. Rehber medya sesinden konusur, sayfa degisince susar ve sozun bittigini
 * bildirir (sonraki durusa o zaman gecilir). Motor soguk baslangici saniyeler surdugu icin duruslar
 * arasinda acik tutulur, [sus] kapatir.
 *
 * Butun durum ANA thread'de tutulur; TTS geri cagrilari baska thread'den gelir.
 */
internal object RehberAnlatici {
    const val BITTI = "bitti"
    const val SUSTU = "sustu"
    /** Kulaklik cikti: soz hoparlorden surmez, rehber de durur. */
    const val DURDU = "durdu"
    const val SES_YOK = "ses-yok"
    const val HATA = "hata"

    private class Soz(val no: String, val metin: String, val yavas: Boolean, val bitince: (String) -> Unit)

    private val isleyici = Handler(Looper.getMainLooper())
    private val ozellikler: AudioAttributes = AudioAttributes.Builder()
        .setUsage(AudioAttributes.USAGE_MEDIA)
        .setContentType(AudioAttributes.CONTENT_TYPE_SPEECH)
        .build()
    private var motor: TextToSpeech? = null
    private var hazir = false
    private var soz: Soz? = null
    private var sayac = 0
    private var odakBirak: (() -> Unit)? = null
    private var kulaklikBirak: (() -> Unit)? = null

    /** [metin]'i arayuz dilinde okur; [bitince] bir kez, sonucla cagrilir. Suren soz kesilir ([SUSTU]). */
    fun anlat(context: Context, metin: String, yavas: Boolean, bitince: (String) -> Unit) {
        isleyici.post {
            bitir(soz?.no, SUSTU)
            soz = Soz("rehber_${++sayac}", metin, yavas, bitince)
            if (hazir) konus() else if (motor == null) kur(context.applicationContext)
            // Motor kurulurken gelen yeni soz oncekinin yerini alir; kurulunca o okunur.
        }
    }

    fun sus() {
        isleyici.post { kapat(SUSTU) }
    }

    /** Ses su an kisisel bir cihaza mi gider: kablolu, USB ya da Bluetooth kulaklik, isitme cihazi. */
    fun kulaklikVar(context: Context): Boolean {
        val ses = context.getSystemService(Context.AUDIO_SERVICE) as? AudioManager ?: return false
        return ses.getDevices(AudioManager.GET_DEVICES_OUTPUTS).any { it.type in KULAKLIKLAR }
    }

    // Sabitlerin degeri derlemede yerlesir; eski surum o turleri hic bildirmez.
    @Suppress("InlinedApi")
    private val KULAKLIKLAR = setOf(
        AudioDeviceInfo.TYPE_WIRED_HEADSET,
        AudioDeviceInfo.TYPE_WIRED_HEADPHONES,
        AudioDeviceInfo.TYPE_USB_HEADSET,
        AudioDeviceInfo.TYPE_BLUETOOTH_A2DP,
        AudioDeviceInfo.TYPE_BLE_HEADSET,
        AudioDeviceInfo.TYPE_HEARING_AID,
    )

    private fun kulakligiIzle(uygulama: Context) {
        val alici = object : BroadcastReceiver() {
            override fun onReceive(context: Context?, intent: Intent?) = kapat(DURDU)
        }
        ContextCompat.registerReceiver(
            uygulama, alici, IntentFilter(AudioManager.ACTION_AUDIO_BECOMING_NOISY), ContextCompat.RECEIVER_NOT_EXPORTED
        )
        kulaklikBirak = { uygulama.unregisterReceiver(alici) }
    }

    private fun kur(uygulama: Context) {
        var yeni: TextToSpeech? = null
        yeni = TextToSpeech(uygulama) { durum ->
            isleyici.post {
                if (yeni == null || motor !== yeni) return@post // bu arada susturuldu
                val dil = if (durum == TextToSpeech.SUCCESS) yeni?.setLanguage(Locale.forLanguageTag(AnonsKonusucu.dilOku(uygulama))) else null
                when {
                    dil == null -> kapat(HATA)
                    dil == TextToSpeech.LANG_MISSING_DATA || dil == TextToSpeech.LANG_NOT_SUPPORTED -> kapat(SES_YOK)
                    else -> {
                        yeni?.setAudioAttributes(ozellikler)
                        yeni?.setOnUtteranceProgressListener(dinleyici)
                        odakAl(uygulama)
                        kulakligiIzle(uygulama)
                        hazir = true
                        konus()
                    }
                }
            }
        }
        motor = yeni
    }

    private fun konus() {
        val simdiki = soz ?: return
        motor?.setSpeechRate(if (simdiki.yavas) 0.8f else 1f)
        if (motor?.speak(simdiki.metin, TextToSpeech.QUEUE_FLUSH, null, simdiki.no) != TextToSpeech.SUCCESS) kapat(HATA)
    }

    private val dinleyici = object : UtteranceProgressListener() {
        override fun onStart(utteranceId: String?) { /* islem yok */ }
        override fun onDone(utteranceId: String?) { isleyici.post { bitir(utteranceId, BITTI) } }
        @Deprecated("Ust siniftaki eski imza; yeni imza asagida")
        override fun onError(utteranceId: String?) { isleyici.post { bitir(utteranceId, HATA) } }
        override fun onError(utteranceId: String?, errorCode: Int) { isleyici.post { bitir(utteranceId, HATA) } }
    }

    /** Yalniz [no] hala suren sozse sonuclandirir: kesilen sozun gec gelen bildirimi yok sayilir. */
    private fun bitir(no: String?, sonuc: String) {
        val biten = soz ?: return
        if (biten.no != no) return
        soz = null
        biten.bitince(sonuc)
    }

    private fun kapat(sonuc: String) {
        try {
            motor?.stop()
            motor?.shutdown()
        } catch (e: Exception) {
            Log.w("RehberAnlatici", "TTS motoru kapatilamadi: ${e.message}")
        }
        motor = null
        hazir = false
        odakBirak?.invoke()
        odakBirak = null
        kulaklikBirak?.invoke()
        kulaklikBirak = null
        bitir(soz?.no, sonuc)
    }

    /** Calan muzik anlatim boyunca kisilir. API 24-25'te istek nesnesi yok: orada kisilmaz. */
    private fun odakAl(context: Context) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return
        val ses = context.getSystemService(Context.AUDIO_SERVICE) as? AudioManager ?: return
        val istek = AudioFocusRequest.Builder(AudioManager.AUDIOFOCUS_GAIN_TRANSIENT_MAY_DUCK)
            .setAudioAttributes(ozellikler)
            .build()
        ses.requestAudioFocus(istek)
        odakBirak = { ses.abandonAudioFocusRequest(istek) }
    }
}
