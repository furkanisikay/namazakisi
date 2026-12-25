package expo.modules.countdownnotification

import android.app.Notification
import android.content.Context
import android.graphics.Paint
import android.graphics.Typeface
import android.os.Build
import android.text.StaticLayout
import android.text.TextPaint
import android.util.Log
import android.util.TypedValue
import android.view.View
import android.widget.RemoteViews
import expo.modules.countdownnotification.cekirdek.KartVerisi
import expo.modules.countdownnotification.cekirdek.rakamlariYerellestir
import org.json.JSONObject

/**
 * Bütün bildirimlerin ORTAK resimli görünüşü: üstte küçük sarı satır, altında büyük beyaz
 * satır, açılınca tek cümle ve künye; sağda vaktin gökyüzü.
 *
 * Kurulmuş bildirimi GİYDİRİR: başlık, gövde, düğmeler, kanal, kategori ve bayraklar aynen
 * kalır (bileklik, saat ve Samsung Rutinler standart başlığı/gövdeyi okur). Kart çizilemezse
 * bildirim eski düz hâliyle döner — uyarı asla kaybolmaz.
 */
object BildirimKarti {
    private const val TAG = "BildirimKarti"

    /**
     * Bildirim yükündeki (`content.data`) `kart` alanıyla giydirir; alan yoksa aynen döner.
     * Kart cümle taşımıyorsa bildirimin kendi gövdesi yazılır (metin yükte yinelenmez).
     */
    fun giydir(context: Context, bildirim: Notification, yuk: JSONObject?): Notification {
        val kart = KartVerisi.coz(yuk?.optJSONObject("kart")) ?: return bildirim
        if (kart.cumle.isNotEmpty()) return giydir(context, bildirim, kart)
        val govde = bildirim.extras?.let { it.getCharSequence(Notification.EXTRA_BIG_TEXT) ?: it.getCharSequence(Notification.EXTRA_TEXT) }
        val (cumle, kunye) = KartVerisi.govdeyiBol(govde?.toString().orEmpty())
        return giydir(context, bildirim, kart.copy(cumle = cumle, kunye = kunye))
    }

    /**
     * @param sayacTabani verilirse büyük satır yerine geri sayan saat çizilir
     *   (`SystemClock.elapsedRealtime` tabanında hedef an).
     */
    fun giydir(context: Context, bildirim: Notification, kart: KartVerisi, sayacTabani: Long? = null): Notification = try {
        val m = context.dildeBaglam()
        val rtl = m.resources.configuration.layoutDirection == View.LAYOUT_DIRECTION_RTL
        val sifir = ArayuzDili.rakamSifiri(context)
        val dar = gorunum(context, kart, genis = false, rtl, sifir, sayacTabani)
        val genis = gorunum(context, kart, genis = true, rtl, sifir, sayacTabani)
        Notification.Builder.recoverBuilder(context, bildirim)
            .setStyle(Notification.DecoratedCustomViewStyle())
            .setCustomContentView(dar)
            .setCustomBigContentView(genis)
            .setCustomHeadsUpContentView(dar)
            .apply {
                if (kart.omurDk > 0 && Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) setTimeoutAfter(kart.omurDk * 60_000L)
            }
            .build()
    } catch (e: Exception) {
        Log.w(TAG, "Resimli kart cizilemedi, duz bildirim", e)
        bildirim
    }

    private fun gorunum(
        context: Context,
        kart: KartVerisi,
        genis: Boolean,
        rtl: Boolean,
        sifir: Char,
        sayacTabani: Long?,
    ): RemoteViews {
        val v = RemoteViews(context.packageName, if (genis) R.layout.kart_genis else R.layout.kart_dar)
        v.setImageViewResource(R.id.kart_zemin, ZEMINLER[kart.gok] ?: R.drawable.kart_zemin_yesil)
        v.setImageViewResource(R.id.kart_golge, if (rtl) R.drawable.kart_golge_ters else R.drawable.kart_golge)
        v.setImageViewBitmap(R.id.kart_sahne, KartSahnesi.ciz(context, kart, genis, rtl))
        val olcu = MetinOlcusu(context)
        val ust = rakamlariYerellestir(kart.ust, sifir)
        val sigar = olcu.satir(ust, if (genis) 15f else 12f, olcu.alanDp - if (genis) 32 else 108) == 1
        v.setTextViewText(R.id.kart_ust, if (genis || sigar) ust else rakamlariYerellestir(kart.ustDar, sifir))
        if (sayacTabani != null) {
            v.setViewVisibility(R.id.kart_buyuk, View.GONE)
            v.setViewVisibility(R.id.kart_sayac, View.VISIBLE)
            v.setChronometer(R.id.kart_sayac, sayacTabani, null, true)
            v.setChronometerCountDown(R.id.kart_sayac, true)
        } else {
            val buyuk = rakamlariYerellestir(kart.buyuk, sifir)
            v.setTextViewText(R.id.kart_buyuk, buyuk)
            if (genis) {
                val boyut = BUYUK_BOYLARI.firstOrNull { olcu.satir(buyuk, it, olcu.alanDp - 88, kalin = true) <= 2 } ?: BUYUK_BOYLARI.last()
                v.setTextViewTextSize(R.id.kart_buyuk, TypedValue.COMPLEX_UNIT_SP, boyut)
            } else if (olcu.satir(buyuk, 14f, olcu.alanDp - 108, kalin = true) > 1) {
                // Uzun satır sahnenin önüne taşar (punto 11'e inip kesilmesin).
                val (bas, son) = olcu.px(12) to olcu.px(36)
                v.setViewPadding(R.id.kart_metin, if (rtl) son else bas, olcu.px(4), if (rtl) bas else son, olcu.px(3))
            }
        }
        if (genis) {
            val cumle = rakamlariYerellestir(kart.cumle, sifir)
            val kunye = rakamlariYerellestir(kart.kunye, sifir)
            metin(v, R.id.kart_cumle, cumle)
            metin(v, R.id.kart_kunye, kunye)
            // Uzun söz (ayet, hadis) sahnenin yanına sığmaz: bütün genişliği alır, sahne koyulaşır.
            if (olcu.satir(cumle, 14f, olcu.alanDp - 116) > 5 || olcu.satir(kunye, 12f, olcu.alanDp - 116) > 3) {
                v.setViewPadding(R.id.kart_cumle, 0, 0, 0, 0)
                v.setViewPadding(R.id.kart_kunye, 0, 0, 0, 0)
                v.setInt(R.id.kart_golge, "setBackgroundColor", 0x80000000.toInt())
                val uzun = olcu.satir(cumle, 13f, olcu.alanDp - 32) > 7
                v.setTextViewTextSize(R.id.kart_cumle, TypedValue.COMPLEX_UNIT_SP, if (uzun) 12f else 13f)
                if (uzun) v.setTextViewTextSize(R.id.kart_kunye, TypedValue.COMPLEX_UNIT_SP, 10.5f)
            }
            kart.ilerleme?.let {
                v.setViewVisibility(R.id.kart_cubuk, View.VISIBLE)
                v.setProgressBar(R.id.kart_cubuk, 100, ((1 - it) * 100).toInt(), false)
            }
        }
        // SystemUI düzeni CİHAZ dilinin yönünde şişirir; uygulama dilinin yönü sarmalayıcıdan gelir.
        return RemoteViews(context.packageName, if (rtl) R.layout.kart_rtl else R.layout.kart_ltr)
            .apply { addView(R.id.kart_yon, v) }
    }

    private fun metin(v: RemoteViews, id: Int, deger: String) {
        v.setTextViewText(id, deger)
        v.setViewVisibility(id, if (deger.isEmpty()) View.GONE else View.VISIBLE)
    }

    private val BUYUK_BOYLARI = floatArrayOf(27f, 24f, 21f, 18f, 16f)

    /** Metin, bildirimin sistemce ayrılan alanına göre CİHAZIN yazı tipi ve punto ayarıyla ölçülür. */
    private class MetinOlcusu(context: Context) {
        private val dm = context.resources.displayMetrics

        /** Kartın genişliği (dp): gölgelik kenarları ve sistemin simge girintisi düşülmüş, ihtiyatlı. */
        val alanDp = (context.resources.configuration.screenWidthDp.coerceIn(320, 480)) - 100

        fun px(dp: Int): Int = (dp * dm.density).toInt()

        fun satir(metin: String, sp: Float, genislikDp: Int, kalin: Boolean = false): Int {
            if (metin.isEmpty()) return 0
            val boya = TextPaint(Paint.ANTI_ALIAS_FLAG).apply {
                textSize = TypedValue.applyDimension(TypedValue.COMPLEX_UNIT_SP, sp, dm)
                typeface = if (kalin) Typeface.DEFAULT_BOLD else Typeface.DEFAULT
            }
            return StaticLayout.Builder.obtain(metin, 0, metin.length, boya, px(genislikDp)).build().lineCount
        }
    }

    private val ZEMINLER = mapOf(
        "imsak" to R.drawable.kart_zemin_imsak,
        "kusluk" to R.drawable.kart_zemin_kusluk,
        "ogle" to R.drawable.kart_zemin_ogle,
        "ikindi" to R.drawable.kart_zemin_ikindi,
        "aksam" to R.drawable.kart_zemin_aksam,
        "yatsi" to R.drawable.kart_zemin_yatsi,
        "yesil" to R.drawable.kart_zemin_yesil,
        "seri" to R.drawable.kart_zemin_seri,
    )
}
