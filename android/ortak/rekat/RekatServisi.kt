package com.furkanisikay.namazakisi.ortak.rekat

import android.app.AlarmManager
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.net.Uri
import android.os.Build
import android.os.IBinder
import android.util.Log
import androidx.core.app.NotificationCompat
import androidx.core.app.ServiceCompat
import androidx.core.content.ContextCompat
import com.google.android.gms.wearable.Wearable

/** Rekât saymanın uygulamaya özgü uçları: telefon ve saat birer nesneyle doldurur. */
interface RekatUygulamasi {
    /** Plandaki cihaz adı: `telefon` | `saat`. */
    val cihaz: String
    val yer: SayacYeri
    val servis: Class<out Service>
    val alici: Class<out BroadcastReceiver>
    val simge: Int

    /** İçinde bulunulan namaz vakti (namaz günü, vakit); güneş ile öğle arasında null. */
    fun aktifVakit(c: Context): Pair<String, String>?
    fun kilindiMi(c: Context, tarih: String, vakit: String): Boolean
    fun kildim(c: Context, tarih: String, vakit: String, baslangicMs: Long)
    fun acilis(c: Context): Intent
    /** Süren bildirime cihaza özgü ek (saatte kadran simgesi). */
    fun susle(c: Context, b: NotificationCompat.Builder, metin: String, no: Int) = Unit
    fun durumDegisti(c: Context) = Unit

    /** Kişi şu an camide ve orada sayılması gereken bir vakit var (yalnız telefonda). */
    fun cami(c: Context): CamiOturumu? = null
    /** "Camidesiniz" bildirimi: sayaç kendi bildirimini açmaz, onu ön plan bildirimi yapar. Camide değilse null. */
    fun camiBildirimi(c: Context): Pair<Int, Notification>? = null
}

/** Camideki izleme: [bitis] Camideyim'in en uzun süresidir, asıl son camiden çıkıştır. */
class CamiOturumu(val tarih: String, val vakit: String, val bitis: Long)

/** Camide sayılanın çıkışı bekleyen sonucu. */
data class CamiSonucu(val tarih: String, val vakit: String, val rekat: Int, val tam: Boolean, val baslangic: Long) {
    fun metne() = "$tarih|$vakit|$rekat|$tam|$baslangic"

    companion object {
        fun coz(ham: String?): CamiSonucu? {
            val d = ham?.split('|')?.takeIf { it.size == 5 } ?: return null
            return CamiSonucu(d[0], d[1], d[2].toIntOrNull() ?: return null, d[3] == "true", d[4].toLongOrNull() ?: return null)
        }
    }
}

/** Ekrana ve kutuya yansıyan anlık durum. */
data class RekatDurumu(
    val otomatik: Boolean,
    val tarih: String,
    val vakit: String,
    val sayiyor: Boolean,
    val rekat: Int,
    val beklenen: Int,
    val farz: Boolean,
)

/** Eksik ya da fazla sayılan (kişi istediyse her) namaz: bildirimde ve telefonun sayfasında sorulur. */
data class RekatSorusu(val rekat: Int, val tarih: String, val vakit: String, val an: Long, /** Sayım tamdı, kişi sorulmasını istedi. */ val tam: Boolean = false) {
    fun metne() = "$rekat|$tarih|$vakit|$an|$tam"

    companion object {
        fun coz(ham: String?): RekatSorusu? {
            val d = ham?.split('|')?.takeIf { it.size == 5 } ?: return null
            return RekatSorusu(d[0].toIntOrNull() ?: return null, d[1], d[2], d[3].toLongOrNull() ?: return null, d[4] == "true")
        }
    }
}

/** Plan, açılmış pencere ve öbür cihazın durumu. */
object RekatDeposu {
    private const val PLAN = "plan"
    private const val SON_ACILAN = "son_acilan"
    private const val ES_BITIS = "es_bitis"
    private const val SORU = "soru"
    private const val CAMI_SONUC = "cami_sonuc"
    private const val CAMI_KAPALI = "cami_kapali"
    private const val ES_EN_UZUN_MS = 60 * 60_000L
    internal const val SORU_OMRU_MS = 3 * 60 * 60_000L

    private fun p(c: Context) = c.getSharedPreferences("namazakisi_rekat", Context.MODE_PRIVATE)
    fun plan(c: Context): RekatPlani? = RekatPlani.coz(p(c).getString(PLAN, null))
    fun planYaz(c: Context, json: String?) { if (json != p(c).getString(PLAN, null)) p(c).edit().putString(PLAN, json).commit() }
    /** Cihaz saati geri alındıysa ileride kalan kayıt sıradaki pencereleri kapatmasın. */
    fun sonAcilan(c: Context): Long {
        val son = p(c).getLong(SON_ACILAN, 0)
        if (son <= System.currentTimeMillis() + 60_000) return son
        p(c).edit().remove(SON_ACILAN).commit()
        return 0
    }
    fun acildi(c: Context, baslangic: Long) { p(c).edit().putLong(SON_ACILAN, baslangic).commit() }
    /** Cevap bekleyen soru; bildirimle birlikte eskir. Kalıcıdır: süreç ölünce bildirime dokunan onu bulmalı. */
    fun soru(c: Context): RekatSorusu? =
        RekatSorusu.coz(p(c).getString(SORU, null))?.takeIf { System.currentTimeMillis() - it.an in 0 until SORU_OMRU_MS }
    fun soruYaz(c: Context, s: RekatSorusu?) { p(c).edit().putString(SORU, s?.metne()).commit() }
    /** Diskte durur: çıkış dakikalar sonradır, süreç o arada ölebilir. */
    fun camiSonuc(c: Context): CamiSonucu? = CamiSonucu.coz(p(c).getString(CAMI_SONUC, null))
    fun camiSonucYaz(c: Context, s: CamiSonucu?) { p(c).edit().putString(CAMI_SONUC, s?.metne()).commit() }
    /** Kişi bu vakitte camide saymayı kapattı; yeniden girse de başlamaz. */
    fun camiKapat(c: Context, tarih: String, vakit: String) { p(c).edit().putString(CAMI_KAPALI, "$tarih|$vakit").commit() }
    /** Bu vakitte kendiliğinden başlamasın: camide kapatıldı ya da sayıldı, işareti çıkışı bekliyor. */
    fun camideBitti(c: Context, tarih: String, vakit: String): Boolean =
        p(c).getString(CAMI_KAPALI, null) == "$tarih|$vakit" || camiSonuc(c)?.let { it.tam && it.tarih == tarih && it.vakit == vakit } == true
    fun esSayiyorMu(c: Context) = System.currentTimeMillis() < p(c).getLong(ES_BITIS, 0)
    fun esYaz(c: Context, sayiyor: Boolean) {
        p(c).edit().putLong(ES_BITIS, if (sayiyor) System.currentTimeMillis() + ES_EN_UZUN_MS else 0).commit()
    }
}

/** Telefon ile saat birbirine yalnız "saymaya başladım / bitirdim" der: ikisi birden saymaz. */
object RekatEsi {
    const val BASLADI = "/namazakisi/rekat/basladi"
    const val BITTI = "/namazakisi/rekat/bitti"

    fun haberVer(c: Context, yol: String) {
        try {
            Wearable.getNodeClient(c).connectedNodes.addOnSuccessListener { d ->
                d.forEach { Wearable.getMessageClient(c).sendMessage(it.id, yol, ByteArray(0)) }
            }
        } catch (e: Throwable) {
            // Play Hizmetleri yoksa eşli saat de yoktur.
            Log.i("Rekat", "Es cihaza haber verilemedi", e)
        }
    }

    /** @return ileti rekât saymaya aitse true. */
    fun geldi(c: Context, yol: String): Boolean {
        if (yol != BASLADI && yol != BITTI) return false
        RekatDeposu.esYaz(c, yol == BASLADI)
        if (yol == BASLADI) RekatServisi.etkin?.durdur(esBasladi = true)
        return true
    }
}

/** Kendiliğinden izleme: her an yalnız SIRADAKİ pencerenin alarmı kuruludur. */
object RekatAlarmi {
    const val AC = "com.furkanisikay.namazakisi.REKAT_AC"
    const val CAMI = "com.furkanisikay.namazakisi.REKAT_CAMI"
    const val PENCERE_BITTI = "com.furkanisikay.namazakisi.REKAT_PENCERE_BITTI"

    fun kur(c: Context, u: RekatUygulamasi) {
        val am = c.getSystemService(Context.ALARM_SERVICE) as? AlarmManager ?: return
        val pi = PendingIntent.getBroadcast(c, 0, Intent(c, u.alici).setAction(AC), PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
        val simdi = System.currentTimeMillis()
        val p = if (RekatOlcer.destekleniyorMu(c)) RekatDeposu.plan(c)?.siradaki(u.cihaz, simdi, RekatDeposu.sonAcilan(c)) else null
        if (p == null) { am.cancel(pi); return }
        // Tam alarm şart: yalnız o, arka planda ön plan servisi başlatma hakkı verir.
        alarm(am, maxOf(p.baslangic, simdi + 1_000), pi)
    }

    /** Camiye girildi: arka planda ön plan servisi açma hakkı tam alarmdadır, hemen çalan bir tane kurulur. */
    fun cami(c: Context, u: RekatUygulamasi) {
        val am = c.getSystemService(Context.ALARM_SERVICE) as? AlarmManager ?: return
        alarm(am, System.currentTimeMillis() + 1_000, PendingIntent.getBroadcast(c, 0, Intent(c, u.alici).setAction(CAMI), PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE))
    }

    fun pencereSonu(c: Context, u: RekatUygulamasi, ms: Long) {
        val am = c.getSystemService(Context.ALARM_SERVICE) as? AlarmManager ?: return
        alarm(am, ms, PendingIntent.getBroadcast(c, 0, Intent(c, u.alici).setAction(PENCERE_BITTI), PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE))
    }

    private fun alarm(am: AlarmManager, ms: Long, pi: PendingIntent) {
        try {
            if (Build.VERSION.SDK_INT < Build.VERSION_CODES.S || am.canScheduleExactAlarms()) am.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, ms, pi)
            else am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, ms, pi)
        } catch (e: Exception) {
            Log.w("Rekat", "Alarm kurulamadi", e)
        }
    }
}

/**
 * Sayım sürdükçe açık kalan ön plan servisi (`health`). Uygulamadaki TEK ön plan servisidir:
 * kilitli telefonda kesintisiz hareket ölçmenin başka izinli yolu yoktur. Namaz bitince, telefon
 * cepten çıkınca ya da süre dolunca kendini kapatır.
 */
abstract class RekatServisi(private val u: RekatUygulamasi) : Service() {
    private var olcer: RekatOlcer? = null
    private lateinit var oturum: RekatOturumu
    private lateinit var plan: RekatPlani
    private var otomatik = false
    private var tarih = ""
    private var vakit = ""
    private var haberVerildi = false
    private var sonMs = 0L
    /** Camideki izleme: işaret çıkışta verilir, bildirim "Camidesiniz"dir. */
    var cami = false
        private set
    private var tamSayisi = 0
    private var yarimSayisi = 0
    private var kapaniyor = false

    override fun onBind(i: Intent?): IBinder? = null

    override fun onStartCommand(i: Intent?, bayrak: Int, no: Int): Int {
        val camide = i?.action == RekatAlarmi.CAMI
        val oto = camide || i?.action == RekatAlarmi.AC
        // Süren sayım ikinci kez başlatılmaz; elle başlatma ve cami, bekleyen izlemenin yerine geçer.
        if (olcer != null && ((oto && !(camide && !cami)) || !otomatik || durum?.sayiyor == true)) return START_NOT_STICKY
        olcer?.kapat()
        olcer = null
        if (!oto) soruyuKapat(this)
        val p = RekatDeposu.plan(this)
        val t = i?.getStringExtra(EK_TARIH) ?: ""
        val v = i?.getStringExtra(EK_VAKIT) ?: ""
        val bolumler = (if (camide) p?.camideBolumler(t, v) else p?.bolumler(t, v)).orEmpty()
        val camidendi = cami
        plan = p ?: RekatPlani.coz("{}")!!
        otomatik = oto; tarih = t; vakit = v; haberVerildi = false
        cami = camide; tamSayisi = 0; yarimSayisi = 0; kapaniyor = false
        etkin = this
        if (!oneCik() || bolumler.isEmpty()) { kapat(); return START_NOT_STICKY }
        if (camidendi && !camide) camiBildirimiYenile()
        sonMs = i?.getLongExtra(EK_SON, 0) ?: 0
        olc(bolumler, baslamisOlabilir = camide)
        yenile()
        if (oto) RekatAlarmi.pencereSonu(this, u, sonMs + 1_000) else haberVer()
        return START_NOT_STICKY
    }

    private fun olc(bolumler: List<NamazBolumu>, baslamisOlabilir: Boolean) {
        oturum = RekatOturumu(
            bolumler, u.yer, otomatik = otomatik, yalnizYanilinca = plan.yanilinca(vakit),
            yakinlikVar = u.yer == SayacYeri.CEP && RekatOlcer.yakinlikVarMi(this),
            izlemeSuresi = if (otomatik) maxOf(60.0, (sonMs - System.currentTimeMillis()) / 1000.0) else 40 * 60.0,
            baslamisOlabilir = baslamisOlabilir,
        )
        olcer = RekatOlcer(this, oturum, u.yer, plan.guc, ::geldi).also { it.basla() }
    }

    /** Ölçüm iş parçacığında koşar. */
    private fun geldi(c: OturumCiktisi) {
        if (cami) camideYaz(c)
        else if (c.farzTamam && !u.kilindiMi(this, tarih, vakit)) {
            if (plan.sor) sor(tam = true)
            else u.kildim(this, tarih, vakit, baslangicMs())
        }
        // Tesbihattaki kişi "Kıldım"ı sonra görür; sünnetler sürüyorsa sayım devam eder.
        val son = c.son
        if (son == null) {
            if (otomatik && !oturum.sayiyor && u.kilindiMi(this, tarih, vakit)) { kapat(); return }
            haberVer()
            yenile()
            return
        }
        if (cami && camideSurer(son)) {
            olcer?.kapat()
            olc(plan.camideBolumler(tarih, vakit), baslamisOlabilir = false)
            yenile()
            return
        }
        if (!cami && (son == OturumSonu.YARIM || son == OturumSonu.FAZLA) && !u.kilindiMi(this, tarih, vakit)) sor(tam = false)
        kapat()
    }

    private fun baslangicMs() = System.currentTimeMillis() - ((oturum.sure - oturum.farzBaslangic) * 1000).toLong()

    /** Camide sonuç çıkışa saklanır: farz sanılan ilk sünnet vakti namazdan önce işaretlemesin. Tam sayım yarımı ezer. */
    private fun camideYaz(c: OturumCiktisi) {
        val eskiTam = RekatDeposu.camiSonuc(this)?.let { it.tam && it.tarih == tarih && it.vakit == vakit } == true
        if (c.farzTamam) {
            // İkinci tam sayım farzın kendisidir; başlangıcı ondan alınır.
            RekatDeposu.camiSonucYaz(this, CamiSonucu(tarih, vakit, plan.farzRekati(tarih, vakit), true, baslangicMs()))
        } else if (!eskiTam && (c.son == OturumSonu.YARIM || c.son == OturumSonu.FAZLA)) {
            RekatDeposu.camiSonucYaz(this, CamiSonucu(tarih, vakit, oturum.rekat, false, 0))
        }
    }

    /**
     * Sayım bitti ama kişi hâlâ camide: yeniden beklenir mi? Yalnız farz seçiliyken ilk sayılan, farzdan
     * önceki sünnet olabilir (akşamda öncesinde sünnet yok). Yarım kalanda da birkaç kez yeniden denenir.
     */
    private fun camideSurer(son: OturumSonu): Boolean = when {
        kapaniyor || u.camiBildirimi(this) == null || u.kilindiMi(this, tarih, vakit) -> false
        son == OturumSonu.TAMAM -> plan.camideBolumler(tarih, vakit).size == 1 && vakit != "aksam" && tamSayisi++ == 0
        else -> yarimSayisi++ < 3
    }

    private fun camiBildirimiYenile() { u.camiBildirimi(this)?.let { (no, b) -> bildirimler(this)?.notify(no, b) } }

    private fun haberVer() {
        if (haberVerildi || (otomatik && !oturum.sayiyor)) return
        haberVerildi = true
        RekatEsi.haberVer(this, RekatEsi.BASLADI)
    }

    /** Kişi durdurdu ya da öbür cihaz saymaya başladı: soru sorulmaz. */
    fun durdur(esBasladi: Boolean = false) {
        olcer?.calistir {
            kapaniyor = true
            if (cami && !esBasladi) RekatDeposu.camiKapat(this, tarih, vakit)
            val c = oturum.bitir()
            if (esBasladi) haberVerildi = false
            geldi(c.copy(son = OturumSonu.BOS, farzTamam = c.farzTamam && !esBasladi))
        }
    }

    /** Camiden çıkıldı: eldeki sonuç yazılır, servis kapanır, sonra [yap]. */
    fun camidenCikildi(yap: () -> Unit) {
        val o = olcer ?: return yap()
        o.calistir {
            kapaniyor = true
            geldi(oturum.bitir().let { it.copy(son = it.son ?: OturumSonu.BOS) })
            yap()
        }
    }

    fun pencereBitti() { olcer?.sureyiIslet() }

    /** Plan değişti: bekleyen izlemenin vakti kılındıysa ya da kapatıldıysa beklemeye gerek kalmaz. */
    fun planDegisti() {
        olcer?.calistir {
            if (otomatik && !oturum.sayiyor && ((if (cami) u.cami(this) == null else RekatDeposu.plan(this)?.bekler(u.cihaz, tarih, vakit) != true) || u.kilindiMi(this, tarih, vakit))) kapat()
        }
    }

    private fun kapat() {
        olcer?.kapat()
        olcer = null
        if (haberVerildi) RekatEsi.haberVer(this, RekatEsi.BITTI)
        haberVerildi = false
        if (etkin === this) { etkin = null; durum = null; u.durumDegisti(this) }
        val camideKaliyor = cami && u.camiBildirimi(this) != null
        cami = false
        // Hâlâ camideyse bildirim yerinde kalır, yalnız sayma sözü ve düğmesi kalkar.
        ServiceCompat.stopForeground(this, if (camideKaliyor) ServiceCompat.STOP_FOREGROUND_DETACH else ServiceCompat.STOP_FOREGROUND_REMOVE)
        if (camideKaliyor) camiBildirimiYenile()
        stopSelf()
        RekatAlarmi.kur(this, u)
    }

    override fun onDestroy() {
        olcer?.kapat()
        olcer = null
        if (etkin === this) { etkin = null; durum = null; u.durumDegisti(this) }
        super.onDestroy()
    }

    private fun yenile() {
        durum = RekatDurumu(otomatik, tarih, vakit, oturum.sayiyor, oturum.rekat, oturum.beklenen, oturum.farzda)
        u.durumDegisti(this)
        // Camideki bildirim sayıyı yazmaz, ön plana çıkarken bir kez kurulur.
        if (!cami) bildirimler(this)?.notify(NO_SUREN, surenBildirim())
    }

    private fun oneCik(): Boolean = try {
        kanal(this, plan)
        val tur = if (Build.VERSION.SDK_INT >= 34) ServiceInfo.FOREGROUND_SERVICE_TYPE_HEALTH else 0
        val (no, b) = (if (cami) u.camiBildirimi(this) else null) ?: (NO_SUREN to surenBildirim())
        ServiceCompat.startForeground(this, no, b, tur)
        true
    } catch (e: Exception) {
        Log.w("Rekat", "On plan servisi acilamadi", e)
        false
    }

    private fun surenBildirim(): Notification {
        val sayiyor = olcer != null && oturum.sayiyor
        val metin = if (sayiyor) plan.sayimMetni(vakit, oturum.rekat, oturum.beklenen, oturum.farzda) else plan.metin(if (otomatik) "bekliyor" else if (u.yer == SayacYeri.CEP) "cebe" else "tekbir", vakit)
        val b = NotificationCompat.Builder(this, KANAL)
            .setSmallIcon(u.simge)
            .setContentTitle(plan.metin("baslik", vakit))
            .setContentText(metin)
            .setContentIntent(PendingIntent.getActivity(this, NO_SUREN, u.acilis(this), PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE))
            .addAction(0, plan.metin("durdur"), yayin(this, u, DURDUR, "", ""))
            .setOngoing(true).setOnlyAlertOnce(true).setSilent(true).setShowWhen(false).setLocalOnly(true)
            .setCategory(NotificationCompat.CATEGORY_WORKOUT)
        u.susle(this, b, metin, NO_SUREN)
        return b.build()
    }

    private fun sor(tam: Boolean) {
        val n = if (tam) plan.farzRekati(tarih, vakit) else oturum.rekat
        RekatDeposu.soruYaz(this, RekatSorusu(n, tarih, vakit, System.currentTimeMillis(), tam))
        val metin = plan.metin(if (tam) "sorTamam" else "sor")
        val b = NotificationCompat.Builder(this, KANAL)
            .setSmallIcon(u.simge)
            .setContentTitle(plan.metin("soru", vakit, n))
            .setContentText(metin)
            .setStyle(NotificationCompat.BigTextStyle().bigText(metin))
            .setContentIntent(PendingIntent.getActivity(this, NO_SORU, u.acilis(this), PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE))
            .addAction(0, plan.metin("kildim"), yayin(this, u, KILDIM, tarih, vakit))
            .setAutoCancel(true).setSilent(true).setLocalOnly(true)
            .setTimeoutAfter(RekatDeposu.SORU_OMRU_MS)
        bildirimler(this)?.notify(NO_SORU, b.build())
    }

    companion object {
        /** Aynı süreçte en çok bir sayım vardır. */
        @Volatile var etkin: RekatServisi? = null
            private set
        @Volatile var durum: RekatDurumu? = null
            private set

        fun soruyuKapat(c: Context) {
            RekatDeposu.soruYaz(c, null)
            bildirimler(c)?.cancel(NO_SORU)
        }

        const val DURDUR = "com.furkanisikay.namazakisi.REKAT_DURDUR"
        const val KILDIM = "com.furkanisikay.namazakisi.REKAT_KILDIM"
        const val EK_TARIH = "tarih"
        const val EK_VAKIT = "vakit"
        private const val EK_SON = "son"
        private const val KANAL = "rekat_sayma"
        private const val NO_SUREN = 7_311
        private const val NO_SORU = 7_312

        /** @return başlatılabildiyse true; vakit yoksa ya da algılayıcı eksikse false. */
        fun elleBaslat(c: Context, u: RekatUygulamasi): Boolean {
            if (!RekatOlcer.destekleniyorMu(c)) return false
            val (t, v) = u.aktifVakit(c) ?: return false
            return baslat(c, Intent(c, u.servis).putExtra(EK_TARIH, t).putExtra(EK_VAKIT, v))
        }

        internal fun pencereyiAc(c: Context, u: RekatUygulamasi) {
            val p = RekatDeposu.plan(c)?.siradaki(u.cihaz, System.currentTimeMillis(), RekatDeposu.sonAcilan(c)) ?: return
            if (p.baslangic > System.currentTimeMillis() + 60_000) { RekatAlarmi.kur(c, u); return }
            RekatDeposu.acildi(c, p.baslangic)
            if (!u.kilindiMi(c, p.tarih, p.vakit) && !RekatDeposu.esSayiyorMu(c) && !RekatDeposu.camideBitti(c, p.tarih, p.vakit)) {
                baslat(c, Intent(c, u.servis).setAction(RekatAlarmi.AC).putExtra(EK_TARIH, p.tarih).putExtra(EK_VAKIT, p.vakit).putExtra(EK_SON, p.bitis))
            }
            RekatAlarmi.kur(c, u)
        }

        internal fun camideAc(c: Context, u: RekatUygulamasi) {
            val o = u.cami(c) ?: return
            baslat(c, Intent(c, u.servis).setAction(RekatAlarmi.CAMI).putExtra(EK_TARIH, o.tarih).putExtra(EK_VAKIT, o.vakit).putExtra(EK_SON, o.bitis))
        }

        /** "Saymayı kapat": süren bildirimdeki "Durdur" ile aynı yayın. */
        fun durdurNiyeti(c: Context, u: RekatUygulamasi): PendingIntent = yayin(c, u, DURDUR, "", "")

        private fun baslat(c: Context, i: Intent): Boolean = try {
            ContextCompat.startForegroundService(c, i)
            true
        } catch (e: Exception) {
            Log.w("Rekat", "Sayim baslatilamadi", e)
            false
        }

        private fun bildirimler(c: Context) = c.getSystemService(Context.NOTIFICATION_SERVICE) as? NotificationManager

        private fun kanal(c: Context, plan: RekatPlani) {
            if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return
            bildirimler(c)?.createNotificationChannel(
                NotificationChannel(KANAL, plan.metin("baslik").ifEmpty { "Namaz" }, NotificationManager.IMPORTANCE_LOW).apply {
                    setSound(null, null); enableVibration(false); setShowBadge(false)
                },
            )
        }

        private fun yayin(c: Context, u: RekatUygulamasi, eylem: String, tarih: String, vakit: String): PendingIntent =
            PendingIntent.getBroadcast(
                c, 0,
                Intent(c, u.alici).setAction(eylem).setData(Uri.parse("namazakisi-rekat://$tarih/$vakit"))
                    .putExtra(EK_TARIH, tarih).putExtra(EK_VAKIT, vakit),
                PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
            )
    }
}

/** Pencere alarmları, bildirim düğmeleri ve yeniden başlatma. Dışa kapalıdır. */
abstract class RekatAlici(private val u: RekatUygulamasi) : BroadcastReceiver() {
    override fun onReceive(c: Context, i: Intent) {
        when (i.action) {
            RekatAlarmi.AC -> RekatServisi.pencereyiAc(c, u)
            RekatAlarmi.CAMI -> RekatServisi.camideAc(c, u)
            RekatAlarmi.PENCERE_BITTI -> RekatServisi.etkin?.pencereBitti()
            RekatServisi.DURDUR -> RekatServisi.etkin?.durdur()
            RekatServisi.KILDIM -> {
                RekatServisi.soruyuKapat(c)
                u.kildim(c, i.getStringExtra(RekatServisi.EK_TARIH) ?: return, i.getStringExtra(RekatServisi.EK_VAKIT) ?: return, 0)
                u.durumDegisti(c)
            }
            else -> RekatAlarmi.kur(c, u)
        }
    }
}
