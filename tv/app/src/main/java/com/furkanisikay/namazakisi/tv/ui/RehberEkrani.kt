package com.furkanisikay.namazakisi.tv.ui

import android.annotation.SuppressLint
import android.graphics.Color as AndroidRenk
import android.os.Handler
import android.os.Looper
import android.util.Log
import android.view.View
import android.view.ViewGroup
import android.webkit.JavascriptInterface
import android.webkit.RenderProcessGoneDetail
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.activity.compose.BackHandler
import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.core.tween
import androidx.compose.animation.fadeOut
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.focusable
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.widthIn
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.key
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.focus.focusRequester
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.input.key.Key
import androidx.compose.ui.input.key.KeyEventType
import androidx.compose.ui.input.key.key
import androidx.compose.ui.input.key.nativeKeyCode
import androidx.compose.ui.input.key.onPreviewKeyEvent
import androidx.compose.ui.input.key.type
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.viewinterop.AndroidView
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.compose.LifecycleEventEffect
import com.furkanisikay.namazakisi.tv.R
import com.furkanisikay.namazakisi.tv.cekirdek.Bicim
import com.furkanisikay.namazakisi.tv.cekirdek.Rehber
import com.furkanisikay.namazakisi.tv.cekirdek.RehberHedefi
import com.furkanisikay.namazakisi.tv.cekirdek.rakamlariYerellestir
import com.furkanisikay.namazakisi.tv.veri.PanoAyarlari
import com.furkanisikay.namazakisi.tv.veri.RehberSesi
import com.furkanisikay.namazakisi.tv.veri.Sozluk
import kotlinx.coroutines.delay
import org.json.JSONArray
import org.json.JSONObject
import java.io.ByteArrayInputStream

/** Sayfa bu sürede açılmazsa önce hazır karelerle yeniden denenir, o da açılmazsa resimli rehbere geçilir. */
private const val ACILIS_SINIRI_MS = 20_000L
private const val SAYFA = "file:///android_asset/rehber/sayfa.html"
private val ZEMIN = Color(0xFF0B1B20)

private val TUSLAR = mapOf(
    Key.DirectionLeft to "sol", Key.DirectionRight to "sag", Key.DirectionUp to "ust", Key.DirectionDown to "alt",
    Key.DirectionCenter to "tamam", Key.Enter to "tamam", Key.NumPadEnter to "tamam", Key.MediaPlayPause to "tamam",
)

/**
 * Hareketli ve sesli namaz rehberi: telefonun 3B sayfası, üstünde kumanda katmanı (`tv/rehber/tv.js`).
 * Tuşları burası alır ve sayfaya söyler; ses, saklama ve ekranı açık tutmak da buradadır. Köprü
 * sözleşmesi telefonunkiyle aynıdır (docs/ajan/namaz-rehberi.md). Sayfa açılamazsa [RehberResimleri].
 */
@Composable
fun RehberEkrani(g: PanoGirdisi, hedef: RehberHedefi?, uzaktan: Int?, onGeri: () -> Unit) {
    var bozuk by remember { mutableStateOf(false) }
    if (bozuk) return if (hedef?.id == "tesbihat") TesbihatEkrani(onGeri) else RehberResimleri(g.ayar, uzaktan, onGeri)
    var deneme by remember { mutableIntStateOf(0) }
    key(deneme) {
        RehberSahnesi(g, hedef, uzaktan, onGeri) {
            if (g.ayar.rehberTercihi.optBoolean("hafif")) bozuk = true
            else { g.ayar.rehberTercihi = g.ayar.rehberTercihi.put("hafif", true); deneme++ }
        }
    }
}

@Composable
private fun RehberSahnesi(g: PanoGirdisi, hedef: RehberHedefi?, uzaktan: Int?, onGeri: () -> Unit, onBozuk: () -> Unit) {
    val baglam = LocalContext.current
    val dil = stringResource(R.string.dil_kodu)
    val sifir = LocalRakamSifiri.current
    val rtl = LocalLayoutDirection.current == LayoutDirection.Rtl
    val tv = mapOf("not" to stringResource(R.string.rehber_not), "bastan" to stringResource(R.string.rehber_oynat))
    val an = panoAni(g)
    val ayarMetni = remember {
        Rehber.ayar(
            dil, rtl, Sozluk.al(baglam, dil), sifir, an.durum, g.ayar.rehberKadin, g::bayramMi,
            { gun, vakit -> g.turkiye && g.ozel.tesrikSirasi(gun, vakit) != null },
            { rakamlariYerellestir(Bicim.saat(it, an.bolge), sifir) },
            g.ayar.rehberTercihi, tv, baglam.assets.list("rehber/ses")!!.toList(),
        ).toString()
    }
    var acik by remember { mutableStateOf(false) }
    val ses = remember { RehberSesi(baglam, dil) }
    val sayfa = remember {
        RehberSayfasi(baglam, ayarMetni, g.ayar, ses, onAcildi = { acik = true }, onBozuk = onBozuk, onCik = onGeri)
    }
    DisposableEffect(Unit) { onDispose { ses.kapat(); sayfa.kapat() } }
    LaunchedEffect(Unit) {
        delay(ACILIS_SINIRI_MS)
        if (!acik) onBozuk()
    }
    LaunchedEffect(acik, hedef) { if (acik && hedef != null) sayfa.cagir("ac(${JSONObject.quote(hedef.id)},${hedef.bolum},${hedef.tur?.let(JSONObject::quote)})") }
    LaunchedEffect(acik, uzaktan) { if (acik && uzaktan != null) sayfa.cagir("durus('${Rehber.DURUSLAR[uzaktan]}')") }
    LifecycleEventEffect(Lifecycle.Event.ON_STOP) { ses.sus(); sayfa.gorunur(false) }
    LifecycleEventEffect(Lifecycle.Event.ON_START) { sayfa.gorunur(true) }

    val odak = remember { FocusRequester() }
    IlkOdak(odak)
    BackHandler { if (acik) sayfa.tus("geri", false) else onGeri() }
    Box(
        Modifier.fillMaxSize().background(ZEMIN)
            .onPreviewKeyEvent { e ->
                val t = TUSLAR[e.key] ?: return@onPreviewKeyEvent false
                if (acik && e.type == KeyEventType.KeyDown) sayfa.tus(t, e.nativeKeyEvent.repeatCount > 0)
                true
            }
            .focusRequester(odak).focusable(),
    ) {
        AndroidView({ sayfa.web }, Modifier.fillMaxSize())
        // Sahne kurulurken aynı odanın hazır resmi durur; kara ekran görünmez.
        AnimatedVisibility(!acik, exit = fadeOut(tween(if (hareketAzaltilmis()) 0 else 600))) {
            Box(Modifier.fillMaxSize().background(Color(0xFFEDE6DA))) {
                resim(if (g.ayar.rehberKadin) R.drawable.rehber_kadin_kiyam else R.drawable.rehber_erkek_kiyam)
                    ?.let { Image(it, null, Modifier.fillMaxSize(), contentScale = ContentScale.Crop) }
                Box(Modifier.fillMaxSize().yaziPerdesi(1f, rtl))
                SahneYazisi(
                    Sozluk.al(baglam, dil).al("rehber.sayfa.hazirlaniyor"), 44.sp,
                    Modifier.align(Alignment.CenterStart).padding(horizontal = 48.dp).widthIn(max = 420.dp).belir(700), satir = 3,
                )
            }
        }
    }
}

/** Sayfanın kendisi ve köprüsü. Bütün çağrılar ana iş parçacığındadır. */
private class RehberSayfasi(
    context: android.content.Context, private val ayarMetni: String, private val ayar: PanoAyarlari, private val ses: RehberSesi,
    private val onAcildi: () -> Unit, private val onBozuk: () -> Unit, private val onCik: () -> Unit,
) {
    private val isleyici = Handler(Looper.getMainLooper())
    private val varliklar = context.assets
    private var kapali = false

    @SuppressLint("SetJavaScriptEnabled")
    val web = WebView(context).apply {
        // Ölçü verilmezse WebView sayfanın yüksekliğini 0 sayar: alta yaslanan her şey ve sahne kaybolur.
        layoutParams = ViewGroup.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT)
        setBackgroundColor(AndroidRenk.TRANSPARENT)
        isFocusable = false
        importantForAccessibility = View.IMPORTANT_FOR_ACCESSIBILITY_YES
        settings.apply {
            javaScriptEnabled = true
            allowFileAccess = true // API 30+ varsayılanı kapalıdır; asset adresleri bundan bağımsız açılır
            blockNetworkLoads = true
            mediaPlaybackRequiresUserGesture = false
            textZoom = 100
        }
        addJavascriptInterface(Kopru(), "ReactNativeWebView")
        webViewClient = object : WebViewClient() {
            override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest) = true

            // Sayfa yalnız uygulamanın içindeki dosyaları okur.
            override fun shouldInterceptRequest(view: WebView, request: WebResourceRequest): WebResourceResponse? {
                val yol = request.url.toString()
                return if (yol.startsWith("file:///android_asset/rehber/") || yol.startsWith("data:") || yol.startsWith("blob:")) null
                else WebResourceResponse("text/plain", "utf-8", ByteArrayInputStream(ByteArray(0)))
            }

            override fun onPageFinished(view: WebView, url: String) {
                val stil = JSONObject.quote(metin("tv.css"))
                view.evaluateJavascript("{const s=document.createElement('style');s.textContent=$stil;document.head.append(s)}", null)
                view.evaluateJavascript(metin("hazir.js"), null)
                view.evaluateJavascript(metin("tv.js"), null)
            }

            override fun onRenderProcessGone(view: WebView, detail: RenderProcessGoneDetail): Boolean {
                if (!kapali) onBozuk()
                return true
            }
        }
        loadUrl(SAYFA)
    }

    fun tus(t: String, tekrar: Boolean) = web.evaluateJavascript("window.tvRehber?.tus('$t',$tekrar)", null)
    fun cagir(ifade: String) = web.evaluateJavascript("window.tvRehber?.$ifade", null)
    fun gorunur(acik: Boolean) {
        if (acik) web.onResume()
        web.evaluateJavascript("window.rehber?.gorunur($acik)", null)
        if (!acik) web.onPause()
    }

    fun kapat() {
        kapali = true
        isleyici.removeCallbacksAndMessages(null)
        web.destroy()
    }

    private fun metin(ad: String) = varliklar.open("rehber/$ad").bufferedReader().use { it.readText() }

    private fun bitti(no: Int): (String) -> Unit = { if (!kapali) web.evaluateJavascript("window.rehber?.sozBitti($no,'$it')", null) }

    private inner class Kopru {
        @JavascriptInterface
        fun injectedObjectJson() = ayarMetni

        @JavascriptInterface
        fun postMessage(metin: String) {
            isleyici.post { if (!kapali) mesaj(JSONObject(metin)) }
        }
    }

    private fun mesaj(m: JSONObject) {
        when (m.getString("tur")) {
            "tv" -> if (m.getString("olay") == "cik") onCik() else onAcildi()
            "hazir" -> Log.i("Rehber", "Sahne açıldı: ${m.getJSONArray("sureler")} ms")
            "yavas" -> Log.i("Rehber", "Kare süresi ${m.opt("ms")} ms")
            "sakla" -> if (m.getString("anahtar") == "cins") ayar.rehberKadin = m.getString("deger") == "kadin"
            else ayar.rehberTercihi = ayar.rehberTercihi.put(m.getString("anahtar"), m.get("deger"))
            "soyle" -> ses.soyle(m.getString("metin"), m.optBoolean("yavas"), bitti(m.getInt("no")))
            "cal" -> {
                val no = m.getInt("no")
                ses.cal(m.getString("ses"), basladi = { if (!kapali) web.evaluateJavascript("window.rehber?.sozBasladi($no)", null) }, bitti = bitti(no))
            }
            "sus" -> ses.sus()
            "hazirla" -> ses.hazirla(m.getJSONArray("ayetler").let { a: JSONArray -> (0 until a.length()).map(a::getString) })
            "oyna" -> web.keepScreenOn = m.getBoolean("acik")
        }
    }
}
