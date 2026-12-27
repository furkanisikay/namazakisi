package expo.modules.countdownnotification

import android.app.Notification
import android.content.Context
import android.graphics.Paint
import android.graphics.Typeface
import android.os.Build
import android.text.Layout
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
 * Kurulmuş bildirimi GİYDİRİR: başlık, gövde, DÜĞMELER, kanal, kategori ve bayraklar aynen kalır.
 * Bileklik, saat, bilgisayardaki Telefon Bağlantısı ve Samsung Rutinler yalnız bu standart alanları
 * görür; karta konan düğme orada yoktur. Kart çizilemezse bildirim düz hâliyle döner.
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
        val rtl = context.dildeBaglam().resources.configuration.layoutDirection == View.LAYOUT_DIRECTION_RTL
        val sifir = ArayuzDili.rakamSifiri(context)
        val dar = gorunum(context, kart, genis = false, rtl, sifir, sayacTabani)
        val genis = gorunum(context, kart, genis = true, rtl, sifir, sayacTabani)
        Notification.Builder.recoverBuilder(context, bildirim)
            .setStyle(Notification.DecoratedCustomViewStyle())
            .setCustomContentView(dar)
            .setCustomBigContentView(genis)
            .setCustomHeadsUpContentView(dar)
            .apply {
                // Grupsuz bildirimleri sistem tek satırlık düz listeye toplar ve kart görünmez.
                if (bildirim.group == null) setGroup("kart-${kart.gok}-${kart.sekil}")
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
        val hareket = HAREKETLI[kart.sekil]?.let { (duz, ters) -> if (rtl) ters else duz }
        // Hareketli sahne yalnız açık kartta: kapalı satırda oynayan resim dikkat dağıtır.
        if (genis && hareket != null) v.setViewVisibility(hareket, View.VISIBLE)
        else v.setImageViewBitmap(R.id.kart_sahne, KartSahnesi.ciz(context, kart, genis, rtl))
        val olcu = MetinOlcusu(context)
        // Küçük satır kesilmez: önce punto iner, olmazsa ilk parçası ("İkindi") yazılır.
        val ustler = listOf(kart.ust, kart.ustDar).map { rakamlariYerellestir(it, sifir) }
        val ustPuntolari = if (genis) listOf(15f, 13f, 12f, 10.5f) else listOf(12f, 10.5f, 9f)
        val (ust, ustSp) = ustler.flatMap { u -> ustPuntolari.map { u to it } }
            .firstOrNull { (u, sp) -> olcu.satir(u, sp, if (genis) olcu.alanDp - 32 else olcu.darYaziDp, kalin = true) <= 1 }
            ?: (ustler.last() to ustPuntolari.last())
        v.setTextViewText(R.id.kart_ust, ust)
        v.setTextViewTextSize(R.id.kart_ust, TypedValue.COMPLEX_UNIT_SP, ustSp)
        if (sayacTabani != null) {
            v.setViewVisibility(R.id.kart_buyuk, View.GONE)
            v.setViewVisibility(R.id.kart_sayac, View.VISIBLE)
            v.setChronometer(R.id.kart_sayac, sayacTabani, null, true)
            v.setChronometerCountDown(R.id.kart_sayac, true)
        } else {
            val buyuk = rakamlariYerellestir(kart.buyuk, sifir)
            v.setTextViewText(R.id.kart_buyuk, buyuk)
            if (!genis && olcu.satir(buyuk, 14f, olcu.darYaziDp, kalin = true) > 1) {
                // Uzun satır sahnenin önüne taşar (punto 11'e inip kesilmesin), sahne solar.
                v.setInt(R.id.kart_sahne, "setImageAlpha", 90)
                val (bas, son) = olcu.px(12) to olcu.px(36)
                v.setViewPadding(R.id.kart_metin, if (rtl) son else bas, olcu.px(4), if (rtl) bas else son, olcu.px(3))
            }
        }
        if (genis) {
            val serit = kart.sekil in SERITLI
            val alt = when { serit -> SERIT_BOSLUGU; kart.ilerleme != null -> CUBUK_BOSLUGU; else -> ALT_BOSLUK }
            val d = olcu.sigdir(
                if (sayacTabani == null) rakamlariYerellestir(kart.buyuk, sifir) else "",
                rakamlariYerellestir(kart.cumle, sifir),
                rakamlariYerellestir(kart.kunye, sifir),
                serit,
                alt,
            )
            metin(v, R.id.kart_cumle, d.cumle)
            metin(v, R.id.kart_kunye, d.kunye)
            if (sayacTabani == null) v.setTextViewTextSize(R.id.kart_buyuk, TypedValue.COMPLEX_UNIT_SP, d.buyukSp)
            v.setTextViewTextSize(R.id.kart_cumle, TypedValue.COMPLEX_UNIT_SP, d.boy.cumleSp)
            v.setTextViewTextSize(R.id.kart_kunye, TypedValue.COMPLEX_UNIT_SP, d.boy.kunyeSp)
            v.setInt(R.id.kart_cumle, "setMaxLines", d.cumleSatiri)
            v.setViewPadding(R.id.kart_govde, olcu.px(16), olcu.px(14), olcu.px(16), olcu.px(if (serit && !d.serit) ALT_BOSLUK else alt))
            if (serit || d.boy.tamEn) {
                v.setViewPadding(R.id.kart_cumle, 0, 0, 0, 0)
                v.setViewPadding(R.id.kart_kunye, 0, 0, 0, 0)
            }
            if (serit && !d.serit) {
                v.setViewVisibility(R.id.kart_sahne, View.GONE)
            } else if (!serit && d.boy.tamEn) {
                // Uzun söz (ayet, hadis) sahnenin önüne yazılır: sahne solar, zemin koyulaşır.
                v.setInt(R.id.kart_sahne, "setImageAlpha", 90)
                v.setInt(R.id.kart_golge, "setBackgroundResource", R.drawable.kart_karartma)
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

    private fun metin(v: RemoteViews, id: Int, deger: String) {
        v.setTextViewText(id, deger)
        v.setViewVisibility(id, if (deger.isEmpty()) View.GONE else View.VISIBLE)
    }

    /**
     * Açık kartın yükseklik tavanı (dp): en uzun Türkçe kart ~180. Bütün diller buna sığdırılır,
     * yoksa kart gölgeliği kaplar. Büyük yazıda [BUYUK_YAZI_PAYI] kadar uzar.
     */
    private const val BOY_TAVANI = 190
    private const val BUYUK_YAZI_PAYI = 1.21f

    /** Hiçbir düzen sığmazsa son sınır: ötesini sistem satır ortasından keser. */
    private const val KESME_SINIRI = 250

    private const val ALT_BOSLUK = 14
    private const val CUBUK_BOSLUGU = 26

    /** Resmi yazının yanında değil ALTINDA şerit olan şekiller ve şeride bırakılan boşluk (dp). */
    private val SERITLI = setOf("takvim", "bes")
    private const val SERIT_BOSLUGU = 48

    private val HAREKETLI = mapOf(
        "camide" to (R.id.kart_hareket_cami to R.id.kart_hareket_cami_ters),
        "namazda" to (R.id.kart_hareket_namaz to R.id.kart_hareket_namaz_ters),
    )

    private val BUYUK_BOYLARI = floatArrayOf(27f, 24f, 21f, 18f, 16f, 14f, 12f)

    /** Açık kartın yazı düzenleri, ferahtan sıkışığa; tavana sığan ilki seçilir. */
    private class Boy(val tamEn: Boolean, val cumleSp: Float, val kunyeSp: Float, val buyukTavanSp: Float)
    private val BOYLAR = listOf(Boy(false, 14f, 12f, 27f), Boy(true, 13f, 12f, 27f), Boy(true, 12f, 10.5f, 21f), Boy(true, 12f, 10.5f, 18f))

    /** Yalnız büyük yazı ayarında: 11sp orada 14dp'den iri çizilir. */
    private val BUYUK_YAZI_BOYU = Boy(true, 11f, 10f, 18f)

    private class Duzen(val boy: Boy, val buyukSp: Float, val cumle: String, val kunye: String, val cumleSatiri: Int, val serit: Boolean, val sigar: Boolean)

    /** Metin, bildirimin sistemce ayrılan alanına göre CİHAZIN yazı tipi ve punto ayarıyla ölçülür. */
    private class MetinOlcusu(context: Context) {
        private val dm = context.resources.displayMetrics

        /** Kartın genişliği (dp): gölgelik kenarları ve sistemin simge girintisi düşülmüş, ihtiyatlı. */
        val alanDp = (context.resources.configuration.screenWidthDp.coerceIn(320, 480)) - 100

        /** Kapalı kartta yazıya kalan: sistemin açma oku (40) ile sahne ve kenar payı (108) düşülür. */
        val darYaziDp = alanDp - 40 - 108

        fun px(dp: Int): Int = (dp * dm.density).toInt()

        fun satir(metin: String, sp: Float, genislikDp: Int, kalin: Boolean = false): Int =
            yerlesim(metin, sp, genislikDp, kalin)?.lineCount ?: 0

        private val yaziOlcegi = context.resources.configuration.fontScale
        private val tavanDp = (BOY_TAVANI * yaziOlcegi.coerceIn(1f, BUYUK_YAZI_PAYI)).toInt()
        private val boylar = if (yaziOlcegi >= 1.25f) BOYLAR + BUYUK_YAZI_BOYU else BOYLAR

        /**
         * Sırayla denenir: küçülen düzenler, eksilen TAM cümleler, resim şeridinin kalkması,
         * şeritli kartta açıklamanın kalkması.
         * Üç nokta yalnız hiçbiri yetmezse. Boş [buyuk] = geri sayan saat (40sp).
         */
        fun sigdir(buyuk: String, cumle: String, kunye: String, serit: Boolean, alt: Int): Duzen {
            val metinler = KartVerisi.kisaltmalar(cumle, kunye)
            for (seritli in if (serit) listOf(true, false) else listOf(false)) {
                val altDp = if (serit && !seritli) ALT_BOSLUK else alt
                for ((c, k) in metinler) for (boy in boylar) {
                    duzen(boy, buyuk, c, k, serit, seritli, altDp, tavanDp).let { if (it.sigar) return it }
                }
            }
            val (c, k) = metinler.last()
            // Vakitlerin şeridi açıklamadan çok şey anlatır; açıklama bildirimin düz gövdesinde kalır.
            if (serit) for (boy in boylar) duzen(boy, buyuk, c, "", true, true, alt, tavanDp).let { if (it.sigar) return it }
            return duzen(boylar.last(), buyuk, c, k, serit, false, if (serit) ALT_BOSLUK else alt, KESME_SINIRI)
        }

        private fun duzen(boy: Boy, buyuk: String, cumle: String, kunye: String, genisMetin: Boolean, seritli: Boolean, alt: Int, tavan: Int): Duzen {
            val en = alanDp - if (boy.tamEn || genisMetin) 32 else 116
            val buyukler = BUYUK_BOYLARI.filter { it <= boy.buyukTavanSp }
            // Sözcük ortasından bölünen satır sığmış sayılmaz (Tay, Japon gibi boşluksuz yazılar hariç).
            fun sigar(n: Int) = { sp: Float ->
                satir(buyuk, sp, alanDp - 116, kalin = true) <= n &&
                    buyuk.split(' ').all { it.length > 20 || satir(it, sp, alanDp - 116, kalin = true) <= 1 }
            }
            // Tek satır için 21'e kadar inilir; olmuyorsa iki satır (daha iri iki satır kartı uzatır).
            val buyukSp = buyukler.filter { it >= 21f }.firstOrNull(sigar(1)) ?: buyukler.filter { it <= 21f }.firstOrNull(sigar(2)) ?: buyukler.last()
            val cumleY = yerlesim(cumle, boy.cumleSp, en)
            val kunyeY = yerlesim(kunye, boy.kunyeSp, en)
            val sabit = 14 + sp(18f) + 2 + (yerlesim(buyuk, buyukSp, alanDp - 116, true)?.let { dp(it.height) } ?: sp(48f)) +
                (if (kunyeY == null) 0 else 5 + dp(kunyeY.height)) + alt
            val satirlar = cumleY?.lineCount ?: 0
            val satirBoyu = if (cumleY == null) 1 else (dp(cumleY.height) / satirlar).coerceAtLeast(1)
            val sigan = ((tavan - sabit - 5) / satirBoyu).coerceAtLeast(1)
            val yanaSigar = boy.tamEn || genisMetin || (satirlar <= 5 && (kunyeY?.lineCount ?: 0) <= 3)
            return Duzen(boy, buyukSp, cumle, kunye, sigan, seritli, sigar = sabit + 5 + satirlar * satirBoyu <= tavan && yanaSigar)
        }

        private fun dp(px: Int): Int = kotlin.math.ceil(px / dm.density).toInt()
        private fun sp(deger: Float): Int = dp(TypedValue.applyDimension(TypedValue.COMPLEX_UNIT_SP, deger, dm).toInt())

        private fun yerlesim(metin: String, sp: Float, genislikDp: Int, kalin: Boolean = false): StaticLayout? {
            if (metin.isEmpty()) return null
            val boya = TextPaint(Paint.ANTI_ALIAS_FLAG).apply {
                textSize = TypedValue.applyDimension(TypedValue.COMPLEX_UNIT_SP, sp, dm)
                typeface = if (kalin) Typeface.DEFAULT_BOLD else Typeface.DEFAULT
            }
            return StaticLayout.Builder.obtain(metin, 0, metin.length, boya, px(genislikDp))
                .setBreakStrategy(Layout.BREAK_STRATEGY_HIGH_QUALITY)
                // `TextView` gibi: Tamil, Tay gibi yazılar satırı kendi yüksekliğine açar.
                .apply { if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) setUseLineSpacingFromFallbacks(true) }
                .build()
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
