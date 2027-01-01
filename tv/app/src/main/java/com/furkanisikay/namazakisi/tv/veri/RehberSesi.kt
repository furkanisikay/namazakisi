package com.furkanisikay.namazakisi.tv.veri

import android.content.Context
import android.media.AudioAttributes
import android.media.AudioFocusRequest
import android.media.AudioManager
import android.media.MediaPlayer
import android.os.Handler
import android.os.Looper
import android.speech.tts.TextToSpeech
import android.speech.tts.UtteranceProgressListener
import android.util.Log
import com.furkanisikay.namazakisi.tv.cekirdek.Rehber
import java.io.File
import java.io.IOException
import java.net.HttpURLConnection
import java.net.URL
import java.util.Locale
import java.util.concurrent.Executors
import java.util.concurrent.atomic.AtomicBoolean

/**
 * Televizyonda okunanların sesi: duaların sesi uygulamanın içinde, âyetler hafız kaydında (ilk
 * dinleyişte iner, sonra internetsiz çalar), açıklamalar televizyonun kendi sesinde. Kur'an yapay
 * sese OKUTULMAZ. Aynı anda tek ses çalar; kesilen sesin gecikmiş haberi yok sayılır.
 * Telefon ikizi `RehberSesServisi` + `RehberAnlatici`. Durum ana iş parçacığında tutulur.
 */
class RehberSesi(context: Context, private val dil: String) {
    private val baglam = context.applicationContext
    private val isleyici = Handler(Looper.getMainLooper())
    private val indirici = Executors.newSingleThreadExecutor()
    private val klasor = File(baglam.cacheDir, "rehber-ses")
    private val ozellikler: AudioAttributes = AudioAttributes.Builder()
        .setUsage(AudioAttributes.USAGE_MEDIA).setContentType(AudioAttributes.CONTENT_TYPE_SPEECH).build()
    private val sesler = baglam.getSystemService(AudioManager::class.java)
    private val odak = AudioFocusRequest.Builder(AudioManager.AUDIOFOCUS_GAIN_TRANSIENT).setAudioAttributes(ozellikler)
        .setOnAudioFocusChangeListener({ if (it == AudioManager.AUDIOFOCUS_LOSS) bitir(DURDU) }, isleyici).build()

    /** Süren iş: bir kez sonuçlanır. */
    private class Is(val bitti: (String) -> Unit)
    private var is_: Is? = null
    private var calar: MediaPlayer? = null
    private var tts: TextToSpeech? = null
    private var ttsHazir = false
    private val kapandi = AtomicBoolean(false)

    /** [ses]: "ruku-1" (dua), "112:1" (âyet) ya da [asset] ise assets yolu. [basladi] ses duyulunca gelir. */
    fun cal(ses: String, asset: Boolean = false, basladi: (Int) -> Unit = {}, bitti: (String) -> Unit) {
        val bu = yeni(bitti)
        val kayit = if (asset) null else Rehber.kayit(ses)
        if (kayit == null) {
            val yol = if (asset) ses else "rehber/ses/${Rehber.sesDosyasi(ses)}"
            oynat(bu, { c -> baglam.assets.openFd(yol).use { c.setDataSource(it.fileDescriptor, it.startOffset, it.length) } }, 0.0, null, basladi)
            return
        }
        indirici.execute {
            val dosya = indir(kayit)
            isleyici.post {
                if (is_ !== bu) return@post
                if (dosya == null) bitir(HATA) else oynat(bu, { it.setDataSource(dosya.path) }, kayit.bas, kayit.son, basladi)
            }
        }
    }

    /** İnternetteki kaydı inmeden çalar (hutbenin okunuşu). [adres] çağıranın doğruladığı kaynaktandır. */
    fun calAdres(adres: String, basladi: (Int) -> Unit = {}, bitti: (String) -> Unit) = oynat(yeni(bitti), { it.setDataSource(adres) }, 0.0, null, basladi)

    fun duraklat(dur: Boolean) {
        calar?.let { if (dur) it.pause() else it.start() }
    }

    /** Kaydı kesmeden sesini açar, kapatır. */
    fun sessiz(kapali: Boolean) {
        val s = if (kapali) 0f else 1f
        calar?.setVolume(s, s)
    }

    /** Sıradaki âyetler önceden iner; inemeyen, sırası gelince yeniden denenir. */
    fun hazirla(ayetler: List<String>) = ayetler.mapNotNull(Rehber::kayit).forEach { k -> if (!kapandi.get()) indirici.execute { indir(k) } }

    fun soyle(metin: String, yavas: Boolean, bitti: (String) -> Unit) {
        val bu = yeni(bitti)
        val konus = {
            if (is_ === bu) {
                tts?.setSpeechRate(if (yavas) .8f else 1f)
                if (tts?.speak(metin, TextToSpeech.QUEUE_FLUSH, null, System.identityHashCode(bu).toString()) != TextToSpeech.SUCCESS) bitir(HATA)
            }
        }
        if (ttsHazir) return konus()
        if (tts != null) return bitir(HATA)
        tts = TextToSpeech(baglam) { durum ->
            isleyici.post {
                val t = tts ?: return@post
                if (durum != TextToSpeech.SUCCESS || t.setLanguage(Locale.forLanguageTag(dil)) < TextToSpeech.LANG_AVAILABLE) return@post bitir(SES_YOK)
                t.setAudioAttributes(ozellikler)
                t.setOnUtteranceProgressListener(object : UtteranceProgressListener() {
                    override fun onStart(no: String?) = Unit
                    override fun onDone(no: String?) = son(no, BITTI)
                    @Deprecated("Üst sınıftaki eski imza")
                    override fun onError(no: String?) = son(no, HATA)
                    override fun onError(no: String?, kod: Int) = son(no, HATA)
                    private fun son(no: String?, sonuc: String) { isleyici.post { if (no == System.identityHashCode(is_).toString()) bitir(sonuc) } }
                })
                ttsHazir = true
                konus()
            }
        }
    }

    /** Çalan kaydın saniyesi; çalmıyorsa null. */
    fun saniye(): Double? = calar?.let { if (it.isPlaying) it.currentPosition / 1000.0 else null }

    fun sus() = bitir(SUSTU)

    fun kapat() {
        kapandi.set(true)
        sus()
        indirici.shutdownNow()
        tts?.shutdown()
        tts = null
    }

    private fun yeni(bitti: (String) -> Unit): Is {
        bitir(SUSTU)
        return Is(bitti).also {
            is_ = it
            sesler.requestAudioFocus(odak)
        }
    }

    private fun bitir(sonuc: String) {
        val bu = is_ ?: return
        is_ = null
        isleyici.removeCallbacksAndMessages(SINIR)
        calar?.release()
        calar = null
        if (ttsHazir) tts?.stop()
        sesler.abandonAudioFocusRequest(odak)
        bu.bitti(sonuc)
    }

    private fun oynat(bu: Is, kaynak: (MediaPlayer) -> Unit, bas: Double, son: Double?, basladi: (Int) -> Unit) {
        val c = MediaPlayer()
        calar = c
        try {
            c.setAudioAttributes(ozellikler)
            kaynak(c)
            c.setOnCompletionListener { if (is_ === bu) bitir(BITTI) }
            c.setOnErrorListener { _, _, _ -> if (is_ === bu) bitir(HATA); true }
            val basla = {
                if (is_ === bu) {
                    c.start()
                    basladi(c.duration)
                    if (son != null) isleyici.postAtTime({ if (is_ === bu) bitir(BITTI) }, SINIR, android.os.SystemClock.uptimeMillis() + ((son - bas) * 1000).toLong())
                }
            }
            c.setOnSeekCompleteListener { basla() }
            c.setOnPreparedListener { if (bas > 0) c.seekTo((bas * 1000).toInt()) else basla() }
            c.prepareAsync()
        } catch (e: IOException) {
            Log.w("RehberSesi", "Kayıt açılamadı: ${e.message}")
            bitir(HATA)
        }
    }

    /** Kaydın televizyondaki dosyası; yoksa indirir. Yarım inen tam sanılmasın diye önce geçici ada iner. */
    private fun indir(k: Rehber.Kayit): File? = try {
        val dosya = File(klasor, "${k.no}.mp3")
        if (!dosya.exists()) {
            klasor.mkdirs()
            val gecici = File(klasor, "${k.no}.tmp")
            val b = URL(k.adres).openConnection() as HttpURLConnection
            b.connectTimeout = INDIRME_MS
            b.readTimeout = INDIRME_MS
            try {
                if (b.responseCode != 200) throw IOException("HTTP ${b.responseCode}")
                b.inputStream.use { g -> gecici.outputStream().use { g.copyTo(it) } }
            } finally {
                b.disconnect()
            }
            if (!gecici.renameTo(dosya)) throw IOException("taşınamadı")
        }
        dosya
    } catch (e: IOException) {
        Log.w("RehberSesi", "Kayıt inmedi: ${e.message}")
        null
    }

    companion object {
        const val BITTI = "bitti"
        const val SUSTU = "sustu"
        /** Başka uygulama sesi aldı; rehber de durur. */
        const val DURDU = "durdu"
        const val HATA = "hata"
        const val SES_YOK = "ses-yok"
        private const val INDIRME_MS = 15_000
        private val SINIR = Any()
    }
}
