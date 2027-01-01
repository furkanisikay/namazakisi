package com.furkanisikay.namazakisi.saat.ui

import android.Manifest
import android.content.ActivityNotFoundException
import android.content.Intent
import android.content.SharedPreferences
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.provider.Settings
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.core.app.ActivityCompat
import androidx.wear.ambient.AmbientLifecycleObserver
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableLongStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.res.stringResource
import com.furkanisikay.namazakisi.saat.BuildConfig
import com.furkanisikay.namazakisi.saat.R
import android.view.KeyEvent
import com.furkanisikay.namazakisi.saat.cekirdek.SahneKarari
import com.furkanisikay.namazakisi.saat.cekirdek.BilekJesti
import com.furkanisikay.namazakisi.saat.telefon.TelefondaAc
import com.furkanisikay.namazakisi.saat.telefon.CamiDurumDeposu
import com.furkanisikay.namazakisi.saat.telefon.TelefonIstemcisi
import com.furkanisikay.namazakisi.saat.cekirdek.TelefonKomutu
import com.furkanisikay.namazakisi.saat.cekirdek.AnonsKarari
import com.furkanisikay.namazakisi.saat.cekirdek.KalanSure
import com.furkanisikay.namazakisi.saat.rekat.SaatRekat
import com.furkanisikay.namazakisi.ortak.rekat.RekatDeposu
import com.furkanisikay.namazakisi.ortak.rekat.RekatOlcer
import com.furkanisikay.namazakisi.ortak.rekat.RekatPlani
import com.furkanisikay.namazakisi.ortak.rekat.RekatServisi
import com.furkanisikay.namazakisi.saat.hatirlatma.SaatAnonsu
import com.furkanisikay.namazakisi.saat.cekirdek.VakitHesabi
import com.furkanisikay.namazakisi.saat.cekirdek.saatDili
import com.furkanisikay.namazakisi.saat.hatirlatma.Hatirlatici
import com.furkanisikay.namazakisi.saat.hatirlatma.MuhafizBildirimci
import com.furkanisikay.namazakisi.saat.veri.Senkron
import com.furkanisikay.namazakisi.saat.veri.YukDeposu
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import java.time.LocalDate

/**
 * Saat uygulamasının ana ekranı ([AnaEkran]) ve gün ekranı ([GunEkrani], [GUN] ekstrası).
 *
 * Zaman (`simdi`) üç kaynaktan ilerler, hepsi açıkça duruma bağlı:
 *  - Etkileşimli + ön planda (RESUMED): saniye sınırına hizalı döngü.
 *  - Ambient: `onUpdateAmbient` (≈ dakikada bir) — döngü KOŞMAZ.
 *  - Duraklatılmış: hiçbir döngü koşmaz (ekran görünmüyor).
 * Ekranı açık tutmaz (`FLAG_KEEP_SCREEN_ON` YOK); ambient tesbihattaki desenle.
 */
class AnaAktivite : ComponentActivity() {
    /** Bildirim izni (Wear OS 4+'ta kurulumda kapalı gelir) — yoksa ekranda kibar uyarı. */
    private var bildirimIzni by mutableStateOf(true)
    /** Açıklama ekranına cevap verildi mi; verildiyse bir daha kendiliğinden çıkmaz. */
    private val izinTercihi by lazy { getSharedPreferences("izin", MODE_PRIVATE) }
    private var izinAnlatildi by mutableStateOf(true)
    private var onPlanda by mutableStateOf(false)
    private var ambient by mutableStateOf<AmbientDurumu?>(null)
    private var simdi by mutableLongStateOf(System.currentTimeMillis())
    /** Bilek jesti isteği (saat W3, fikir 7) — `sira` 0 iken hiçbir şey yapılmaz. */
    private var jest by mutableStateOf(BilekJesti.Istek(0, 0))

    /**
     * Ekran görüntüsü hattı (`scripts/saat-kare-hatti.sh`) `uiautomator dump` ile dolaşır;
     * dump ekran ~1 sn boşta kalmazsa BOŞ döner → saniyelik sayaç hattı kırardı. YALNIZ
     * debug derlemede bu ekstra saniye döngüsünü dondurur (dakikalık tazeleme sürer).
     */
    private val ekranGoruntusuKipi: Boolean
        get() = BuildConfig.DEBUG && intent?.getBooleanExtra(EKRAN_GORUNTUSU, false) == true

    private val gunEkrani: Boolean get() = intent?.getBooleanExtra(GUN, false) == true

    private val ambientGeriCagrisi = object : AmbientLifecycleObserver.AmbientLifecycleCallback {
        override fun onEnterAmbient(ambientDetails: AmbientLifecycleObserver.AmbientDetails) {
            simdi = System.currentTimeMillis()
            ambient = AmbientDurumu(
                burnInKorumasi = ambientDetails.burnInProtectionRequired,
                dusukBit = ambientDetails.deviceHasLowBitAmbient,
                adim = 0,
            )
        }

        // ≈ dakikada bir: sayaç dakikası + burn-in kaydırması ilerler.
        override fun onUpdateAmbient() {
            simdi = System.currentTimeMillis()
            ambient = ambient?.let { it.copy(adim = it.adim + 1) }
        }

        override fun onExitAmbient() {
            ambient = null
            simdi = System.currentTimeMillis()
        }
    }

    /** Sistem penceresini açar; yalnız açıklamadan sonra çağrılır. Sonuç `onResume`'da okunur. */
    private fun izinIste() {
        izniAnlat()
        // ActivityResult API'si kullanılmadı: bağımlılık ağacındaki eski fragment sürümü lint hatası verir.
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            ActivityCompat.requestPermissions(this, arrayOf(Manifest.permission.POST_NOTIFICATIONS), IZIN_ISTEGI)
        } else {
            ayarlariAc()
        }
    }

    private fun izniAnlat() {
        izinTercihi.edit().putBoolean(ANLATILDI, true).apply()
        izinAnlatildi = true
    }

    /** Gün ekranındaki uyarıya dokunuldu: pencere hâlâ açılabiliyorsa o, açılamıyorsa uygulamanın ayar sayfası. */
    private fun izniDuzelt() {
        val sorulabilir = Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU &&
            ActivityCompat.shouldShowRequestPermissionRationale(this, Manifest.permission.POST_NOTIFICATIONS)
        if (sorulabilir) izinIste() else ayarlariAc()
    }

    private fun ayarlariAc() {
        try {
            startActivity(Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.fromParts("package", packageName, null)))
        } catch (_: ActivityNotFoundException) {
            // Saatte bu sayfa yok: uyarı metni yolu zaten söylüyor.
        }
    }

    private fun izniYenile() {
        bildirimIzni = MuhafizBildirimci.bildirimIzniVar(this)
        // İzin değişince köprü dışlaması da değişir (izin yoksa telefonun bildirimi kalmalı).
        Hatirlatici.tazele(this)
    }

    override fun onResume() {
        super.onResume()
        onPlanda = true
        simdi = System.currentTimeMillis()
        izniYenile()
    }

    /** Bilek bükme → vakit listesinde sonraki/önceki öğe (ambient'te liste yok). */
    override fun onKeyDown(keyCode: Int, event: KeyEvent?): Boolean {
        val yon = BilekJesti.yon(keyCode)
        if (yon == null || ambient != null) return super.onKeyDown(keyCode, event)
        jest = BilekJesti.Istek(yon, jest.sira + 1)
        return true
    }

    override fun onPause() {
        super.onPause()
        onPlanda = false
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        val depo = YukDeposu(this)
        val camiDepo = CamiDurumDeposu(this)
        // Süreç yeniden başladıysa bekleyen soru depodan gelir.
        SaatRekat.durumDegisti(this)
        lifecycle.addObserver(AmbientLifecycleObserver(this, ambientGeriCagrisi))
        izinAnlatildi = izinTercihi.getBoolean(ANLATILDI, false)
        setContent {
            var surum by remember { mutableIntStateOf(0) }
            val kapsam = rememberCoroutineScope()

            // Depo değişince (telefondan yük / saatte işaret) yeniden çiz.
            DisposableEffect(Unit) {
                val dinleyici = SharedPreferences.OnSharedPreferenceChangeListener { _, _ -> surum++ }
                depo.dinle(dinleyici)
                onDispose { depo.birak(dinleyici) }
            }
            LaunchedEffect(Unit) { Senkron.sonYukuCek(this@AnaAktivite) }
            // Saniye döngüsü YALNIZ etkileşimli + ön planda; ambient'e girince ya da
            // duraklayınca anahtar değişir, döngü iptal olur (boşta sıfır iş).
            val saniyeli = ambient == null && onPlanda
            val dondur = ekranGoruntusuKipi
            LaunchedEffect(saniyeli, dondur) {
                if (!saniyeli) return@LaunchedEffect
                while (true) {
                    val an = System.currentTimeMillis()
                    simdi = an
                    delay(if (dondur) DONDURULMUS_ARALIK_MS else SANIYE_MS - an % SANIYE_MS)
                }
            }

            // Camideyim / Namaz modu gösterimi (saat W3): telefon yazınca ve yarım dakikada bir
            // (bitişler geçince gösterim kalksın) yeniden okunur.
            var camiSurum by remember { mutableIntStateOf(0) }
            DisposableEffect(Unit) {
                val dinleyici = SharedPreferences.OnSharedPreferenceChangeListener { _, _ -> camiSurum++ }
                camiDepo.dinle(dinleyici)
                onDispose { camiDepo.birak(dinleyici) }
            }
            val cami = remember(camiSurum, simdi / 30_000) { camiDepo.durum(simdi) }
            // Telefon yakında mı: yalnız ekran açıkken, dakikada bir sorulur.
            var telefonUzakta by remember { mutableStateOf(false) }
            LaunchedEffect(saniyeli, dondur) {
                if (dondur) telefonUzakta = intent.getBooleanExtra(TELEFON_UZAKTA, false)
                while (saniyeli && !dondur) {
                    telefonUzakta = !TelefonIstemcisi.yakindaTelefonVarMi(this@AnaAktivite)
                    delay(60_000)
                }
            }
            var istekSuruyor by remember { mutableStateOf(false) }
            // Sesli okuma denemesi (saat W3): sonuç diske yazılır, bilgi satırı yeniden okunur.
            var sesSurum by remember { mutableIntStateOf(0) }
            var sesDeneniyor by remember { mutableStateOf(false) }
            val hoparlor = remember { SaatAnonsu.hoparlorVarMi(this@AnaAktivite) }

            // `surum` değişince depo yeniden okunur (her saniye değil — yalnız veri değişince).
            val yuk = remember(surum) { depo.yuk() }
            val bekleyen = remember(surum) { depo.bekleyenler() }
            val rekatDurumu by SaatRekat.durum.collectAsState()
            val rekatSorusu by SaatRekat.soru.collectAsState()
            // Vakit başka yerden işaretlendiyse ya da eskidiyse soru kalkar.
            val soru = remember(rekatSorusu, surum, simdi / 60_000) {
                rekatSorusu?.takeIf { it == RekatDeposu.soru(this@AnaAktivite) && !SaatRekat.kilindiMi(this@AnaAktivite, it.tarih, it.vakit) }
            }
            // Metinler telefonun dilinde ve planın içindedir; vakit yokken düğme de yoktur.
            val rekatPlani = remember(surum, yuk) { yuk?.rekat?.takeIf { RekatOlcer.destekleniyorMu(this@AnaAktivite) }?.let { RekatPlani.coz(it) } }
            // Kendiliğinden bekleyen izleme ekranı kaplamaz: dokunuş "şimdi başla" demektir.
            val sayim = rekatDurumu?.takeIf { !it.otomatik || it.sayiyor }
            val rekatSay = rekatPlani?.metin("say")
                ?.takeIf { sayim == null && it.isNotEmpty() && yuk?.let { y -> VakitHesabi.sayilanAn(y, simdi) }?.mod == KalanSure.Mod.CIKIS }
            val rekat = rekatPlani?.let { p ->
                if (sayim != null) {
                    val metin = if (sayim.sayiyor) p.sayimMetni(sayim.vakit, sayim.rekat, sayim.beklenen, sayim.farz) else p.metin("tekbir", sayim.vakit)
                    RekatGosterimi(metin, durdur = p.metin("durdur"))
                } else {
                    soru?.let { RekatGosterimi(p.metin("soru", it.vakit, it.rekat), soru = p.metin(if (it.tam) "sorTamam" else "sor")) }
                }
            }
            val guncellemeGerekli = remember(surum) { depo.guncellemeGerekli }
            val bugun = LocalDate.now().toString()
            // Çekirdek metinlerinin dili: kaynak sisteminin seçtiği values-xx (cihaz dili).
            val dil = stringResource(R.string.dil_kodu)
            val ambientDurumu = ambient
            if (ambientDurumu != null) {
                // Etkileşimli ağaç ambient'te tümden çıkar; dönüşte yeniden kurulur.
                AnaAmbientEkrani(
                    e = yuk?.let { SahneKarari.kur(it, simdi, bugun, bekleyen, null, dil) },
                    bilgi = stringResource(R.string.yuk_yok),
                    simdi = simdi,
                    ambient = ambientDurumu,
                )
                return@setContent
            }
            val kildim = { s: VakitHesabi.Satir ->
                kapsam.launch { Senkron.kildimGonder(this@AnaAktivite, s.tarih, s.vakit) }
                Unit
            }
            val geriAl = { s: VakitHesabi.Satir ->
                kapsam.launch { Senkron.kildimGeriAl(this@AnaAktivite, s.tarih, s.vakit) }
                Unit
            }
            val namazModu = {
                if (!istekSuruyor) {
                    istekSuruyor = true
                    val acik = cami?.modBitisMs != null
                    val govde = if (acik) TelefonKomutu.namazModuKapat() else TelefonKomutu.namazModuAc(yuk, System.currentTimeMillis())
                    kapsam.launch {
                        val s = TelefonIstemcisi.gonder(this@AnaAktivite, TelefonKomutu.NAMAZ_MODU_YOLU, govde)
                        istekSuruyor = false
                        TelefondaAc.onay(
                            this@AnaAktivite,
                            s.sonuc == "acildi" || s.sonuc == "kapandi",
                            TelefonKomutu.modMetni(s.sonuc, s.bitisMs?.let { VakitHesabi.saat(it) }, dil),
                        )
                    }
                }
            }
            val camiCevap = { cevap: String, yerId: String ->
                if (!istekSuruyor) {
                    istekSuruyor = true
                    kapsam.launch {
                        val s = TelefonIstemcisi.gonder(
                            this@AnaAktivite,
                            TelefonKomutu.CAMI_CEVAP_YOLU,
                            TelefonKomutu.camiCevap(cevap, yerId),
                        )
                        istekSuruyor = false
                        TelefondaAc.onay(
                            this@AnaAktivite,
                            s.sonuc == "tamam",
                            TelefonKomutu.camiMetni(cevap, s.sonuc, dil),
                        )
                    }
                }
            }
            if (!gunEkrani) {
                AnaEkran(
                    yuk = yuk,
                    bekleyen = bekleyen,
                    guncellemeGerekli = guncellemeGerekli,
                    simdi = simdi,
                    bugun = bugun,
                    saniyeGoster = !dondur,
                    jest = jest,
                    onKildim = kildim,
                    onGeriAl = geriAl,
                    onGun = { startActivity(Intent(this@AnaAktivite, AnaAktivite::class.java).putExtra(GUN, true).putExtra(EKRAN_GORUNTUSU, dondur)) },
                    onTesbihat = { startActivity(Intent(this@AnaAktivite, TesbihatAktivite::class.java)) },
                    onKible = { startActivity(Intent(this@AnaAktivite, KibleAktivite::class.java)) },
                    onTelefondaAc = { TelefondaAc.ac(this@AnaAktivite, it) },
                    cami = cami,
                    onNamazModu = namazModu,
                    onCamiCevap = camiCevap,
                    istekSuruyor = istekSuruyor,
                    telefonUzakta = telefonUzakta,
                    izinSor = !bildirimIzni && !izinAnlatildi,
                    onIzin = ::izinIste,
                    onIzinVazgec = ::izniAnlat,
                    rekat = rekat,
                    onRekatDurdur = { RekatServisi.etkin?.durdur() },
                    onRekatCevap = { kildi ->
                        RekatServisi.soruyuKapat(this@AnaAktivite)
                        SaatRekat.durumDegisti(this@AnaAktivite)
                        if (kildi && soru != null) SaatRekat.kildim(this@AnaAktivite, soru.tarih, soru.vakit, 0)
                    },
                )
            } else {
                GunEkrani(
                    yuk = yuk,
                    bekleyen = bekleyen,
                    guncellemeGerekli = guncellemeGerekli,
                    bildirimIzni = bildirimIzni,
                    onIzin = ::izniDuzelt,
                    simdi = simdi,
                    bugun = bugun,
                    jest = jest,
                    onKildim = kildim,
                    onGeriAl = geriAl,
                    onTelefondaAc = { TelefondaAc.ac(this@AnaAktivite, it) },
                    cami = cami,
                    sesBilgisi = remember(surum, sesSurum, dil) {
                        AnonsKarari.bilgiMetni(yuk?.anonsYeri, hoparlor, SaatAnonsu.sonDurum(this@AnaAktivite), dil)
                    },
                    sesAciklamasi = AnonsKarari.yerAciklamasi(yuk?.anonsYeri, dil),
                    onSesDene = if (AnonsKarari.saatKonusabilir(yuk?.anonsYeri) && hoparlor) {
                        {
                            if (!sesDeneniyor) {
                                sesDeneniyor = true
                                SaatAnonsu.konus(this@AnaAktivite, AnonsKarari.DENEME_METNI) { sonuc ->
                                    sesDeneniyor = false
                                    sesSurum++
                                    TelefondaAc.onay(
                                        this@AnaAktivite,
                                        sonuc == AnonsKarari.SesDurumu.KONUSTU,
                                        AnonsKarari.denemeSonucu(sonuc, hoparlor = true, dil = dil),
                                    )
                                }
                            }
                        }
                    } else {
                        null
                    },
                    istekSuruyor = istekSuruyor,
                    onNamazModu = namazModu,
                    onCamiCevap = camiCevap,
                    rekatSay = rekatSay,
                    // Sayım ana ekranda görünür.
                    onRekatSay = {
                        RekatServisi.elleBaslat(this@AnaAktivite, SaatRekat)
                        if (isTaskRoot) startActivity(Intent(this@AnaAktivite, AnaAktivite::class.java).putExtra(EKRAN_GORUNTUSU, dondur))
                        finish()
                    },
                    onTvBirlikte = { dk ->
                        if (!istekSuruyor) {
                            istekSuruyor = true
                            kapsam.launch {
                                val s = TelefonIstemcisi.gonder(
                                    this@AnaAktivite,
                                    TelefonKomutu.TV_BIRLIKTE_YOLU,
                                    TelefonKomutu.tvBirlikte(dk),
                                    TelefonIstemcisi.TV_ZAMAN_ASIMI_MS,
                                )
                                istekSuruyor = false
                                TelefondaAc.onay(this@AnaAktivite, s.sonuc == "tamam", s.metin ?: saatDili(dil).telefonaUlasilamadi)
                            }
                        }
                    },
                )
            }
        }
    }

    companion object {
        private const val IZIN_ISTEGI = 280
        private const val ANLATILDI = "anlatildi"
        private const val SANIYE_MS = 1_000L
        private const val DONDURULMUS_ARALIK_MS = 30_000L

        /** Yalnız debug derlemede okunur (bkz. `ekranGoruntusuKipi`); hat `--ez` ile verir. */
        const val EKRAN_GORUNTUSU = "ekran_goruntusu"
        /** Yalnız ekran görüntüsü kipinde okunur. */
        const val TELEFON_UZAKTA = "telefon_uzakta"

        /** Aynı aktivite gün ekranını çizer: sistemin sağa kaydırması onu kapatıp ana ekrana döner. */
        const val GUN = "gun"
    }
}
