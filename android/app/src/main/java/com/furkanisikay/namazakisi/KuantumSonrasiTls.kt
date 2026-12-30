package com.furkanisikay.namazakisi

import android.content.Context
import android.util.Log
import com.facebook.react.modules.network.OkHttpClientProvider
import okhttp3.Call
import okhttp3.OkHttpClient
import org.conscrypt.Conscrypt
import java.lang.reflect.InvocationTargetException
import java.lang.reflect.Proxy
import java.security.KeyStore
import javax.net.ssl.SSLContext
import javax.net.ssl.SSLSocketFactory
import javax.net.ssl.TrustManagerFactory
import javax.net.ssl.X509TrustManager

/**
 * Uygulamanın internet istekleri (RN `fetch`: il/ilçe, Google Drive; MapLibre: harita kareleri)
 * kuantum sonrası hibrit anahtar değişimiyle (X25519MLKEM768) kurulsun diye TLS'i paketli
 * Conscrypt'e (≥ 2.7, PQ varsayılan açık) bağlar. Platform Conscrypt bu grubu henüz önermiyor
 * (docs/ajan/veri-guvenligi.md).
 *
 * Yalnız bu iki OkHttp istemcisine verilir; `Security.insertProviderAt` ile sistem geneline
 * KONMAZ (Keystore/şifre sağlayıcı seçimini değiştirmesin). Güven yöneticisi platformunkidir
 * (ağ güvenlik yapılandırması ve sistem sertifikaları aynen geçerli). Kurulamazsa sessizce
 * platform TLS'iyle devam edilir: namaz uygulamasında bağlantının kopması daha kötü sonuçtur.
 *
 * [kur] açılışta yalnız iki kancayı takar; Conscrypt ilk istemci istenince kurulur (alarm ya da
 * widget için uyanan süreç ağ kullanmaz). İki kanca da isteği gönderecek nesne oluşmadan önce
 * koşar ve `lazy` eşzamanlı ilk çağrıyı bekletir → istek bu kurulumdan önce çıkamaz.
 */
object KuantumSonrasiTls {
    private const val TAG = "KuantumSonrasiTls"

    /** Kurulamazsa `null` → platform TLS'i. */
    private val tls: Pair<SSLSocketFactory, X509TrustManager>? by lazy {
        try {
            val tmf = TrustManagerFactory.getInstance(TrustManagerFactory.getDefaultAlgorithm())
            tmf.init(null as KeyStore?)
            val guven = tmf.trustManagers.filterIsInstance<X509TrustManager>().first()
            val ssl = SSLContext.getInstance("TLS", Conscrypt.newProvider())
            ssl.init(null, arrayOf(guven), null)
            Pair(ssl.socketFactory, guven)
        } catch (e: Throwable) {
            Log.w(TAG, "Conscrypt kurulamadi, platform TLS'i kullaniliyor", e)
            null
        }
    }

    fun kur(context: Context) {
        val uygulama = context.applicationContext
        OkHttpClientProvider.setOkHttpClientFactory {
            OkHttpClientProvider.createClientBuilder(uygulama).tlsEkle().build()
        }
        try {
            haritaKancasiniTak()
        } catch (e: Throwable) {
            Log.w(TAG, "Harita istemcisine baglanamadi", e)
        }
    }

    private fun OkHttpClient.Builder.tlsEkle(): OkHttpClient.Builder = apply {
        tls?.let { (fabrika, guven) -> sslSocketFactory(fabrika, guven) }
    }

    /**
     * MapLibre her HTTP isteğini `ModuleProvider.createHttpRequest()` ile kurar; araya girip
     * istemciyi İLK istekten hemen önce veririz. Daha erken verilemez: `HttpRequestImpl`in statik
     * başlatıcısı `MapLibre.getInstance` çağrılmış olmasını ister, yoksa sınıf süreç boyunca bozulur.
     * MapLibre derleme yolunda görünmez (kütüphanenin `implementation` bağımlılığı) → yansıma.
     */
    private fun haritaKancasiniTak() {
        val mapLibre = Class.forName("org.maplibre.android.MapLibre")
        val saglayiciTuru = Class.forName("org.maplibre.android.ModuleProvider")
        val asil = mapLibre.getMethod("getModuleProvider").invoke(null)
        val istemci = lazy { haritaIstemcisiniVer() }
        val kanca = Proxy.newProxyInstance(saglayiciTuru.classLoader, arrayOf(saglayiciTuru)) { _, yontem, girdiler ->
            if (yontem.name == "createHttpRequest") istemci.value
            try {
                yontem.invoke(asil, *(girdiler ?: emptyArray()))
            } catch (e: InvocationTargetException) {
                throw e.targetException
            }
        }
        mapLibre.getMethod("setModuleProvider", saglayiciTuru).invoke(null, kanca)
    }

    private fun haritaIstemcisiniVer() {
        if (tls == null) return // MapLibre kendi istemcisini kurar.
        try {
            val harita = OkHttpClient.Builder().tlsEkle().build()
            harita.dispatcher.maxRequestsPerHost = 20 // MapLibre'nin kendi istemcisindeki değer
            Class.forName("org.maplibre.android.module.http.HttpRequestUtil")
                .getMethod("setOkHttpClient", Call.Factory::class.java)
                .invoke(null, harita)
        } catch (e: Throwable) {
            Log.w(TAG, "Harita istemcisi verilemedi", e)
        }
    }
}
