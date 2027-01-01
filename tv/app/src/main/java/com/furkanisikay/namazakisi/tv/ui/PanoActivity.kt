package com.furkanisikay.namazakisi.tv.ui

import android.app.PictureInPictureParams
import android.content.ActivityNotFoundException
import android.content.Intent
import android.content.pm.ApplicationInfo
import android.content.pm.PackageManager
import android.content.res.Configuration
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.provider.Settings
import android.util.Rational
import android.view.WindowManager
import android.widget.Toast
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.key
import androidx.compose.runtime.mutableLongStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.res.stringResource
import com.furkanisikay.namazakisi.tv.R
import com.furkanisikay.namazakisi.tv.cekirdek.An
import com.furkanisikay.namazakisi.tv.cekirdek.Birlikte
import com.furkanisikay.namazakisi.tv.cekirdek.EzanSecimi
import com.furkanisikay.namazakisi.tv.cekirdek.Il
import com.furkanisikay.namazakisi.tv.cekirdek.OzelGunler
import com.furkanisikay.namazakisi.tv.cekirdek.PanoDurumu
import com.furkanisikay.namazakisi.tv.cekirdek.PanoHesabi
import com.furkanisikay.namazakisi.tv.cekirdek.RehberHedefi
import com.furkanisikay.namazakisi.tv.cekirdek.Sehir
import com.furkanisikay.namazakisi.tv.cekirdek.SehirArama
import com.furkanisikay.namazakisi.tv.cekirdek.TvHesap
import com.furkanisikay.namazakisi.tv.cekirdek.TvKomut
import com.furkanisikay.namazakisi.tv.cekirdek.UlkeHesabi
import com.furkanisikay.namazakisi.tv.cekirdek.UyeHali
import com.furkanisikay.namazakisi.tv.cekirdek.Vakit
import com.furkanisikay.namazakisi.tv.cekirdek.VakitHesabi
import com.furkanisikay.namazakisi.tv.veri.EkranAcik
import com.furkanisikay.namazakisi.tv.veri.KonumDeposu
import com.furkanisikay.namazakisi.tv.veri.PanoAyarlari
import com.furkanisikay.namazakisi.tv.veri.TvSunucusu
import com.furkanisikay.namazakisi.tv.veri.UyeDeposu
import com.furkanisikay.namazakisi.tv.veri.VakitAlarmi
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.delay
import kotlinx.coroutines.withContext
import org.json.JSONObject
import java.time.Instant
import java.time.LocalDate
import java.time.ZoneId

/**
 * TV giriş noktası (LEANBACK_LAUNCHER). Konum yoksa önce şehir sorulur (telefon gerekmez).
 *
 * Cihaz ağı sunucusu YALNIZ uygulama görünürken açıktır (onStart/onStop) ve yalnız eşleşik
 * üye varsa (ya da eşleştirme ekranı açıksa): pil ve saldırı yüzeyi.
 */
class PanoActivity : ComponentActivity() {
    private lateinit var sunucu: TvSunucusu
    private var kosede by mutableStateOf(false)
    private var izinVar by mutableStateOf(false)
    private var kendiliginden by mutableStateOf(false)
    private var acilista by mutableStateOf(false)
    private var donus by mutableIntStateOf(0)
    private var sonTusMs by mutableLongStateOf(0L)

    /** Yalnız deneme derlemesi: ekran görüntüsü hattının açtığı ekranın [Ekran] adı. */
    private var denemeEkrani: String? = null

    /** Telefondan ya da saatten gelen iş; her istek ayrı nesnedir ki aynısı yeniden de işlesin. */
    private class Istek(val komut: TvKomut)
    private var istek by mutableStateOf<Istek?>(null)

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        val konum = KonumDeposu(this)
        val uyeler = UyeDeposu(this, konum)
        val ayar = PanoAyarlari(this)
        val ozel = ozelGunler(this)
        sunucu = TvSunucusu(this, uyeler)
        sunucu.komut = { komutAl(it, konum) }
        sunucu.sonBirlikte = { ayar.sonBirlikte(Saat.simdi()) }
        sonTusMs = Saat.simdi()
        niyetiAl(intent)
        setContent { PanoTemasi { Uygulama(konum, sunucu, ayar, ozel) } }
    }

    /** Sunucunun iş parçacığında koşar: yapılabiliyorsa ekrana bırakır, sonucu telefona döner. */
    private fun komutAl(k: TvKomut, depo: KonumDeposu): JSONObject? {
        val il = depo.seciliIl() ?: return null
        val yanit = JSONObject()
        if (k is TvKomut.Birlikte) {
            val d = durumu(il) ?: return null
            if (d.aktif == Vakit.GUNES) return null
            val simdi = Saat.simdi()
            val dk = Birlikte.sigdir(k.dk, simdi, d.siradakiMs)
            yanit.put("gun", d.tarih.toString()).put("vakit", d.aktif.kod).put("dk", dk)
        }
        runOnUiThread {
            sonTusMs = Saat.simdi()
            istek = Istek(k)
            // Köşe penceresindeyken istenen iş büyük ekranda görünür.
            if (kosede && k !is TvKomut.RehberKapat) startActivity(Intent(this, PanoActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_REORDER_TO_FRONT))
        }
        return yanit
    }

    private fun durumu(il: Il): PanoDurumu? {
        val simdi = Saat.simdi()
        val bolge = ZoneId.systemDefault()
        if (!VakitHesabi.olusuyor(il, Instant.ofEpochMilli(simdi).atZone(bolge).toLocalDate())) return null
        return PanoHesabi.hesapla(simdi, bolge) { VakitHesabi.hesapla(il.lat, il.lng, it, il.hesap) }
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        niyetiAl(intent)
    }

    private val deneme get() = applicationInfo.flags and ApplicationInfo.FLAG_DEBUGGABLE != 0

    private fun niyetiAl(i: Intent) {
        val uyandir = i.getBooleanExtra(UYANDIR, false)
        kendiliginden = uyandir || i.getBooleanExtra(KENDILIGINDEN, false)
        acilista = i.getBooleanExtra(ACILIS, false)
        if (uyandir) sonTusMs = Saat.simdi()
        if (Build.VERSION.SDK_INT >= 27) {
            setTurnScreenOn(uyandir)
            setShowWhenLocked(uyandir)
        }
        // Deneme derlemesinde ekran görüntüsü hattı istediği anı çekebilsin (emülatörün saati değişmez).
        if (deneme) i.getStringExtra("an")?.let {
            kosede = i.getBooleanExtra("kose", false)
            denemeEkrani = i.getStringExtra("ekran")
            Saat.kayma = java.time.LocalDateTime.parse(it).atZone(java.time.ZoneId.systemDefault()).toInstant().toEpochMilli() - System.currentTimeMillis()
        }
    }

    override fun onStart() {
        super.onStart()
        gorunur = true
        donus++
        if (sunucu.depo.uyeVarMi() || sunucu.mantik.eslesmeAcik) sunucu.ac()
    }

    override fun onResume() {
        super.onResume()
        izinVar = VakitAlarmi.izinVar(this)
        VakitAlarmi.kur(this)
    }

    override fun onStop() {
        gorunur = false
        sunucu.kapat()
        VakitAlarmi.kur(this)
        super.onStop()
    }

    override fun onUserInteraction() {
        sonTusMs = Saat.simdi()
        acilista = false
    }

    override fun onPictureInPictureModeChanged(isInPictureInPictureMode: Boolean, newConfig: Configuration) {
        super.onPictureInPictureModeChanged(isInPictureInPictureMode, newConfig)
        kosede = isInPictureInPictureMode
    }

    private fun koseyeAl() {
        val oldu = try {
            enterPictureInPictureMode(PictureInPictureParams.Builder().setAspectRatio(Rational(16, 9)).build())
        } catch (_: IllegalStateException) {
            false
        }
        if (!oldu) Toast.makeText(this, R.string.kose_acilamadi, Toast.LENGTH_LONG).show()
    }

    /** @return ekran açıldı mı; açılamazsa çağıran yolu yazıyla söyler. */
    private fun izinEkraniniAc(): Boolean = try {
        startActivity(Intent(Settings.ACTION_MANAGE_OVERLAY_PERMISSION, Uri.parse("package:$packageName")))
        true
    } catch (_: ActivityNotFoundException) {
        false
    }

    @Composable
    private fun Uygulama(depo: KonumDeposu, sunucu: TvSunucusu, ayar: PanoAyarlari, ozel: OzelGunler) {
        var konum by remember { mutableStateOf<Il?>(depo.seciliIl()) }
        var ekran by remember { mutableStateOf(if (konum == null) Ekran.ILK else denemeEkrani?.let(Ekran::valueOf) ?: Ekran.ANA) }
        var birlikteVakti by remember { mutableStateOf(Vakit.OGLE) }
        var birlikteBitisMs by remember { mutableLongStateOf(0L) }
        var birlikteGun by remember { mutableStateOf("") }
        var istenenDk by remember { mutableStateOf<Int?>(null) }
        var uzaktanDurus by remember { mutableStateOf<Int?>(null) }
        var izin by remember { mutableStateOf(Izin.VAKIT) }
        var rehberHedefi by remember { mutableStateOf<RehberHedefi?>(null) }
        val rehberAc: (RehberHedefi?) -> Unit = {
            uzaktanDurus = null
            rehberHedefi = it
            kendiliginden = false
            ekran = Ekran.REHBER
        }
        var niyetGunu by remember { mutableStateOf<LocalDate>(LocalDate.now()) }
        val kalinanAyar = remember { mutableStateOf(Ayar.TELEFON) }
        val git: (Ekran) -> Unit = {
            kendiliginden = false
            ekran = it
        }
        // Ezan vakit sahnesinin içinde okunur; sahne için izin gerekiyorsa seçimin ardından istenir.
        val ezanTamam = {
            izin = Izin.VAKIT
            ekran = if (ayar.ezan != EzanSecimi.YOK && !izinVar) Ekran.IZIN else Ekran.ANA
        }
        val birlikteAc: (PanoDurumu, Int?) -> Unit = { d, dk ->
            birlikteVakti = d.aktif
            birlikteBitisMs = d.siradakiMs
            birlikteGun = d.tarih.toString()
            istenenDk = dk
            kendiliginden = false
            ekran = Ekran.BIRLIKTE
        }
        LaunchedEffect(istek) {
            val il = konum ?: return@LaunchedEffect
            when (val k = istek?.komut) {
                is TvKomut.Birlikte -> durumu(il)?.takeIf { it.aktif != Vakit.GUNES }?.let { birlikteAc(it, k.dk) }
                is TvKomut.Rehber -> {
                    k.kadin?.let { ayar.rehberKadin = it }
                    uzaktanDurus = k.durus
                    rehberHedefi = null
                    kendiliginden = false
                    ekran = Ekran.REHBER
                }
                TvKomut.RehberKapat -> if (ekran == Ekran.REHBER) ekran = Ekran.ANA
                null -> Unit
            }
        }
        var uyeler by remember { mutableStateOf<List<UyeHali>>(sunucu.depo.uyeHalleri()) }
        var uyeOzetleri by remember { mutableStateOf(sunucu.depo.ozetler()) }
        DisposableEffect(Unit) {
            sunucu.depo.degisti = {
                uyeler = sunucu.depo.uyeHalleri()
                uyeOzetleri = sunucu.depo.ozetler()
                // Konum sahibi üye yeni konum gönderdiyse pano onu izler.
                depo.seciliIl()?.let { if (it != konum) konum = it }
            }
            onDispose { sunucu.depo.degisti = null }
        }
        // Vakitte kendiliğinden açıldıysa hangi ekranda kalındığına bakılmaz.
        LaunchedEffect(kendiliginden) { if (kendiliginden && konum != null) ekran = Ekran.ANA }
        // Televizyon yeniden başlayınca vakitler görünür, tuşa basılmazsa televizyon kişiye kalır.
        LaunchedEffect(acilista) {
            if (acilista) {
                delay(PanoAyarlari.ACILIS_MS)
                acilista = false
                moveTaskToBack(true)
            }
        }
        val il = konum
        val tamam: (Il?) -> Unit = {
            if (it == null) {
                ekran = Ekran.SEHIR
            } else {
                konum = it
                ekran = if (!ayar.izinSoruldu && !izinVar) Ekran.IZIN else Ekran.ANA
            }
        }
        val elleSecildi: (Il) -> Unit = {
            sunucu.depo.konumSahibiniBirak()
            tamam(it)
        }
        val geri = { ekran = if (il != null) Ekran.AYARLAR else Ekran.ILK }
        // Şehir listesi yalnız seçim ekranlarında gerekir; ilk ihtiyaçta bir kez okunur.
        var arama by remember { mutableStateOf<SehirArama?>(null) }
        var ulkeHesabi by remember { mutableStateOf<UlkeHesabi?>(null) }
        var bulunamadi by remember { mutableStateOf(false) }
        var takvimBekleyen by remember { mutableStateOf<Sehir?>(null) }
        val secimde = ekran in listOf(Ekran.ILK, Ekran.SEHIR_BUL, Ekran.SEHIR)
        LaunchedEffect(secimde) {
            if (!secimde || arama != null) return@LaunchedEffect
            withContext(Dispatchers.Default) { depo.ulkeHesabi() to depo.sehirAramasi() }.let { (h, a) ->
                ulkeHesabi = h
                arama = a
            }
        }
        val hesapla: (Sehir) -> TvHesap? = { ulkeHesabi?.varsayilan(it) }
        val sehirKaydet: (Sehir, TvHesap?) -> Unit = { s, h ->
            depo.sehirKaydet(s, h)
            depo.seciliIl()?.let(elleSecildi)
        }
        val sehirSec: (Sehir) -> Unit = {
            if (ulkeHesabi?.esit(it) != null) {
                takvimBekleyen = it
                ekran = Ekran.TAKVIM
            } else {
                sehirKaydet(it, hesapla(it))
            }
        }
        val sehirAra: (Boolean) -> Unit = {
            bulunamadi = it
            ekran = Ekran.SEHIR
        }

        // Rakam sistemi konumun ülkesine göre (telefonla aynı karar, `cekirdek/Rakam.kt`).
        RakamSaglayici(il) {
            val g = remember(il, uyeler) { il?.let { PanoGirdisi(it, uyeler, ozel, ayar) } }
            val vakitVar = il == null || vakitOlusuyor(il)
            if (g != null && vakitVar && !kosede) EkraniAcikTut(g, ekran == Ekran.BIRLIKTE)
            when {
                g != null && vakitVar && kosede -> KoseEkrani(g)
                ekran == Ekran.KOD -> KoyuSahne { KodGirisEkrani(depo = depo, onTamam = { it?.let(elleSecildi) }, onGeri = geri) }
                ekran == Ekran.SEHIR -> SehirEkrani(arama, hesapla, bulunamadi, sehirSec, onBul = { ekran = Ekran.SEHIR_BUL }, onGeri = geri)
                ekran == Ekran.SEHIR_BUL -> IlkAcilisEkrani(arama, hesapla, hemenBul = true, sehirSec, sehirAra, onGeri = { sehirAra(false) })
                ekran == Ekran.TAKVIM && takvimBekleyen != null -> TakvimSorusu(takvimBekleyen!!, ulkeHesabi!!, sehirKaydet) { sehirAra(false) }
                ekran == Ekran.ESLEME -> EslemeEkrani(
                    sunucu = sunucu,
                    konum = depo,
                    donus = donus,
                    onTamam = tamam,
                    onKodla = { ekran = Ekran.KOD },
                    onIlSec = { sehirAra(false) },
                    onGeri = geri,
                )
                // İlk kurulumda geri tuşu uygulamadan çıkar.
                g == null || ekran == Ekran.ILK -> IlkAcilisEkrani(arama, hesapla, hemenBul = false, sehirSec, sehirAra, onGeri = null)
                !vakitVar && ekran != Ekran.TELEFONLAR -> VakitYokEkrani(
                    g.il,
                    listOf(
                        Dugme(stringResource(R.string.sehir_secin), R.drawable.ic_konum) { sehirAra(false) },
                        Dugme(stringResource(R.string.kodla_girin), null) { ekran = Ekran.KOD },
                        Dugme(stringResource(R.string.kurulum_baslik), R.drawable.ic_telefon) {
                            ekran = if (uyeOzetleri.isEmpty()) Ekran.ESLEME else Ekran.TELEFONLAR
                        },
                    ),
                )
                ekran == Ekran.IZIN -> IzinEkrani(ayar, izin) {
                    ekran = if (izin == Izin.SAHUR && ayar.sahur) Ekran.SAHUR else if (izin == Izin.VAKIT) Ekran.ANA else Ekran.AYARLAR
                }
                ekran == Ekran.SAHUR -> SahurDenemesi { ekran = Ekran.AYARLAR }
                ekran == Ekran.IZLE -> IzlemeEkrani(g, onBirlikte = { birlikteAc(it, null) }) { ekran = Ekran.ANA }
                ekran == Ekran.KIBLE -> KibleEkrani(ayar) { ekran = Ekran.AYARLAR }
                ekran == Ekran.IMSAKIYE -> ImsakiyeEkrani(g) { ekran = Ekran.ANA }
                ekran == Ekran.EZAN -> EzanEkrani(g, ezanTamam) { ekran = Ekran.ANA }
                ekran == Ekran.HUTBE -> HutbeEkrani(g, rehberAc) { ekran = Ekran.ANA }
                ekran == Ekran.TERAVIH -> TeravihEkrani(g, rehberAc) { ekran = Ekran.ANA }
                ekran == Ekran.TESRIK -> TesrikEkrani(g, rehberAc) { ekran = Ekran.ANA }
                ekran == Ekran.NIYET -> NiyetEkrani(g, niyetGunu) { ekran = Ekran.ANA }
                ekran == Ekran.EZBER -> EzberEkrani { ekran = Ekran.ANA }
                ekran == Ekran.YAZ -> YazEkrani { ekran = Ekran.AYARLAR }
                ekran == Ekran.BIRLIKTE -> key(istek) {
                    BirlikteEkrani(
                        birlikteVakti, birlikteBitisMs, g.il.ad, istenenDk,
                        onKilindi = { ayar.birlikteYaz(birlikteGun, birlikteVakti.kod, Saat.simdi()) },
                        onTesrik = { ekran = Ekran.TESRIK }.takeIf { g.turkiye && ozel.tesrikSirasi(LocalDate.parse(birlikteGun), birlikteVakti) != null },
                        onTesbihat = { rehberAc(RehberHedefi("tesbihat")) },
                    ) { ekran = Ekran.ANA }
                }
                ekran == Ekran.REHBER -> RehberEkrani(g, rehberHedefi, uzaktanDurus) { ekran = Ekran.ANA }
                ekran == Ekran.GORUNUM -> GorunumEkrani(g) { ekran = Ekran.ANA }
                ekran == Ekran.TELEFONLAR -> KoyuSahne {
                    TvAyarlarEkrani(
                        uyeler = uyeOzetleri,
                        konumAdi = g.il.ad,
                        onTelefonEkle = { ekran = Ekran.ESLEME },
                        onKodla = { ekran = Ekran.KOD },
                        onIlSec = { sehirAra(false) },
                        onKaldir = { sunucu.depo.uyeSil(it) },
                        onGeri = geri,
                    )
                }
                ekran == Ekran.AYARLAR -> AyarlarEkrani(
                    g, telefonVar = uyeOzetleri.isNotEmpty(),
                    onTelefon = { ekran = if (uyeOzetleri.isEmpty()) Ekran.ESLEME else Ekran.TELEFONLAR },
                    onSehir = { sehirAra(false) },
                    izinVar = izinVar,
                    onIzin = { izin = it; ekran = Ekran.IZIN },
                    onSahur = { VakitAlarmi.kur(this@PanoActivity); ekran = Ekran.SAHUR },
                    kalinan = kalinanAyar, git = git,
                    onGeri = { kalinanAyar.value = Ayar.TELEFON; ekran = Ekran.ANA },
                )
                else -> {
                    AnaEkran(
                        g,
                        remember {
                            AnaEkranYollari(
                                birlikte = { birlikteAc(it, null) },
                                // Deneme derlemesinde hep görünür: emülatörün penceresi yok, düğme karede yine görülsün.
                                kose = if (deneme || packageManager.hasSystemFeature(PackageManager.FEATURE_PICTURE_IN_PICTURE)) ::koseyeAl else null,
                                rehber = rehberAc,
                                niyet = { niyetGunu = it; git(Ekran.NIYET) },
                                git = git,
                            )
                        },
                    )
                    if (kendiliginden) YayinaDon(g)
                }
            }
        }
    }

    /** İki takvimin yaygın olduğu ülkede (Azerbaycan) biri varsayılmaz, eşit iki düğmeyle sorulur. */
    @Composable
    private fun TakvimSorusu(s: Sehir, h: UlkeHesabi, onSec: (Sehir, TvHesap?) -> Unit, onGeri: () -> Unit) = SoruSahnesi(
        vakitSahnesi(Vakit.AKSAM), stringResource(R.string.takvim_baslik), s.ad,
        listOf(
            Dugme(stringResource(R.string.takvim_mwl), null) { onSec(s, h.varsayilan(s)) },
            Dugme(stringResource(R.string.takvim_qmi), null) { onSec(s, h.esit(s)) },
        ),
        onGeri = onGeri, esit = true,
    )

    /** Vakitte kendiliğinden açıldıysa sahne kapanınca kişinin izlediği yayına dönülür. */
    @Composable
    private fun YayinaDon(g: PanoGirdisi) {
        val sahneAcik = panoAni(g).an is An.VakitGirdi
        var gorundu by remember { mutableStateOf(false) }
        LaunchedEffect(sahneAcik) {
            if (sahneAcik) {
                gorundu = true
            } else if (gorundu) {
                kendiliginden = false
                moveTaskToBack(true)
            }
        }
    }

    /** Ekran kararmasın: kişinin seçtiği süre boyunca, "vakit girdi" sahnesinde ve birlikte kılarken. */
    @Composable
    private fun EkraniAcikTut(g: PanoGirdisi, birlikte: Boolean) {
        val p = panoAni(g)
        val acik = birlikte || p.an is An.VakitGirdi || when (g.ayar.ekranAcik) {
            EkranAcik.BIR_SAAT -> p.simdi - sonTusMs < 60 * 60_000L
            EkranAcik.AKSAMA_KADAR -> p.durum.aktif != Vakit.AKSAM && p.durum.aktif != Vakit.YATSI
            EkranAcik.TELEVIZYON -> false
        }
        DisposableEffect(acik) {
            if (acik) window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
            onDispose { window.clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON) }
        }
    }

    @Composable
    private fun IzinEkrani(ayar: PanoAyarlari, izin: Izin, onBitti: () -> Unit) {
        var acilamadi by remember { mutableStateOf(false) }
        LaunchedEffect(izinVar) {
            if (izin == Izin.VAKIT) ayar.izinSoruldu = true
            if (izinVar) {
                izin.yaz(ayar, true)
                VakitAlarmi.kur(this@PanoActivity)
                onBitti()
            }
        }
        SoruSahnesi(
            if (izin == Izin.SAHUR) SAHUR_SAHNESI else vakitSahnesi(Vakit.AKSAM, kandil = true),
            stringResource(izin.baslik.last()),
            stringResource(if (acilamadi) R.string.izin_acilamadi else R.string.izin_alt),
            if (acilamadi) {
                listOf(Dugme(stringResource(R.string.tamam), R.drawable.ic_tamam, onBitti))
            } else {
                listOf(
                    Dugme(stringResource(R.string.izin_acilsin), R.drawable.ic_tamam) { acilamadi = !izinEkraniniAc() },
                    Dugme(stringResource(R.string.izin_simdi_degil), null) {
                        izin.yaz(ayar, false)
                        onBitti()
                    },
                )
            },
            onGeri = onBitti,
            ust = izin.baslik.first().takeIf { izin.baslik.size > 1 }?.let { stringResource(it) },
        )
    }

    /** Televizyon kapalıyken açılabiliyor mu, kişi kendi gözüyle görür. */
    @Composable
    private fun SahurDenemesi(onBitti: () -> Unit) {
        var deneniyor by remember { mutableStateOf(false) }
        SoruSahnesi(
            SAHUR_SAHNESI,
            if (deneniyor) stringResource(R.string.sahur_kapatin) else stringResource(R.string.ayar_sahur_acilsin),
            stringResource(if (deneniyor) R.string.sahur_kapatin_alt else R.string.sahur_alt),
            listOfNotNull(
                if (deneniyor) null else Dugme(stringResource(R.string.sahur_deneyin), R.drawable.ic_oynat) {
                    VakitAlarmi.dene(this)
                    deneniyor = true
                },
                Dugme(stringResource(R.string.tamam), R.drawable.ic_tamam, onBitti),
            ),
            onGeri = onBitti,
            ust = if (deneniyor) null else stringResource(R.string.ayar_sahur),
        )
    }

    companion object {
        const val KENDILIGINDEN = "kendiliginden"

        /** Sahur: ekran kapalıysa açtırmayı dener. */
        const val UYANDIR = "uyandir"
        const val ACILIS = "acilis"

        /** Uygulama zaten görünüyorsa alarm onu yeniden açmaz; sahneye kendisi döner. */
        @Volatile
        var gorunur = false
            private set
    }
}

enum class Ekran {
    ANA, BIRLIKTE, REHBER, GORUNUM, AYARLAR, ILK, SEHIR_BUL, SEHIR, TAKVIM, ESLEME, KOD, TELEFONLAR, IZIN, SAHUR, IZLE, KIBLE, IMSAKIYE,
    EZAN, HUTBE, TERAVIH, TESRIK, NIYET, EZBER, YAZ,
}

/** "Diğer uygulamaların üzerinde göster" iznini gerektiren ayarlar. */
enum class Izin(val baslik: List<Int>, val yaz: (PanoAyarlari, Boolean) -> Unit) {
    VAKIT(listOf(R.string.izin_baslik), { a, v -> a.vakitSahnesi = v }),
    SAHUR(listOf(R.string.ayar_sahur, R.string.ayar_sahur_acilsin), { a, v -> a.sahur = v }),
    ACILIS(listOf(R.string.ayar_acilis, R.string.ayar_acilis_gorunsun), { a, v -> a.acilis = v }),
}

private val SAHUR_SAHNESI = SahneTarifi(R.drawable.sahne_sahur, CanliCizim.SAHUR)

fun ozelGunler(baglam: android.content.Context): OzelGunler =
    baglam.assets.open("tv-tablo.json").bufferedReader().use { OzelGunler.coz(it.readText()) }

/** Yönetim ekranlarının zemini: gece sahnesi, koyu perde. */
@Composable
private fun KoyuSahne(icerik: @Composable () -> Unit) {
    Box(Modifier.fillMaxSize()) {
        Sahne(SahneTarifi(R.drawable.sahne_yatsi), 0)
        Box(Modifier.fillMaxSize().background(Color(0xE0090F1E))) { icerik() }
    }
}
