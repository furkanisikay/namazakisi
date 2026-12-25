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
 * Kurulmuş bildirimi GİYDİRİR: başlık, gövde, kanal, kategori ve bayraklar aynen kalır
 * (bileklik, saat ve Samsung Rutinler standart başlığı/gövdeyi okur). Düğmeler kartın İÇİNE
 * taşınır (aynı `PendingIntent`), saate `WearableExtender` ile gider. Kart çizilemezse bildirim
 * eski düz hâliyle, kendi düğmeleriyle döner — uyarı asla kaybolmaz.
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
        val eylemler = bildirim.actions.orEmpty().toList()
        val kildim = m.getString(R.string.countdown_eylem_kildim)
        val genis = gorunum(context, kart, genis = true, rtl, sifir, sayacTabani, eylemler, kildim)
        Notification.Builder.recoverBuilder(context, bildirim)
            .setStyle(Notification.DecoratedCustomViewStyle())
            .setCustomContentView(dar)
            .setCustomBigContentView(genis)
            .setCustomHeadsUpContentView(if (eylemler.isEmpty()) dar else ustte(context, kart, gorunum(context, kart, genis = false, rtl, sifir, sayacTabani), eylemler, kildim, rtl))
            .apply {
                if (eylemler.isNotEmpty()) {
                    setActions()
                    extend(Notification.WearableExtender(bildirim).clearActions().addActions(eylemler))
                }
                // Grupsuz bildirimleri sistem tek satırlık düz listeye toplar ve kart görünmez.
                if (bildirim.group == null) setGroup("kart-${kart.gok}-${kart.sekil}")
                if (kart.omurDk > 0 && Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) setTimeoutAfter(kart.omurDk * 60_000L)
            }
            .build()
            // `setActions()` boş listeyi bildirime YAZMAZ: silinmezse sistem düğmeleri kartın altında yineler.
            .apply { if (eylemler.isNotEmpty()) actions = null }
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
        eylemler: List<Notification.Action> = emptyList(),
        kildim: String = "",
    ): RemoteViews {
        val v = RemoteViews(context.packageName, if (genis) R.layout.kart_genis else R.layout.kart_dar)
        v.setImageViewResource(R.id.kart_zemin, ZEMINLER[kart.gok] ?: R.drawable.kart_zemin_yesil)
        v.setImageViewResource(R.id.kart_golge, if (rtl) R.drawable.kart_golge_ters else R.drawable.kart_golge)
        val hareket = HAREKETLI[kart.sekil]
        // Hareketli sahne yalnız açık kartta: kapalı satırda oynayan resim dikkat dağıtır.
        if (genis && hareket != null) v.setViewVisibility(hareket, View.VISIBLE)
        else v.setImageViewBitmap(R.id.kart_sahne, KartSahnesi.ciz(context, kart, genis, rtl))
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
            if (!genis && olcu.satir(buyuk, 14f, olcu.alanDp - 108, kalin = true) > 1) {
                // Uzun satır sahnenin önüne taşar (punto 11'e inip kesilmesin), sahne solar.
                v.setInt(R.id.kart_sahne, "setImageAlpha", 90)
                val (bas, son) = olcu.px(12) to olcu.px(36)
                v.setViewPadding(R.id.kart_metin, if (rtl) son else bas, olcu.px(4), if (rtl) bas else son, olcu.px(3))
            }
        }
        if (genis) {
            val cumle = rakamlariYerellestir(kart.cumle, sifir)
            val kunye = rakamlariYerellestir(kart.kunye, sifir)
            metin(v, R.id.kart_cumle, cumle)
            metin(v, R.id.kart_kunye, kunye)
            val serit = kart.sekil in SERITLI
            val d = olcu.sigdir(if (sayacTabani == null) rakamlariYerellestir(kart.buyuk, sifir) else "", cumle, kunye, serit, BOY_TAVANI - if (eylemler.isEmpty()) 0 else DUGME_BOYU)
            if (sayacTabani == null) v.setTextViewTextSize(R.id.kart_buyuk, TypedValue.COMPLEX_UNIT_SP, d.buyukSp)
            v.setTextViewTextSize(R.id.kart_cumle, TypedValue.COMPLEX_UNIT_SP, d.boy.cumleSp)
            v.setTextViewTextSize(R.id.kart_kunye, TypedValue.COMPLEX_UNIT_SP, d.boy.kunyeSp)
            v.setInt(R.id.kart_cumle, "setMaxLines", d.cumleSatiri)
            if (serit || d.boy.tamEn) {
                v.setViewPadding(R.id.kart_cumle, 0, 0, 0, 0)
                v.setViewPadding(R.id.kart_kunye, 0, 0, 0, 0)
            }
            if (serit) {
                val yan = olcu.px(16)
                v.setViewPadding(R.id.kart_govde, yan, olcu.px(14), yan, olcu.px(SERIT_BOSLUGU))
            } else if (d.boy.tamEn) {
                // Uzun söz (ayet, hadis) sahnenin önüne yazılır: sahne solar, zemin koyulaşır.
                v.setInt(R.id.kart_sahne, "setImageAlpha", 90)
                v.setInt(R.id.kart_golge, "setBackgroundResource", R.drawable.kart_karartma)
            }
            dugmeler(v, eylemler, kildim)
            if (eylemler.isNotEmpty() && !serit && kart.ilerleme == null) {
                // Altta çubuk yoksa düğme satırı kenara yaklaşır.
                v.setViewPadding(R.id.kart_govde, olcu.px(16), olcu.px(14), olcu.px(16), olcu.px(10))
            }
            kart.ilerleme?.let {
                v.setViewVisibility(R.id.kart_cubuk, View.VISIBLE)
                v.setProgressBar(R.id.kart_cubuk, 100, ((1 - it) * 100).toInt(), false)
            }
        }
        return yonlu(context, v, rtl)
    }

    /** SystemUI düzeni CİHAZ dilinin yönünde şişirir; uygulama dilinin yönü sarmalayıcıdan gelir. */
    private fun yonlu(context: Context, v: RemoteViews, rtl: Boolean): RemoteViews =
        RemoteViews(context.packageName, if (rtl) R.layout.kart_rtl else R.layout.kart_ltr).apply { addView(R.id.kart_yon, v) }

    /** [dar] yalnız buraya ait olmalı: `addView` onu çocuğa çevirir, başka yerde de kullanılırsa sistem bildirimi okuyamaz ve uygulama ÇÖKER. */
    private fun ustte(context: Context, kart: KartVerisi, dar: RemoteViews, eylemler: List<Notification.Action>, kildim: String, rtl: Boolean): RemoteViews {
        val v = RemoteViews(context.packageName, R.layout.kart_ustte)
        v.setImageViewResource(R.id.kart_zemin, ZEMINLER[kart.gok] ?: R.drawable.kart_zemin_yesil)
        v.addView(R.id.kart_dar, dar)
        dugmeler(v, eylemler, kildim)
        return yonlu(context, v, rtl)
    }

    private fun dugmeler(v: RemoteViews, eylemler: List<Notification.Action>, kildim: String) {
        if (eylemler.isEmpty()) return
        v.setViewVisibility(R.id.kart_dugmeler, View.VISIBLE)
        val (ana, obur) = eylemler.partition { it.title?.toString() == kildim }
        (ana.take(1).map { R.id.kart_dugme_kildim to it } + DUGMELER.zip(ana.drop(1) + obur)).forEach { (id, eylem) ->
            v.setTextViewText(id, eylem.title)
            v.setViewVisibility(id, View.VISIBLE)
            v.setOnClickPendingIntent(id, eylem.actionIntent)
        }
    }

    private fun metin(v: RemoteViews, id: Int, deger: String) {
        v.setTextViewText(id, deger)
        v.setViewVisibility(id, if (deger.isEmpty()) View.GONE else View.VISIBLE)
    }

    /**
     * Sistemin açık karta bıraktığı yükseklik (dp): bunu aşan satır ortasından KESİLİR
     * (ölçülen ~288).
     */
    private const val BOY_TAVANI = 280

    /** Kart içindeki düğme satırı (44dp + üst boşluk). Android en çok üç eylem taşır. */
    private const val DUGME_BOYU = 50
    private val DUGMELER = listOf(R.id.kart_dugme_1, R.id.kart_dugme_2, R.id.kart_dugme_3)

    /** Resmi yazının yanında değil ALTINDA şerit olan şekiller ve şeride bırakılan boşluk (dp). */
    private val SERITLI = setOf("takvim", "bes")
    private const val SERIT_BOSLUGU = 48

    private val HAREKETLI = mapOf("camide" to R.id.kart_hareket_cami, "namazda" to R.id.kart_hareket_namaz)

    private val BUYUK_BOYLARI = floatArrayOf(27f, 24f, 21f, 18f, 16f)

    /** Açık kartın yazı düzenleri, ferahtan sıkışığa; tavana sığan ilki seçilir. */
    private class Boy(val tamEn: Boolean, val cumleSp: Float, val kunyeSp: Float, val buyukTavanSp: Float)
    private val BOYLAR = listOf(Boy(false, 14f, 12f, 27f), Boy(true, 13f, 12f, 27f), Boy(true, 12f, 10.5f, 21f), Boy(true, 11f, 10f, 18f))

    private class Duzen(val boy: Boy, val buyukSp: Float, val cumleSatiri: Int)

    /** Metin, bildirimin sistemce ayrılan alanına göre CİHAZIN yazı tipi ve punto ayarıyla ölçülür. */
    private class MetinOlcusu(context: Context) {
        private val dm = context.resources.displayMetrics

        /** Kartın genişliği (dp): gölgelik kenarları ve sistemin simge girintisi düşülmüş, ihtiyatlı. */
        val alanDp = (context.resources.configuration.screenWidthDp.coerceIn(320, 480)) - 100

        fun px(dp: Int): Int = (dp * dm.density).toInt()

        fun satir(metin: String, sp: Float, genislikDp: Int, kalin: Boolean = false): Int =
            yerlesim(metin, sp, genislikDp, kalin)?.lineCount ?: 0

        /** Boş [buyuk] = geri sayan saat (40sp). */
        fun sigdir(buyuk: String, cumle: String, kunye: String, serit: Boolean, tavanDp: Int): Duzen {
            var son: Duzen? = null
            for (boy in BOYLAR) {
                val en = alanDp - if (boy.tamEn || serit) 32 else 116
                val boylar = BUYUK_BOYLARI.filter { it <= boy.buyukTavanSp }
                fun sigar(n: Int) = { sp: Float -> satir(buyuk, sp, alanDp - 116, kalin = true) <= n }
                // Tek satır için 21'e kadar inilir; olmuyorsa iki satır.
                val buyukSp = boylar.filter { it >= 21f }.firstOrNull(sigar(1)) ?: boylar.firstOrNull(sigar(2)) ?: boylar.last()
                val cumleY = yerlesim(cumle, boy.cumleSp, en)
                val kunyeY = yerlesim(kunye, boy.kunyeSp, en)
                val sabit = 14 + sp(18f) + 2 + (yerlesim(buyuk, buyukSp, alanDp - 116, true)?.let { dp(it.height) } ?: sp(48f)) +
                    (if (kunyeY == null) 0 else 5 + dp(kunyeY.height)) + if (serit) SERIT_BOSLUGU else 26
                val satirlar = cumleY?.lineCount ?: 0
                val satirBoyu = if (cumleY == null) 1 else (dp(cumleY.height) / satirlar).coerceAtLeast(1)
                val sigan = ((tavanDp - sabit - 5) / satirBoyu).coerceAtLeast(1)
                son = Duzen(boy, buyukSp, sigan)
                val yanaSigar = boy.tamEn || serit || (satirlar <= 5 && (kunyeY?.lineCount ?: 0) <= 3)
                if (satirlar <= sigan && yanaSigar) return son
            }
            return son!!
        }

        private fun dp(px: Int): Int = kotlin.math.ceil(px / dm.density).toInt()
        private fun sp(deger: Float): Int = dp(TypedValue.applyDimension(TypedValue.COMPLEX_UNIT_SP, deger, dm).toInt())

        private fun yerlesim(metin: String, sp: Float, genislikDp: Int, kalin: Boolean = false): StaticLayout? {
            if (metin.isEmpty()) return null
            val boya = TextPaint(Paint.ANTI_ALIAS_FLAG).apply {
                textSize = TypedValue.applyDimension(TypedValue.COMPLEX_UNIT_SP, sp, dm)
                typeface = if (kalin) Typeface.DEFAULT_BOLD else Typeface.DEFAULT
            }
            return StaticLayout.Builder.obtain(metin, 0, metin.length, boya, px(genislikDp)).build()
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
