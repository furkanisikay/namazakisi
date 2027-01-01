package com.furkanisikay.namazakisi.rekat

import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.os.Build
import android.service.quicksettings.Tile
import android.service.quicksettings.TileService
import com.facebook.react.ReactApplication
import com.facebook.react.ReactPackage
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.NativeModule
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.bridge.WritableMap
import com.facebook.react.uimanager.ViewManager
import com.furkanisikay.namazakisi.MainActivity
import com.furkanisikay.namazakisi.R
import com.furkanisikay.namazakisi.cekirdek.BildirimKildimKurallari
import com.furkanisikay.namazakisi.cekirdek.KildimKuyruguKurallari
import com.furkanisikay.namazakisi.cekirdek.VakitKodlari
import com.furkanisikay.namazakisi.dildeBaglam
import com.furkanisikay.namazakisi.kildim.KildimKuyrugu
import com.furkanisikay.namazakisi.kildim.KildimOnayBildirimi
import com.furkanisikay.namazakisi.ortak.rekat.CamiOturumu
import com.furkanisikay.namazakisi.ortak.rekat.RekatAlarmi
import com.furkanisikay.namazakisi.ortak.rekat.RekatAlici
import com.furkanisikay.namazakisi.ortak.rekat.RekatDeposu
import com.furkanisikay.namazakisi.ortak.rekat.RekatDurumu
import com.furkanisikay.namazakisi.ortak.rekat.RekatOlcer
import com.furkanisikay.namazakisi.ortak.rekat.RekatServisi
import com.furkanisikay.namazakisi.ortak.rekat.RekatUygulamasi
import com.furkanisikay.namazakisi.ortak.rekat.SayacYeri
import com.furkanisikay.namazakisi.ortak.rekat.TitresimGucu
import com.furkanisikay.namazakisi.widget.WidgetGuncelleyici
import com.furkanisikay.namazakisi.widget.WidgetVeriDeposu

/** Rekât saymanın telefon ucu. Vakit ve kılınmışlık widget ile AYNI depodan okunur. */
object RekatTelefon : RekatUygulamasi {
    const val OLAY_ADI = "RekatDurumu"

    override val cihaz = "telefon"
    override val yer = SayacYeri.CEP
    override val servis = RekatTelefonServisi::class.java
    override val alici = RekatTelefonAlicisi::class.java
    override val simge = R.drawable.ic_rekat

    /** Sayılıp işaretlenen son vakit ve anı: telefon cepten çıkınca sayfa sonucu gösterir. */
    @Volatile private var kabul: Triple<Long, String, String>? = null

    override fun aktifVakit(c: Context): Pair<String, String>? {
        val d = WidgetVeriDeposu.anlik(c).durum
        val aktif = d.aktif?.takeIf { d.bitisMs != null } ?: return null
        return VakitKodlari.kuyrukVakti(aktif.kod)?.let { aktif.tarih to it }
    }

    override fun kilindiMi(c: Context, tarih: String, vakit: String): Boolean =
        "${tarih}_$vakit" in KildimKuyrugu.bekleyenKimlikler(c) ||
            VakitKodlari.widgetKodu(vakit) in WidgetVeriDeposu.kilinanlar(c)[tarih].orEmpty()

    override fun kildim(c: Context, tarih: String, vakit: String, baslangicMs: Long) {
        if (isaretle(c, tarih, vakit, baslangicMs)) KildimOnayBildirimi.goster(c, BildirimKildimKurallari.Vakit(tarih, vakit))
    }

    fun isaretle(c: Context, tarih: String, vakit: String, baslangicMs: Long): Boolean {
        if (!KildimKuyrugu.ekle(c, tarih, vakit, KildimKuyruguKurallari.KAYNAK_REKAT_TELEFON, baslangic = baslangicMs)) return false
        kabul = Triple(System.currentTimeMillis(), tarih, vakit)
        WidgetGuncelleyici.tumunuGuncelle(c)
        KildimKuyrugu.jsUyandir(c)
        return true
    }

    override fun cami(c: Context): CamiOturumu? = RekatCamide.oturum(c)
    override fun camiBildirimi(c: Context) = RekatCamide.bildirim(c)

    /** Kişi soruyu cevapladı ya da işareti geri aldı. */
    fun sonucuKaldir(c: Context) {
        kabul = null
        RekatServisi.soruyuKapat(c)
        durumDegisti(c)
    }

    override fun acilis(c: Context): Intent =
        Intent(c, MainActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP)

    override fun durumDegisti(c: Context) {
        try {
            TileService.requestListeningState(c, ComponentName(c, RekatKutusuServisi::class.java))
        } catch (_: Exception) {
            // Kutu eklenmemiş.
        }
        try {
            (c.applicationContext as? ReactApplication)?.reactHost?.currentReactContext?.emitDeviceEvent(OLAY_ADI, yuk(c))
        } catch (_: Throwable) {
            // Ekran kapalı; açılınca `durum` ile okur.
        }
    }

    /** Sayfaya giden yük: süren sayım, cevap bekleyen soru ya da son yarım saatte sayılan vakit. */
    fun yuk(c: Context): WritableMap = Arguments.createMap().apply {
        putMap("durum", haritala(RekatServisi.durum))
        RekatDeposu.soru(c)?.takeIf { !kilindiMi(c, it.tarih, it.vakit) }?.let {
            putMap("soru", Arguments.createMap().apply { putInt("rekat", it.rekat); putString("tarih", it.tarih); putString("vakit", it.vakit); putBoolean("tam", it.tam) })
        }
        kabul?.takeIf { System.currentTimeMillis() - it.first < 1_800_000 }?.let { (_, tarih, vakit) ->
            putMap("kabul", Arguments.createMap().apply {
                putString("tarih", tarih)
                putString("vakit", vakit)
                putInt("rekat", RekatDeposu.plan(c)?.farzRekati(tarih, vakit) ?: 0)
            })
        }
    }

    private fun haritala(d: RekatDurumu?): WritableMap? = d?.let {
        Arguments.createMap().apply {
            putBoolean("otomatik", it.otomatik)
            putString("tarih", it.tarih)
            putString("vakit", it.vakit)
            putBoolean("sayiyor", it.sayiyor)
            putInt("rekat", it.rekat)
            putInt("beklenen", it.beklenen)
            putBoolean("farz", it.farz)
        }
    }
}

class RekatTelefonServisi : RekatServisi(RekatTelefon)

class RekatTelefonAlicisi : RekatAlici(RekatTelefon) {
    override fun onReceive(c: Context, i: Intent) {
        if (i.action == RekatCamide.GERI_AL) RekatCamide.geriAl(c, i) else super.onReceive(c, i)
    }
}

/** Hızlı ayarlar kutusu: tek dokunuşla saymaya başlar, ikinci dokunuş durdurur. */
class RekatKutusuServisi : TileService() {
    override fun onStartListening() = ciz()

    override fun onClick() {
        val e = RekatServisi.etkin
        // Kendiliğinden bekleyen izleme varken dokunuş "şimdi başla" demektir.
        if (e != null && RekatServisi.durum?.let { !it.otomatik || it.sayiyor } == true) e.durdur() else RekatServisi.elleBaslat(this, RekatTelefon)
    }

    private fun ciz() {
        val k = qsTile ?: return
        val d = RekatServisi.durum
        val plan = RekatDeposu.plan(this)
        k.label = dildeBaglam().getString(R.string.kutu_rekat_etiket)
        if (Build.VERSION.SDK_INT >= 29) {
            k.subtitle = when {
                d == null || plan == null -> null
                d.sayiyor -> plan.sayimMetni(d.vakit, d.rekat, d.beklenen, d.farz)
                else -> plan.metin("bekliyor", d.vakit)
            }
        }
        k.state = when {
            d != null -> Tile.STATE_ACTIVE
            plan == null || !RekatOlcer.destekleniyorMu(this) || RekatTelefon.aktifVakit(this) == null -> Tile.STATE_UNAVAILABLE
            else -> Tile.STATE_INACTIVE
        }
        k.updateTile()
    }
}

/** JS adı: `NativeModules.RekatSayimi` (`src/domain/services/RekatServisi.ts`). */
class RekatModulu(private val rc: ReactApplicationContext) : ReactContextBaseJavaModule(rc) {
    override fun getName() = "RekatSayimi"

    /** Algılayıcı var mı, telefonun cepte olduğu bilinebiliyor mu? */
    @ReactMethod
    fun yetenek(p: Promise) = p.resolve(
        Arguments.createMap().apply {
            putBoolean("sayar", RekatOlcer.destekleniyorMu(rc))
            putBoolean("yakinlik", RekatOlcer.yakinlikVarMi(rc))
        },
    )

    @ReactMethod
    fun planYaz(json: String, p: Promise) {
        RekatDeposu.planYaz(rc, json)
        RekatServisi.etkin?.planDegisti()
        RekatAlarmi.kur(rc, RekatTelefon)
        // Seçim camideyken açıldıysa hemen beklemeye başlar.
        RekatCamide.baslat(rc)
        p.resolve(null)
    }

    @ReactMethod
    fun basla(p: Promise) = p.resolve(RekatServisi.elleBaslat(rc, RekatTelefon))

    @ReactMethod
    fun durdur(p: Promise) {
        RekatServisi.etkin?.durdur()
        p.resolve(null)
    }

    @ReactMethod
    fun durum(p: Promise) = p.resolve(RekatTelefon.yuk(rc))

    @ReactMethod
    fun soruyuKapat(p: Promise) {
        RekatTelefon.sonucuKaldir(rc)
        p.resolve(null)
    }

    /** Ayar ekranı: seçilen titreşimi bir kez hissettirir. */
    @ReactMethod
    fun dene(titresim: Double, guc: String, p: Promise) {
        RekatOlcer.titret(rc, titresim.toInt(), TitresimGucu.coz(guc))
        p.resolve(null)
    }

    @ReactMethod fun addListener(ad: String) = Unit
    @ReactMethod fun removeListeners(n: Double) = Unit
}

class RekatPackage : ReactPackage {
    override fun createNativeModules(rc: ReactApplicationContext): List<NativeModule> = listOf(RekatModulu(rc))
    override fun createViewManagers(rc: ReactApplicationContext): List<ViewManager<*, *>> = emptyList()
}
