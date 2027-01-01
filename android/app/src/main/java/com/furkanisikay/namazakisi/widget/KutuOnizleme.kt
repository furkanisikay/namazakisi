package com.furkanisikay.namazakisi.widget

import android.appwidget.AppWidgetManager
import android.content.Context
import android.graphics.Bitmap
import android.graphics.Canvas
import android.os.Handler
import android.os.Looper
import android.util.Log
import android.view.View
import android.widget.FrameLayout
import android.widget.RemoteViews
import com.furkanisikay.namazakisi.cekirdek.AyetWidgetTuru
import java.io.File
import java.util.concurrent.Executors
import kotlin.math.roundToInt

/**
 * "Ana ekranınıza ekleyin" kartındaki kutular: ana ekrana gelecek kutunun KENDİSİ (aynı çizici, bugünün
 * vakti, seçili dil) resme çizilir. Hazır ekran görüntüsü konsaydı 77 dilde Türkçe saat görünürdü.
 */
object KutuOnizleme {
    private const val TAG = "KutuOnizleme"
    private const val AYET_EN_DP = 300
    private const val AYET_BOY_DP = 180
    private val IS = Executors.newSingleThreadExecutor()

    /** [bitti] dosya adresini alır; çizilemezse `null`. */
    fun ciz(context: Context, ad: String, saglayici: Class<*>, bitti: (String?) -> Unit) {
        IS.execute {
            try {
                val ayet = saglayici == GununAyetiWidget::class.java
                val gorunum = if (ayet) {
                    GununAyetiCizici.gorunum(
                        context, AppWidgetManager.getInstance(context), AppWidgetManager.INVALID_APPWIDGET_ID,
                        AyetWidgetTuru.AYET, GununAyetiDeposu.yuk(context), System.currentTimeMillis(),
                    )
                } else {
                    DunyaKutusuGuncelleyici.onizleme(context, saglayici)
                }
                val (en, boy) = when (saglayici) {
                    GununAyetiWidget::class.java -> AYET_EN_DP to AYET_BOY_DP
                    DunyaKucukWidget::class.java -> 170 to 170
                    else -> 360 to 172
                }
                // Görünüm ağacı yalnız ana iş parçacığında kurulur; dosyaya yazma yine burada.
                Handler(Looper.getMainLooper()).post {
                    val resim = try {
                        resme(context, gorunum, en, boy)
                    } catch (e: Throwable) {
                        Log.w(TAG, "Kutu cizilemedi: $ad", e)
                        null
                    }
                    if (resim == null) bitti(null) else IS.execute { bitti(yaz(context, ad, resim)) }
                }
            } catch (e: Throwable) {
                Log.w(TAG, "Kutu hazirlanamadi: $ad", e)
                bitti(null)
            }
        }
    }

    private fun resme(context: Context, gorunum: RemoteViews, enDp: Int, boyDp: Int): Bitmap {
        val px = context.resources.displayMetrics.density
        val en = (enDp * px).roundToInt()
        val boy = (boyDp * px).roundToInt()
        val kap = FrameLayout(context)
        kap.addView(gorunum.apply(context, kap), FrameLayout.LayoutParams(en, boy))
        kap.measure(
            View.MeasureSpec.makeMeasureSpec(en, View.MeasureSpec.EXACTLY),
            View.MeasureSpec.makeMeasureSpec(boy, View.MeasureSpec.EXACTLY),
        )
        kap.layout(0, 0, en, boy)
        return Bitmap.createBitmap(en, boy, Bitmap.Config.ARGB_8888).also { kap.draw(Canvas(it)) }
    }

    /** Dosya adı her çizimde değişir: aynı adresi resim önbelleği yeniden okumaz. */
    private fun yaz(context: Context, ad: String, resim: Bitmap): String? = try {
        val klasor = File(context.cacheDir, "kutu-onizleme").apply { mkdirs() }
        klasor.listFiles { f -> f.name.startsWith("$ad-") }?.forEach { it.delete() }
        val dosya = File(klasor, "$ad-${System.currentTimeMillis()}.png")
        dosya.outputStream().use { resim.compress(Bitmap.CompressFormat.PNG, 100, it) }
        "file://${dosya.absolutePath}"
    } catch (e: Exception) {
        Log.w(TAG, "Kutu resmi yazilamadi: $ad", e)
        null
    }
}
