package com.furkanisikay.namazakisi.widget

import android.app.AlarmManager
import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.content.BroadcastReceiver
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.content.res.Configuration
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.Canvas
import android.graphics.Paint
import android.graphics.Path
import android.graphics.PorterDuff
import android.graphics.PorterDuffXfermode
import android.graphics.RectF
import android.graphics.Typeface
import android.os.Build
import android.os.SystemClock
import android.util.Log
import android.view.View
import android.widget.RemoteViews
import com.furkanisikay.namazakisi.R
import com.furkanisikay.namazakisi.arayuzDili
import com.furkanisikay.namazakisi.cekirdek.DunyaBoyu
import com.furkanisikay.namazakisi.cekirdek.DunyaCizimi
import com.furkanisikay.namazakisi.cekirdek.DunyaHali
import com.furkanisikay.namazakisi.cekirdek.DunyaKarari
import com.furkanisikay.namazakisi.cekirdek.DunyaMetni
import com.furkanisikay.namazakisi.cekirdek.DunyaVerisi
import com.furkanisikay.namazakisi.cekirdek.KildimDurumu
import com.furkanisikay.namazakisi.cekirdek.KilitEkraniKarari
import com.furkanisikay.namazakisi.cekirdek.VakitCizelgesi
import com.furkanisikay.namazakisi.cekirdek.VakitKodlari
import com.furkanisikay.namazakisi.cekirdek.saatMetni
import com.furkanisikay.namazakisi.cekirdek.kildimKimligi
import com.furkanisikay.namazakisi.dildeBaglam
import com.furkanisikay.namazakisi.kildim.KildimKuyrugu
import com.furkanisikay.namazakisi.rakamSifiri
import java.nio.ByteBuffer
import java.util.concurrent.ConcurrentHashMap
import java.util.concurrent.Executors
import kotlin.math.hypot
import kotlin.math.max
import kotlin.math.roundToInt

/** Dünya kutuları: vaktin ışığı doğudan size gelir. Dört boy, dört ayrı sağlayıcı. */
class DunyaSeritWidget : NamazWidgetSaglayicisi()
class DunyaKucukWidget : NamazWidgetSaglayicisi()
class DunyaGenisWidget : NamazWidgetSaglayicisi()
class DunyaBuyukWidget : NamazWidgetSaglayicisi()

/**
 * Dünya kutularının çizicisi. Yazı ve sayaç HEMEN kısmi güncellemeyle yazılır (eski resim durur);
 * resim [DunyaKutusuAlici] içinde arka planda çizilir (telefonda bir saniyeyi bulabilir).
 */
object DunyaKutusuGuncelleyici {
    private const val TAG = "DunyaKutusu"
    private const val AZAMI_PX = 720f
    private const val DK = 60_000L

    private class Boy(val cizim: DunyaBoyu, val duzen: Int, val altSeritDp: Int = 0)

    private val BOYLAR = mapOf(
        DunyaSeritWidget::class.java.name to Boy(DunyaBoyu.SERIT, R.layout.widget_dunya_serit),
        DunyaKucukWidget::class.java.name to Boy(DunyaBoyu.KUCUK, R.layout.widget_dunya_kucuk),
        DunyaGenisWidget::class.java.name to Boy(DunyaBoyu.GENIS, R.layout.widget_dunya_genis),
        DunyaBuyukWidget::class.java.name to Boy(DunyaBoyu.BUYUK, R.layout.widget_dunya_buyuk, altSeritDp = 84),
    )

    /** Kutudaki resmin anahtarı; aynıysa yeniden çizilmez. Süreç ölünce unutulur, o zaman bir kez fazla çizilir. */
    private val cizilen = ConcurrentHashMap<Int, List<Any?>>()

    /** @return `false`: bu kutu dünya kutusu değil. */
    fun guncelle(context: Context, yonetici: AppWidgetManager, id: Int, anlik: WidgetVeriDeposu.Anlik): Boolean {
        val boy = boy(yonetici, id) ?: return false
        val veri = WidgetVeriDeposu.dunya(context)
        val hal = hal(anlik, veri)
        val yazi = yazi(context, yonetici, id, boy, anlik, veri, hal)
        val anahtar = anahtar(context, yonetici, id, boy, anlik, veri, hal)
        if (anahtar == null) {
            cizilen.remove(id)
            yonetici.updateAppWidget(id, yazi)
        } else {
            // Henüz tam çizilmemiş kutuda kısmi güncelleme yok sayılır; az sonra gelen resim yazıyı da taşır.
            yonetici.partiallyUpdateAppWidget(id, yazi)
            if (cizilen[id] != anahtar) context.sendBroadcast(DunyaKutusuAlici.niyet(context))
        }
        return true
    }

    /** Arka plan iş parçacığında: resmi eskiyen kutuları çizer, ışığın sonraki adımını kurar. */
    fun resimleriCiz(context: Context) {
        val yonetici = AppWidgetManager.getInstance(context)
        val idler = BOYLAR.keys.flatMap { yonetici.getAppWidgetIds(ComponentName(context, it)).toList() }
        if (idler.isEmpty()) return
        for (id in idler) try {
            resmiCiz(context, yonetici, id)
        } catch (e: Throwable) {
            Log.e(TAG, "Dunya cizilemedi: id=$id", e)
            // Hiç çizilmemiş kutuda seçicinin örnek saati kalmasın: yazı resimsiz de tam gider.
            if (!cizilen.containsKey(id)) yalnizYazi(context, yonetici, id)
        }
        // Işık yürüsün diye tek, yaklaşık ve UYANDIRMAYAN alarm; vakit sınırı kendi alarmıyla gelir.
        // Kutu kaldırılınca son alarm yukarıda döner, zincir kendiliğinden biter.
        (context.getSystemService(Context.ALARM_SERVICE) as AlarmManager).setWindow(
            AlarmManager.RTC, System.currentTimeMillis() + DunyaKarari.YENILEME_DK * DK, 10 * DK,
            PendingIntent.getBroadcast(
                context, 0, DunyaKutusuAlici.niyet(context), PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
            ),
        )
    }

    private fun yalnizYazi(context: Context, yonetici: AppWidgetManager, id: Int) {
        val boy = boy(yonetici, id) ?: return
        val anlik = WidgetVeriDeposu.anlik(context)
        val veri = WidgetVeriDeposu.dunya(context)
        yonetici.updateAppWidget(id, yazi(context, yonetici, id, boy, anlik, veri, hal(anlik, veri)))
    }

    private fun resmiCiz(context: Context, yonetici: AppWidgetManager, id: Int) {
        val boy = boy(yonetici, id) ?: return
        val anlik = WidgetVeriDeposu.anlik(context)
        val veri = WidgetVeriDeposu.dunya(context) ?: return
        val hal = hal(anlik, veri) ?: return
        val anahtar = anahtar(context, yonetici, id, boy, anlik, veri, hal)
        if (cizilen[id] == anahtar) return
        val (enDp, boyDp) = olcu(context, yonetici, id, boy)
        val resim = resim(context, boy, enDp, boyDp, anlik, veri, hal)
        // Çizim sürerken vakit ya da "Kıldım" değişmiş olabilir: yazı taze okunur.
        val taze = WidgetVeriDeposu.anlik(context)
        val v = yazi(context, yonetici, id, boy, taze, veri, hal(taze, veri))
        v.setImageViewBitmap(R.id.widget_dunya_resim, resim)
        yonetici.updateAppWidget(id, v)
        cizilen[id] = anahtar ?: return
    }

    private fun resim(
        context: Context, boy: Boy, enDp: Float, boyDp: Float,
        anlik: WidgetVeriDeposu.Anlik, veri: DunyaVerisi, hal: DunyaHali,
    ): Bitmap {
        val olcek = minOf(context.resources.displayMetrics.density, AZAMI_PX / max(enDp, boyDp))
        val en = (enDp * olcek).roundToInt()
        val yukseklik = (boyDp * olcek).roundToInt()
        val cizim = DunyaCizimi(boy.cizim, en, yukseklik, veri, hal, anlik.simdiMs)
        val resim = Bitmap.createBitmap(cizim.ciz(karolar(context)), en, yukseklik, Bitmap.Config.ARGB_8888)
            .copy(Bitmap.Config.ARGB_8888, true)
        isaretle(Canvas(resim), cizim, boy.cizim, veri, hal, olcek)
        // API 31 öncesinde başlatıcı kutunun köşesini kesmez.
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.S) koseleriKes(resim, 24 * olcek)
        return resim
    }

    /** Henüz eklenmemiş kutunun bugünkü hâli ([KutuOnizleme]). Arka plan iş parçacığında çağrılır. */
    fun onizleme(context: Context, saglayici: Class<*>): RemoteViews {
        val boy = BOYLAR.getValue(saglayici.name)
        val yonetici = AppWidgetManager.getInstance(context)
        val id = AppWidgetManager.INVALID_APPWIDGET_ID
        val anlik = WidgetVeriDeposu.anlik(context)
        val veri = WidgetVeriDeposu.dunya(context)
        val hal = hal(anlik, veri)
        val v = yazi(context, yonetici, id, boy, anlik, veri, hal)
        if (veri != null && hal != null) {
            val (enDp, boyDp) = olcu(context, yonetici, id, boy)
            v.setImageViewBitmap(R.id.widget_dunya_resim, resim(context, boy, enDp, boyDp, anlik, veri, hal))
        }
        return v
    }

    private fun boy(yonetici: AppWidgetManager, id: Int): Boy? = BOYLAR[yonetici.getAppWidgetInfo(id)?.provider?.className]

    private fun hal(a: WidgetVeriDeposu.Anlik, veri: DunyaVerisi?): DunyaHali? =
        // Kuyruktaki dokunuş kutuda bitmiştir (iPhone gibi).
        DunyaKarari.hal(a.vakitler, a.simdiMs, veri) { a.kildim == KildimDurumu.KILINDI || a.kildim == KildimDurumu.BEKLIYOR }

    /**
     * Resmin göründüğü alan (dp). Telefonda DAİMA dikey ölçü: yenileme telefon yan çevrikken
     * (video, oyun) gelirse yatay çizilen resim dik ana ekranda yanlardan kırpılırdı.
     */
    private fun olcu(context: Context, yonetici: AppWidgetManager, id: Int, boy: Boy): Pair<Float, Float> {
        val s = yonetici.getAppWidgetOptions(id)
        val ekran = context.resources.configuration
        val yatay = ekran.smallestScreenWidthDp >= 600 && ekran.orientation == Configuration.ORIENTATION_LANDSCAPE
        val en = s.getInt(if (yatay) AppWidgetManager.OPTION_APPWIDGET_MAX_WIDTH else AppWidgetManager.OPTION_APPWIDGET_MIN_WIDTH)
        val yukseklik = s.getInt(if (yatay) AppWidgetManager.OPTION_APPWIDGET_MIN_HEIGHT else AppWidgetManager.OPTION_APPWIDGET_MAX_HEIGHT)
        if (en <= 0 || yukseklik <= boy.altSeritDp) {
            return when (boy.cizim) {
                DunyaBoyu.SERIT -> 360f to 80f
                DunyaBoyu.KUCUK -> 170f to 170f
                DunyaBoyu.GENIS -> 360f to 172f
                DunyaBoyu.BUYUK -> 360f to 282f
            }
        }
        return en.toFloat() to (yukseklik - boy.altSeritDp).toFloat()
    }

    private fun anahtar(
        context: Context, yonetici: AppWidgetManager, id: Int, boy: Boy,
        a: WidgetVeriDeposu.Anlik, veri: DunyaVerisi?, hal: DunyaHali?,
    ): List<Any?>? {
        if (veri == null || hal == null) return null
        return listOf(olcu(context, yonetici, id, boy), veri, hal.isik, hal.sehir, a.simdiMs / (10 * DK))
    }

    private fun yazi(
        context: Context, yonetici: AppWidgetManager, id: Int, boy: Boy,
        a: WidgetVeriDeposu.Anlik, veri: DunyaVerisi?, hal: DunyaHali?,
    ): RemoteViews {
        val v = RemoteViews(context.packageName, boy.duzen)
        val dm = WidgetGuncelleyici.DilMetni(context.dildeBaglam(), context.arayuzDili(), context.rakamSifiri())
        val uygulamaAc = WidgetGuncelleyici.uygulamayiAcan(context)
        if (uygulamaAc != null) v.setOnClickPendingIntent(R.id.widget_kok, uygulamaAc)
        fun metin(kod: String): DunyaMetni = veri?.metin?.get(kod) ?: VakitKodlari.gorunenAd(kod, dm.dil).let {
            DunyaMetni(it, it, it, dm.s(R.string.widget_dugme_kildim), dm.s(R.string.widget_dugme_kilindi))
        }

        val ust = when {
            hal == null -> dm.s(R.string.widget_uygulamayi_acin)
            hal.kilinacak != null -> metin(hal.kilinacak.kod).icin
            else -> metin(hal.hedef.kod).kalan
        }
        v.setTextViewText(R.id.widget_vakit_adi, ust)
        v.setViewVisibility(R.id.widget_kalan, if (hal == null) View.INVISIBLE else View.VISIBLE)
        if (hal != null) {
            v.setChronometer(R.id.widget_kalan, SystemClock.elapsedRealtime() + (hal.hedef.ms - System.currentTimeMillis()), null, true)
            v.setChronometerCountDown(R.id.widget_kalan, true)
        }
        val saat = hal?.let { dm.r(saatMetni(it.hedef.ms)) } ?: ""
        val hedefAd = hal?.let { metin(it.hedef.kod).ad } ?: ""
        v.setTextViewText(R.id.widget_bitis, if (boy.cizim == DunyaBoyu.SERIT) saat else "$hedefAd $saat".trim())
        // Sayaç ekran okuyucuda saniye saniye konuşmasın: kutu tek cümledir.
        v.setContentDescription(R.id.widget_kok, "$ust, $hedefAd $saat")
        if (boy.cizim == DunyaBoyu.GENIS || boy.cizim == DunyaBoyu.BUYUK) kildimiYaz(context, yonetici, id, v, veri, hal, ::metin)
        if (boy.cizim == DunyaBoyu.BUYUK) satirlariYaz(context, v, a, hal, ::metin, dm)
        return v
    }

    private fun kildimiYaz(
        context: Context, yonetici: AppWidgetManager, id: Int, v: RemoteViews,
        veri: DunyaVerisi?, hal: DunyaHali?, metin: (String) -> DunyaMetni,
    ) {
        val kilit = KilitEkraniKarari.saltOkunurMu(
            yonetici.getAppWidgetOptions(id).getInt(AppWidgetManager.OPTION_APPWIDGET_HOST_CATEGORY, 0), false,
        )
        val niyet = hal?.kilinacak?.takeIf { !kilit }?.let { WidgetGuncelleyici.kildimNiyeti(context, it.tarih, it.kod) }
        v.setViewVisibility(R.id.widget_kildim, if (niyet == null) View.GONE else View.VISIBLE)
        if (niyet != null) {
            v.setTextViewText(R.id.widget_kildim, metin(hal.kilinacak!!.kod).kildim)
            v.setOnClickPendingIntent(R.id.widget_kildim, niyet)
        }
        val kilinan = hal?.kilinan
        v.setViewVisibility(R.id.widget_dunya_kilindi, if (kilinan == null) View.GONE else View.VISIBLE)
        if (kilinan != null) {
            v.setTextViewText(R.id.widget_dunya_kilindi_ad, metin(kilinan.kod).kilindi)
            v.setTextViewText(R.id.widget_dunya_dua, veri?.dua ?: "")
        }
    }

    private fun satirlariYaz(
        context: Context, v: RemoteViews, a: WidgetVeriDeposu.Anlik, hal: DunyaHali?,
        metin: (String) -> DunyaMetni, dm: WidgetGuncelleyici.DilMetni,
    ) {
        val gun = VakitCizelgesi.gosterilecekGun(a.durum)
        val vakitler = if (gun == null) emptyList() else VakitCizelgesi.gunVakitleri(a.vakitler, gun)
        val kilinan = a.kilinanlar[gun].orEmpty()
        val bekleyen = KildimKuyrugu.bekleyenKimlikler(context)
        val secili = hal?.kilinacak ?: hal?.hedef
        for ((kod, idler) in WidgetGuncelleyici.SATIRLAR) {
            val (satir, adId, saatId, isaretId) = idler.toList()
            val giris = vakitler.firstOrNull { it.kod == kod }
            val buSecili = giris != null && giris == secili
            val renk = context.getColor(if (buSecili) R.color.widget_dunya_vurgu_ustu else R.color.widget_dunya_metin)
            v.setTextViewText(adId, metin(kod).ad)
            v.setTextViewText(saatId, if (giris != null) dm.r(saatMetni(giris.ms)) else "--:--")
            v.setTextColor(adId, renk)
            v.setTextColor(saatId, renk)
            v.setInt(satir, "setBackgroundResource", if (buSecili) R.drawable.widget_dunya_aktif else 0)
            // Dokunuş kuyrukta beklerken vakit çıkmış olabilir: satır yine de kılındı der.
            val adi = VakitKodlari.kuyrukVakti(kod)
            val kilindi = kod in kilinan || (gun != null && adi != null && kildimKimligi(gun, adi) in bekleyen)
            v.setTextViewText(isaretId, dm.s(R.string.widget_dugme_kilindi))
            v.setViewVisibility(isaretId, if (kilindi) View.VISIBLE else View.GONE)
        }
    }

    /** Dünya resminin dilimleri: 16 uzunluk (büyük uçlu), ardından 16 WebP. */
    private fun karolar(context: Context): (Int) -> IntArray? {
        val ham = context.resources.openRawResource(R.raw.dunya_karolari).use { it.readBytes() }
        val uzunluk = ByteBuffer.wrap(ham).asIntBuffer().let { b -> IntArray(DunyaCizimi.KARO_SAYISI) { b.get(it) } }
        return { i ->
            val bas = 4 * uzunluk.size + uzunluk.take(i).sum()
            BitmapFactory.decodeByteArray(ham, bas, uzunluk[i])?.let { b ->
                IntArray(b.width * b.height).also { b.getPixels(it, 0, b.width, 0, 0, b.width, b.height); b.recycle() }
            }
        }
    }

    /** "Siz" ve ışığın vardığı şehir. Küçük kutuda ve şeritte ad yazılmaz. */
    private fun isaretle(t: Canvas, c: DunyaCizimi, boy: DunyaBoyu, veri: DunyaVerisi, hal: DunyaHali, px: Float) {
        val adli = boy == DunyaBoyu.GENIS || boy == DunyaBoyu.BUYUK
        val boya = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            textSize = 13.5f * px
            typeface = Typeface.create(Typeface.DEFAULT, Typeface.BOLD)
            strokeJoin = Paint.Join.ROUND
        }
        fun koy(yer: Pair<Float, Float>, ad: String, nokta: Int, yaziRengi: Int, saga: Boolean) {
            val (x, y) = yer
            if (x < 8 * px || x > t.width - 8 * px || y > t.height - 8 * px) return
            fun iki(kalinlik: Float, renk: Int, ciz: () -> Unit) {
                boya.style = Paint.Style.STROKE; boya.strokeWidth = kalinlik * px; boya.color = 0xFF03060F.toInt(); ciz()
                boya.style = Paint.Style.FILL; boya.color = renk; ciz()
            }
            iki(1.8f, nokta) { t.drawCircle(x, y, 4.6f * px, boya) }
            if (!adli) return
            val en = boya.measureText(ad)
            val sigmaz = saga && x + en + 14 * px > t.width
            val sol = if (sigmaz) t.width - 10 * px - en else if (saga) x + 9 * px else x - 9 * px - en
            iki(4f, yaziRengi) { t.drawText(ad, sol, y + (if (sigmaz) 20f else 4.6f) * px, boya) }
        }
        val ben = c.yer(veri.enlem, veri.boylam)
        val sehir = hal.sehir
        val dogu = sehir != null && DunyaKarari.doguda(sehir, veri)
        val o = sehir?.let { c.yer(it.enlem, it.boylam) }
        if (sehir != null && o != null && (ben == null || hypot(o.first - ben.first, o.second - ben.second) > 18 * px)) {
            koy(o, "${veri.metin.getValue(hal.isik.kod).ad} ${sehir.ad}", 0xFFFFE2A6.toInt(), 0xFFFFE2A6.toInt(), dogu)
        }
        if (ben != null) koy(ben, veri.siz, 0xFF7EE787.toInt(), 0xFFFFFFFF.toInt(), sehir != null && !dogu)
    }

    private fun koseleriKes(resim: Bitmap, r: Float) {
        val yol = Path().apply {
            addRoundRect(RectF(0f, 0f, resim.width.toFloat(), resim.height.toFloat()), r, r, Path.Direction.CW)
            fillType = Path.FillType.INVERSE_WINDING
        }
        Canvas(resim).drawPath(yol, Paint(Paint.ANTI_ALIAS_FLAG).apply { xfermode = PorterDuffXfermode(PorterDuff.Mode.CLEAR) })
    }
}

/** Dünya resmini çizdiren alıcı (`exported=false`): çizim uzun sürebildiği için `goAsync` ile tek iş parçacığında. */
class DunyaKutusuAlici : BroadcastReceiver() {

    override fun onReceive(context: Context, intent: Intent) {
        val sonuc = goAsync()
        val uygulama = context.applicationContext
        IS.execute {
            try {
                DunyaKutusuGuncelleyici.resimleriCiz(uygulama)
            } catch (e: Throwable) {
                Log.e("DunyaKutusu", "Dunya kutulari cizilemedi", e)
            } finally {
                sonuc.finish()
            }
        }
    }

    companion object {
        private val IS = Executors.newSingleThreadExecutor()

        fun niyet(context: Context) = Intent(context, DunyaKutusuAlici::class.java)
    }
}
