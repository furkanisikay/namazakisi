package com.furkanisikay.namazakisi

import android.content.Context
import android.util.Log
import com.facebook.react.modules.network.OkHttpClientProvider
import okhttp3.OkHttpClient
import org.conscrypt.Conscrypt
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
 */
object KuantumSonrasiTls {
    private const val TAG = "KuantumSonrasiTls"

    fun kur(context: Context) {
        val (fabrika, guven) = try {
            val tmf = TrustManagerFactory.getInstance(TrustManagerFactory.getDefaultAlgorithm())
            tmf.init(null as KeyStore?)
            val guven = tmf.trustManagers.filterIsInstance<X509TrustManager>().first()
            val ssl = SSLContext.getInstance("TLS", Conscrypt.newProvider())
            ssl.init(null, arrayOf(guven), null)
            Pair<SSLSocketFactory, X509TrustManager>(ssl.socketFactory, guven)
        } catch (e: Throwable) {
            Log.w(TAG, "Conscrypt kurulamadi, platform TLS'i kullaniliyor", e)
            return
        }

        val uygulama = context.applicationContext
        OkHttpClientProvider.setOkHttpClientFactory {
            OkHttpClientProvider.createClientBuilder(uygulama).sslSocketFactory(fabrika, guven).build()
        }

        // MapLibre derleme yolunda görünmez (kütüphanenin `implementation` bağımlılığı) → yansıma.
        try {
            val harita = OkHttpClient.Builder().sslSocketFactory(fabrika, guven).build()
            harita.dispatcher.maxRequestsPerHost = 20 // MapLibre'nin kendi istemcisindeki değer
            Class.forName("org.maplibre.android.module.http.HttpRequestUtil")
                .getMethod("setOkHttpClient", OkHttpClient::class.java)
                .invoke(null, harita)
        } catch (e: Throwable) {
            Log.w(TAG, "Harita istemcisine baglanamadi", e)
        }
    }
}
