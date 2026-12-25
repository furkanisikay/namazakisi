package com.furkanisikay.namazakisi.widget

import android.app.AlarmManager
import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.content.BroadcastReceiver
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Build
import android.os.PowerManager
import android.util.Log
import android.util.SizeF
import android.view.View
import android.widget.RemoteViews
import com.furkanisikay.namazakisi.AnaEtkinlik
import com.furkanisikay.namazakisi.R
import com.furkanisikay.namazakisi.cekirdek.SeriCizelgesi
import com.furkanisikay.namazakisi.cekirdek.SeriGirisi
import com.furkanisikay.namazakisi.cekirdek.SeriHali
import com.furkanisikay.namazakisi.cekirdek.SeriSimgeHali
import com.furkanisikay.namazakisi.cekirdek.SinirAlarmi
import com.furkanisikay.namazakisi.rakamSifiri
import com.furkanisikay.namazakisi.rakamla

/**
 * Yaşayan seri: seri widget'ı ile uygulama simgesinin tek kapısı. Çizelgeyi JS yazar
 * (`WidgetVeri.seriKaydet`), burası o anki girişi çizer ve sıradaki girişe TEK alarm kurar.
 *
 * SİMGE yalnız ekran KAPALIYKEN değişir (başlatıcı simgeyi yeniden yerleştirirken kişi görmesin,
 * açık uygulama etkilenmesin). Ekran açıkken değişim bekler: süreç yaşıyorsa ekran kapanır kapanmaz
 * uygulanır, yaşamıyorsa alarm [SIMGE_DENEME_MS] sonra yine dener ve yalnız bu bekleyişte cihazı uyandırır. Önce yeni takma ad açılır, sonra eskisi
 * kapanır; tersi, başlatıcının simgeyi ana ekrandan kaldırmasına yol açar.
 */
object SeriGuncelleyici {
    private const val TAG = "SeriGuncelleyici"
    const val EYLEM = "com.furkanisikay.namazakisi.widget.SERI"
    private const val KEY_CIZELGE = "seri_cizelgesi"
    private const val ISTEK_KODU = 0x53455249 // "SERI"
    private const val DERIN_BAGLANTI = "namazakisi://ilerleme"
    private const val PENCERE_MS = 5_000L
    private const val SIMGE_DENEME_MS = 30 * 60_000L
    /** Bundan dar widget'ta 2×2 düzeni. */
    private const val GENIS_ESIK_DP = 240f
    private val NOKTALAR = intArrayOf(
        R.id.seri_nokta_1, R.id.seri_nokta_2, R.id.seri_nokta_3, R.id.seri_nokta_4, R.id.seri_nokta_5,
    )

    /** Çözülemeyen çizelge yazılmaz. */
    fun kaydet(context: Context, ham: String) {
        if (SeriCizelgesi.coz(ham) == null) {
            Log.w(TAG, "Seri cizelgesi cozulemedi; yazilmadi")
            return
        }
        depo(context).edit().putString(KEY_CIZELGE, ham).commit()
        guncelle(context)
    }

    fun guncelle(context: Context) {
        val uygulama = context.applicationContext
        try {
            val cizelge = SeriCizelgesi.coz(depo(uygulama).getString(KEY_CIZELGE, null))
            val simdi = System.currentTimeMillis()
            val giris = simdikiGiris(uygulama, cizelge, simdi)
            val yonetici = AppWidgetManager.getInstance(uygulama)
            for (id in yonetici.getAppWidgetIds(ComponentName(uygulama, SeriWidget::class.java))) {
                yonetici.updateAppWidget(id, gorunum(uygulama, yonetici, id, giris))
            }
            if (cizelge == null) return
            val simgeBekliyor = !simgeyiUygula(uygulama, giris.hal.simge)
            if (simgeBekliyor) ekranKapaninca(uygulama)
            alarmKur(uygulama, SeriCizelgesi.sonrakiMs(cizelge, simdi), simdi, simgeBekliyor)
        } catch (e: Throwable) {
            // Kilitli açılışta depo okunamaz; BOOT_COMPLETED'da yeniden gelinir.
            Log.w(TAG, "Seri guncellenemedi", e)
        }
    }

    /** Çizelge yoksa (uygulama henüz açılmadı) sıfırdan canlı seri çizilir. */
    private fun simdikiGiris(context: Context, cizelge: List<SeriGirisi>?, simdiMs: Long): SeriGirisi =
        cizelge?.let { SeriCizelgesi.simdiki(it, simdiMs) }
            ?: SeriGirisi(0, SeriHali.CANLI, 0, 0, context.getString(R.string.widget_seri_adi), null)

    /** "Ana ekrana ekle" penceresindeki önizleme: kişinin kendi serisi. */
    fun onizleme(context: Context): RemoteViews {
        val cizelge = SeriCizelgesi.coz(depo(context).getString(KEY_CIZELGE, null))
        return duzen(context, R.layout.widget_seri, simdikiGiris(context, cizelge, System.currentTimeMillis()))
    }

    private var ekranDinleyicisi: BroadcastReceiver? = null

    /** ACTION_SCREEN_OFF manifestten dinlenemez; süreç ölürse yerini alarm tutar. */
    @Synchronized
    private fun ekranKapaninca(uygulama: Context) {
        if (ekranDinleyicisi != null) return
        val dinleyici = object : BroadcastReceiver() {
            override fun onReceive(context: Context, intent: Intent) {
                uygulama.unregisterReceiver(this)
                ekranDinleyicisi = null
                guncelle(uygulama)
            }
        }
        uygulama.registerReceiver(dinleyici, IntentFilter(Intent.ACTION_SCREEN_OFF))
        ekranDinleyicisi = dinleyici
    }

    private fun depo(context: Context) =
        context.getSharedPreferences(WidgetVeriDeposu.PREFS_NAME, Context.MODE_PRIVATE)

    // ——— Widget

    private fun gorunum(context: Context, yonetici: AppWidgetManager, id: Int, giris: SeriGirisi): RemoteViews {
        val genis = duzen(context, R.layout.widget_seri, giris)
        val kucuk = duzen(context, R.layout.widget_seri_kucuk, giris)
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            return RemoteViews(mapOf(SizeF(100f, 100f) to kucuk, SizeF(GENIS_ESIK_DP, 100f) to genis))
        }
        val en = yonetici.getAppWidgetOptions(id).getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_WIDTH, 250)
        return if (en < GENIS_ESIK_DP) kucuk else genis
    }

    private fun duzen(context: Context, yerlesim: Int, giris: SeriGirisi): RemoteViews {
        val sifir = context.rakamSifiri()
        val satir = listOfNotNull(giris.satir, giris.altSatir).joinToString("\n")
        return RemoteViews(context.packageName, yerlesim).apply {
            setInt(R.id.seri_kok, "setBackgroundResource", zemin(giris.hal))
            setImageViewResource(R.id.seri_alev, alev(giris.hal))
            val buz = buz(giris.hal)
            setViewVisibility(R.id.seri_buz, if (buz == null) View.GONE else View.VISIBLE)
            if (buz != null) {
                setImageViewResource(R.id.seri_buz, buz)
                setInt(R.id.seri_buz, "setImageAlpha", if (giris.hal == SeriHali.KORUNDU) 180 else 255)
            }
            setTextViewText(R.id.seri_sayi, giris.sayi.toString().rakamla(sifir))
            setTextViewText(R.id.seri_satir, satir.rakamla(sifir))
            NOKTALAR.forEachIndexed { i, nokta ->
                setImageViewResource(nokta, if (i < giris.kilinan) R.drawable.seri_nokta_dolu else R.drawable.seri_nokta_bos)
            }
            setContentDescription(R.id.seri_kok, "${giris.sayi} $satir, ${giris.kilinan}/5")
            setOnClickPendingIntent(R.id.seri_kok, dokunus(context))
        }
    }

    private fun zemin(hal: SeriHali) = when (hal) {
        SeriHali.CANLI, SeriHali.KORUNDU -> R.drawable.seri_zemin_canli
        SeriHali.AKSAM -> R.drawable.seri_zemin_aksam
        SeriHali.BUZLU -> R.drawable.seri_zemin_buzlu
        SeriHali.COZULUYOR -> R.drawable.seri_zemin_cozulen
    }

    private fun alev(hal: SeriHali) = when (hal) {
        SeriHali.BUZLU -> R.drawable.seri_alev_buzlu
        SeriHali.COZULUYOR -> R.drawable.seri_alev_cozulen
        else -> R.drawable.seri_alev
    }

    private fun buz(hal: SeriHali): Int? = when (hal) {
        SeriHali.KORUNDU, SeriHali.BUZLU -> R.drawable.seri_buz_kenar
        SeriHali.COZULUYOR -> R.drawable.seri_buz_ust_kenar
        else -> null
    }

    private fun dokunus(context: Context): PendingIntent = PendingIntent.getActivity(
        context, ISTEK_KODU,
        Intent(Intent.ACTION_VIEW, Uri.parse(DERIN_BAGLANTI))
            .setClass(context, AnaEtkinlik::class.java)
            .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK),
        PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
    )

    // ——— Uygulama simgesi

    /** @return simge istenen hâlde mi (`false`: ekran açık, sonra denenecek). */
    private fun simgeyiUygula(context: Context, hedef: SeriSimgeHali): Boolean {
        val paket = context.packageManager
        fun bilesen(s: SeriSimgeHali) = ComponentName(context.packageName, "com.furkanisikay.namazakisi.${s.takmaAd}")
        fun acikMi(s: SeriSimgeHali): Boolean = when (paket.getComponentEnabledSetting(bilesen(s))) {
            PackageManager.COMPONENT_ENABLED_STATE_ENABLED -> true
            PackageManager.COMPONENT_ENABLED_STATE_DEFAULT -> s == SeriSimgeHali.CANLI
            else -> false
        }
        fun ayarla(s: SeriSimgeHali, acik: Boolean) = paket.setComponentEnabledSetting(
            bilesen(s),
            if (acik) PackageManager.COMPONENT_ENABLED_STATE_ENABLED else PackageManager.COMPONENT_ENABLED_STATE_DISABLED,
            PackageManager.DONT_KILL_APP,
        )

        val fazlalar = SeriSimgeHali.values().filter { it != hedef && acikMi(it) }
        if (acikMi(hedef) && fazlalar.isEmpty()) return true
        if ((context.getSystemService(Context.POWER_SERVICE) as PowerManager).isInteractive) return false
        if (!acikMi(hedef)) ayarla(hedef, true)
        fazlalar.forEach { ayarla(it, false) }
        return true
    }

    // ——— Alarm

    private fun alarmKur(context: Context, sonrakiMs: Long?, simdiMs: Long, simgeBekliyor: Boolean) {
        val alarm = context.getSystemService(Context.ALARM_SERVICE) as AlarmManager
        val niyet = PendingIntent.getBroadcast(
            context, ISTEK_KODU, Intent(context, SeriAlarmAlici::class.java).setAction(EYLEM),
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
        )
        val deneme = if (simgeBekliyor) simdiMs + SIMGE_DENEME_MS else null
        val an = listOfNotNull(sonrakiMs, deneme).minOrNull()
        if (an == null) {
            alarm.cancel(niyet)
            return
        }
        val tamIzin = Build.VERSION.SDK_INT < Build.VERSION_CODES.S || alarm.canScheduleExactAlarms()
        when {
            an == deneme -> alarm.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, an, niyet)
            SinirAlarmi.yontem(Build.VERSION.SDK_INT, tamIzin) == SinirAlarmi.Yontem.TAM ->
                alarm.setExact(AlarmManager.RTC, an, niyet)
            else -> alarm.setWindow(AlarmManager.RTC, an, PENCERE_MS, niyet)
        }
    }
}
