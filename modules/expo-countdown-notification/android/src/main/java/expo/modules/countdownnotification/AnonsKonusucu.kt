package expo.modules.countdownnotification

import android.content.Context
import android.media.AudioAttributes
import android.media.AudioFocusRequest
import android.media.AudioManager
import android.os.Build
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.os.PowerManager
import android.speech.tts.TextToSpeech
import android.speech.tts.UtteranceProgressListener
import android.util.Log
import java.util.Locale
import java.util.concurrent.atomic.AtomicBoolean

/**
 * Metni Turkce TTS ile seslendirir.
 *
 * Kurallar:
 * - Ses akisi `USAGE_ALARM` + `CONTENT_TYPE_SPEECH` -> sessiz mod/DND asilir
 *   (namaz uygulamasi beklentisi; vakit cikiyor uyarisi kacmamali).
 * - Audio focus `AUDIOFOCUS_GAIN_TRANSIENT_MAY_DUCK` -> muzik kisilir, konusma
 *   biter, muzik geri gelir. Android 15+'ta uygulama ekranda degilken istek
 *   REDDEDILIR (FGS yok): muzik kisilmaz, konusma yine yapilir. Android 8+ `AudioFocusRequest` nesnesi kullanilir ve
 *   AYNI nesneyle birakilir.
 * - Turkce dil verisi yoksa SESSIZCE vazgecilir (bildirim zaten cikiyor).
 * - Cagiran taraf `BroadcastReceiver.goAsync()` penceresinde oldugu icin
 *   [AZAMI_SURE_MS] zaman asimi ile pencere HER DURUMDA kapatilir.
 */
object AnonsKonusucu {
    private const val ETIKET = "AnonsKonusucu"
    private const val SOYLEM_ID = "muhafiz_anons"

    /**
     * Pencere HER DURUMDA bu sure sonunda kapatilir. Alarm yayini ARKA PLAN
     * kuyrugundan gelir (FLAG_RECEIVER_FOREGROUND yok) → ANR esigi 60 sn; 10 sn
     * on plan yayinlari icindir. Samsung'da TTS motorunun soguk baslamasi 3-5 sn
     * surebildigi icin 9 sn ilk anonsu kesiyordu; 14 sn hem payli hem guvenli.
     */
    private const val AZAMI_SURE_MS = 14_000L

    /** TTS motorunun baglanmasi icin beklenen azami sure (dil sorgusu). */
    private const val SORGU_ZAMAN_ASIMI_MS = 5_000L

    /** Anons dili tercihi (BCP-47, ör. "tr-TR"/"en-US"); JS etkin dil değişince yazar. */
    private const val TERCIH_DOSYASI = "namazakisi_anons"
    private const val TERCIH_DIL = "dil"
    private const val VARSAYILAN_DIL = "tr-TR"

    /** JS'in etkin dilini kaydeder (planlı anonslar konuşma anında bunu okur). */
    fun diliKaydet(context: Context, dil: String) {
        val temiz = dil.trim().ifEmpty { VARSAYILAN_DIL }
        context.applicationContext.getSharedPreferences(TERCIH_DOSYASI, Context.MODE_PRIVATE)
            .edit().putString(TERCIH_DIL, temiz).apply()
    }

    /** Kayıtlı anons dili; hiç yazılmadıysa Türkçe (eski sürümle aynı davranış). */
    fun dilOku(context: Context): String = try {
        context.applicationContext.getSharedPreferences(TERCIH_DOSYASI, Context.MODE_PRIVATE)
            .getString(TERCIH_DIL, VARSAYILAN_DIL) ?: VARSAYILAN_DIL
    } catch (_: Exception) {
        VARSAYILAN_DIL
    }

    private fun sesOzellikleri(): AudioAttributes =
        AudioAttributes.Builder()
            .setUsage(AudioAttributes.USAGE_ALARM)
            .setContentType(AudioAttributes.CONTENT_TYPE_SPEECH)
            .build()

    /**
     * [metin]'i seslendirir; is bitince (veya hata/zaman asiminda) [bittiginde] cagrilir.
     * [bittiginde] TAM OLARAK BIR KEZ cagrilir.
     */
    fun konus(context: Context, metin: String, bittiginde: () -> Unit) {
        val uygulama = context.applicationContext
        val isleyici = Handler(Looper.getMainLooper())
        val bitti = AtomicBoolean(false)

        if (metin.isBlank()) {
            bittiginde()
            return
        }

        val sesYoneticisi = uygulama.getSystemService(Context.AUDIO_SERVICE) as? AudioManager
        val ozellikler = sesOzellikleri()
        val odakDinleyicisi = AudioManager.OnAudioFocusChangeListener { /* kisa anons: odak degisimine tepki yok */ }
        var odakIstegi: AudioFocusRequest? = null
        var motor: TextToSpeech? = null

        // Cihaz uyanik kalsin: alarm wakelock'u onReceive donunce garanti degil,
        // konusma ise goAsync penceresinde devam ediyor.
        val uyandirmaKilidi = try {
            (uygulama.getSystemService(Context.POWER_SERVICE) as? PowerManager)
                ?.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "NamazAkisi:muhafizAnons")
                ?.apply {
                    setReferenceCounted(false)
                    acquire(AZAMI_SURE_MS + 1_000L)
                }
        } catch (e: Exception) {
            Log.w(ETIKET, "Wakelock alinamadi: ${e.message}")
            null
        }

        fun temizle() {
            if (!bitti.compareAndSet(false, true)) return
            // TTS geri cagrilari binder thread'inden gelir -> temizligi ana thread'e al.
            isleyici.post {
                try { motor?.stop() } catch (_: Exception) { /* yok sayilir */ }
                try { motor?.shutdown() } catch (_: Exception) { /* yok sayilir */ }
                try {
                    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                        odakIstegi?.let { sesYoneticisi?.abandonAudioFocusRequest(it) }
                    } else {
                        @Suppress("DEPRECATION")
                        sesYoneticisi?.abandonAudioFocus(odakDinleyicisi)
                    }
                } catch (_: Exception) { /* yok sayilir */ }
                try {
                    if (uyandirmaKilidi?.isHeld == true) uyandirmaKilidi.release()
                } catch (_: Exception) { /* yok sayilir */ }
                isleyici.removeCallbacksAndMessages(null)
                bittiginde()
            }
        }

        isleyici.postDelayed({ temizle() }, AZAMI_SURE_MS)

        motor = TextToSpeech(uygulama) { durum ->
            if (durum != TextToSpeech.SUCCESS) {
                Log.w(ETIKET, "TTS motoru baslatilamadi (durum=$durum); anons atlandi")
                temizle()
                return@TextToSpeech
            }
            val aktifMotor = motor
            if (aktifMotor == null) {
                temizle()
                return@TextToSpeech
            }
            try {
                val dil = dilOku(uygulama)
                val dilSonucu = aktifMotor.setLanguage(Locale.forLanguageTag(dil))
                if (dilSonucu == TextToSpeech.LANG_MISSING_DATA || dilSonucu == TextToSpeech.LANG_NOT_SUPPORTED) {
                    Log.w(ETIKET, "TTS verisi yok ($dil, sonuc=$dilSonucu); anons atlandi")
                    temizle()
                    return@TextToSpeech
                }

                aktifMotor.setAudioAttributes(ozellikler)

                val odak = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                    val istek = AudioFocusRequest.Builder(AudioManager.AUDIOFOCUS_GAIN_TRANSIENT_MAY_DUCK)
                        .setAudioAttributes(ozellikler)
                        .setOnAudioFocusChangeListener(odakDinleyicisi)
                        .build()
                    odakIstegi = istek
                    sesYoneticisi?.requestAudioFocus(istek)
                } else {
                    @Suppress("DEPRECATION")
                    sesYoneticisi?.requestAudioFocus(
                        odakDinleyicisi,
                        AudioManager.STREAM_ALARM,
                        AudioManager.AUDIOFOCUS_GAIN_TRANSIENT_MAY_DUCK
                    )
                }
                if (odak != AudioManager.AUDIOFOCUS_REQUEST_GRANTED) {
                    Log.i(ETIKET, "Ses odagi verilmedi (sonuc=$odak); calan ses kisilmadan okunuyor")
                }

                aktifMotor.setOnUtteranceProgressListener(object : UtteranceProgressListener() {
                    override fun onStart(utteranceId: String?) { /* islem yok */ }
                    override fun onDone(utteranceId: String?) = temizle()
                    @Deprecated("Ust siniftaki eski imza; yeni imza asagida")
                    override fun onError(utteranceId: String?) = temizle()
                    override fun onError(utteranceId: String?, errorCode: Int) = temizle()
                })

                val parametreler = Bundle().apply {
                    putInt(TextToSpeech.Engine.KEY_PARAM_STREAM, AudioManager.STREAM_ALARM)
                    putString(TextToSpeech.Engine.KEY_PARAM_UTTERANCE_ID, SOYLEM_ID)
                }
                val sonuc = aktifMotor.speak(metin, TextToSpeech.QUEUE_FLUSH, parametreler, SOYLEM_ID)
                if (sonuc != TextToSpeech.SUCCESS) {
                    Log.w(ETIKET, "TTS speak basarisiz (sonuc=$sonuc)")
                    temizle()
                }
            } catch (e: Exception) {
                Log.e(ETIKET, "Anons okunamadi: ${e.message}")
                temizle()
            }
        }
    }

    /**
     * Cihazda anons dilinin (kayitli tercih; varsayilan Turkce) TTS verisi kurulu mu? JS tarafi
     * bunu sorup ekranda uyari gosterebilsin diye. Hata/zaman asiminda `null` (bilinmiyor)
     * doner (asla firlatmaz).
     */
    fun dilDestekleniyorMu(context: Context, sonucaVar: (Boolean?) -> Unit) {
        val uygulama = context.applicationContext
        val isleyici = Handler(Looper.getMainLooper())
        val bitti = AtomicBoolean(false)
        var motor: TextToSpeech? = null

        // Uc durum: true (kurulu), false (motor dili GERCEKTEN desteklemiyor), null
        // (bilinmiyor: zaman asimi, motor acilamadi, sorgu hatasi). Yalniz false uyari yakar;
        // yavas acilan motorda zaman asimini "yok" saymak yanlis uyari uretiyordu.
        fun bildir(deger: Boolean?) {
            if (!bitti.compareAndSet(false, true)) return
            isleyici.post {
                try { motor?.shutdown() } catch (_: Exception) { /* yok sayilir */ }
                isleyici.removeCallbacksAndMessages(null)
                sonucaVar(deger)
            }
        }

        isleyici.postDelayed({ bildir(null) }, SORGU_ZAMAN_ASIMI_MS)

        try {
            motor = TextToSpeech(uygulama) { durum ->
                if (durum != TextToSpeech.SUCCESS) {
                    bildir(null)
                    return@TextToSpeech
                }
                val kod: Int? = try {
                    motor?.isLanguageAvailable(Locale.forLanguageTag(dilOku(uygulama)))
                } catch (e: Exception) {
                    Log.w(ETIKET, "Dil sorgusu basarisiz: ${e.message}")
                    null
                }
                bildir(kod?.let { it >= TextToSpeech.LANG_AVAILABLE })
            }
        } catch (e: Exception) {
            Log.e(ETIKET, "TTS motoru olusturulamadi: ${e.message}")
            bildir(null)
        }
    }
}
