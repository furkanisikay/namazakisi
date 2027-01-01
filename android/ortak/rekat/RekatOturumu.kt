package com.furkanisikay.namazakisi.ortak.rekat

/** Sayılacak bir namaz: [farz] tamamlanınca vakit "Kıldım" olur. */
data class NamazBolumu(val rekat: Int, val farz: Boolean)

/** Kısa vuruşun süresi ve genliği (1..255; -1 cihazın kendi genliği). */
enum class TitresimGucu(val kisaMs: Long, val genlik: Int) {
    HAFIF(140, 110),
    ORTA(220, -1),
    GUCLU(320, 255);

    companion object {
        fun coz(ad: String?) = entries.firstOrNull { it.name.equals(ad, ignoreCase = true) } ?: ORTA
    }
}

/** Oturumun sonu: ne işaretlenir, kişiye ne sorulur. */
enum class OturumSonu {
    /** Farz tamam (Kıldım zaten verildi) ya da sayılacak bir şey kalmadı. */
    TAMAM,
    /** Farz yarım görünüyor: kendiliğinden işaretlenmez, sorulur. */
    YARIM,
    /** Fazla rekât: kendiliğinden işaretlenmez, sorulur. */
    FAZLA,
    /** Namaz başlamadı (izleme penceresi bitti, vazgeçildi): sessizce kapanır. */
    BOS,
}

/** Bir örneğin sonucu; çoğu örnekte hiçbiri yoktur. */
data class OturumCiktisi(
    /** Titreşecek sayı (1..n), [RekatOturumu.BITTI] ya da [RekatOturumu.FAZLA]; 0 = titreme. */
    val titresim: Int = 0,
    /** Farz şimdi tamamlandı → vakit işaretlenir. */
    val farzTamam: Boolean = false,
    val son: OturumSonu? = null,
)

/**
 * Bir sayma oturumunun SAF akışı: başlama, rekât, bitiş, kendiliğinden kapanma. Servis (Android),
 * saat ve iPhone (Swift ikizi) yalnız algılayıcı, titreşim ve bildirimi bağlar.
 *
 * Örnek akışında zaman örneklerin kendi süresidir; toplu (batch) gelen örnekler aynı sonucu verir.
 */
class RekatOturumu(
    private val bolumler: List<NamazBolumu>,
    private val yer: SayacYeri,
    /** Alışılan saatte kendiliğinden açıldı: ilk rekât kesinleşene dek hiç titremez. */
    private val otomatik: Boolean = false,
    private val yalnizYanilinca: Boolean = false,
    /** Cihaz cepte mi bilinebiliyor (yakınlık algılayıcısı)? */
    private val yakinlikVar: Boolean = false,
    /** Kendiliğinden izlemede en geç bu kadar saniye beklenir. */
    private val izlemeSuresi: Double = 40 * 60.0,
    /**
     * İzleme açıldığında kişi çoktan namaza durmuş olabilir (camiyi tanımak dakikalar sürer): kaçıncı
     * rekât olduğu bilinemez, o namaz sayılmaz. iPhone'da karşılığı yok, Swift ikizinde bulunmaz.
     */
    private val baslamisOlabilir: Boolean = false,
) {
    private var sayac: RekatSayaci? = null
    private var t = 0.0
    private var bolum = 0
    private var cepte = false
    private var cepAn = 0.0
    private var hicYakin = false
    private var sonHareket = 0.0
    private var indiAn = 0.0
    private var farzTamam = false
    private var fazla = false
    private var sayildi = false
    private var bitti = false
    private var dinlemeAn = -1.0
    private var gecKaldi = false

    /** Farzın ilk rekâtının başladığı an (oturum saati, sn); işaret izine yazılır. */
    var farzBaslangic = 0.0
        private set

    val rekat get() = sayac?.rekat ?: 0
    val beklenen get() = bolumler.getOrNull(bolum)?.rekat ?: 0
    val farzda get() = bolumler.getOrNull(bolum)?.farz ?: false
    val sayiyor get() = sayac != null && (!otomatik || sayildi)
    val farzKilindi get() = farzTamam
    /** Yere inildi, ilk rekât sürüyor: izlemede bekletmeli (batch) ölçümden canlıya geçme anı. */
    val canliGerek get() = !otomatik || sayildi || sayac?.yerde == true

    /** Kendiliğinden izlemede telefon cepte değilken ivme ölçülmez; yakınlık yeter. */
    val olcumGerek get() = !otomatik || yer != SayacYeri.CEP || !yakinlikVar || cepte || sayac != null
    /** Oturum saati (sn); [farzBaslangic] ile aynı saattir. */
    val sure get() = t

    /** Ölçüm durmuşken ([olcumGerek] false) geçen süre: izleme penceresi yine dolar. */
    fun gecti(dt: Double): OturumCiktisi? {
        if (bitti || dt <= 0.0) return null
        t += dt
        return if (sayac == null) sureDoldu() else null
    }

    /** Yakınlık algılayıcısı değişti (yalnız cepte). */
    fun yakinlik(yakin: Boolean) {
        if (yakin == cepte) return
        cepte = yakin
        cepAn = t
        if (yakin && !hicYakin) {
            hicYakin = true
            // Yakınlık gelmeden başlatılmıştı, telefon cebe yeni kondu: elin inişi sayılmasın.
            if (!sayildi) sayac = null
        }
    }

    fun ornek(dt: Double, ax: Double, ay: Double, az: Double, wx: Double, wy: Double, wz: Double): OturumCiktisi? {
        if (bitti || dt <= 0.0) return null
        t += dt
        if (t > EN_UZUN_SN) return bitir()
        val s = sayac ?: return basla()
        if (yer == SayacYeri.CEP && hicYakin && !cepte && t - cepAn > CEPTEN_CIKTI_SN) {
            // Elde tutulan telefonun hareketi namaz hareketi değildir.
            if (otomatik && !sayildi) { sayac = null; gecKaldi = false; return sureDoldu() }
            return bitir()
        }
        if (gecKaldi) return gecKalan(s.ornek(dt, ax, ay, az, wx, wy, wz))
        // İzlemede uzun oturma secde değildir (sandalye, araba): baştan beklenir.
        if (otomatik && !sayildi && s.yerde && t - indiAn > SECDE_EN_UZUN_SN) { sayacKur(); return sureDoldu() }
        val e = s.ornek(dt, ax, ay, az, wx, wy, wz) ?: return zaman(s)
        sonHareket = t
        return when (e.tur) {
            SayacOlayTuru.INDI -> {
                indiAn = t
                if (baslamisOlabilir && !sayildi && cepAn < CEPTE_BASLADI_SN && t - dinlemeAn < BASLAMIS_SN) { gecKaldi = true; return null }
                if (!sayildi && e.rekat == 1 && farzda) farzBaslangic = if (otomatik) maxOf(0.0, t - ILK_KIYAM_SN) else farzBaslangic
                null
            }
            SayacOlayTuru.TEK_SECDE -> null
            SayacOlayTuru.REKAT -> { sayildi = true; titret(e.rekat) }
            SayacOlayTuru.FAZLA -> { sayildi = true; if (farzda) fazla = true; OturumCiktisi(titresim = FAZLA) }
            SayacOlayTuru.BITTI -> bolumBitti()
        }
    }

    /** Süren namaz bitene, yani uzunca bir süre yere inilmeyene dek susulur; sonra baştan beklenir. */
    private fun gecKalan(e: SayacOlayi?): OturumCiktisi? {
        if (e != null) indiAn = t
        if (e?.tur == SayacOlayTuru.BITTI) sayacKur()
        if (t - indiAn > GEC_SESSIZ_SN) { gecKaldi = false; sayacKur() }
        return sureDoldu()
    }

    private fun titret(n: Int) = if (yalnizYanilinca) OturumCiktisi() else OturumCiktisi(titresim = n)

    private fun basla(): OturumCiktisi? {
        val hazir = if (yer == SayacYeri.CEP && yakinlikVar) {
            // Bazı telefonların yakınlık algılayıcısı yalnız görüşmede çalışır: elle başlatılan sayım onu beklemez.
            if (cepte) t - cepAn > CEBE_YERLESTI_SN else !otomatik && !hicYakin && t > YAKINLIK_BEKLE_SN
        } else t > HAZIRLIK_SN
        if (!hazir) return sureDoldu()
        sayacKur()
        farzBaslangic = t
        return if (otomatik) null else titret(1)
    }

    private fun sayacKur() {
        sayac = RekatSayaci(bolumler[0].rekat, bolumler.drop(1).map { it.rekat }, yer, kati = otomatik)
        sonHareket = t
        if (dinlemeAn < 0) dinlemeAn = t
    }

    private fun bolumBitti(): OturumCiktisi {
        val farzdi = farzda
        // Fazla rekâtla biten farz kendiliğinden işaretlenmez.
        if (farzdi && fazla) { bitti = true; return OturumCiktisi(BITTI, son = OturumSonu.FAZLA) }
        if (farzdi) farzTamam = true
        bolum++
        if (bolum >= bolumler.size) { bitti = true; return OturumCiktisi(BITTI, farzdi, OturumSonu.TAMAM) }
        if (farzda) farzBaslangic = t
        return OturumCiktisi(BITTI, farzdi)
    }

    private fun zaman(s: RekatSayaci): OturumCiktisi? {
        val sessiz = t - sonHareket
        if (otomatik && !sayildi && !s.yerde) return sureDoldu()
        return when {
            // Son oturuştan sonra kalkmadan tesbihatta oturuyor.
            s.yerde && sessiz > TESBIHAT_SN && s.oturaraktanTamamMi() -> oturarakBitti()
            sessiz > HAREKETSIZ_SN -> bitir()
            else -> null
        }
    }

    private fun oturarakBitti(): OturumCiktisi {
        val c = bolumBitti()
        bitti = true
        return c.copy(son = if (farzTamam) OturumSonu.TAMAM else OturumSonu.BOS)
    }

    private fun sureDoldu(): OturumCiktisi? {
        val sinir = if (otomatik) izlemeSuresi else CEBE_KONMADI_SN
        if (t < sinir) return null
        bitti = true
        return OturumCiktisi(son = OturumSonu.BOS)
    }

    /** Cepten çıktı, hareketsiz kaldı ya da kişi durdurdu. */
    fun bitir(): OturumCiktisi {
        if (bitti) return OturumCiktisi()
        val s = sayac
        if (s != null && s.oturaraktanTamamMi() && !fazla) return oturarakBitti()
        bitti = true
        val son = when {
            farzTamam -> OturumSonu.TAMAM
            fazla -> OturumSonu.FAZLA
            // Farz bölümünde en az bir rekât kılındıysa namaz başlamıştı.
            // Kendiliğinden açılan izlemede tek rekât başka bir hareket olabilir: sorulmaz.
            s != null && farzda && sayildi && (s.rekat > 2 || s.yerde || !otomatik) -> OturumSonu.YARIM
            else -> OturumSonu.BOS
        }
        return OturumCiktisi(son = son)
    }

    companion object {
        const val BITTI = -1
        const val FAZLA = -2

        private const val CEBE_YERLESTI_SN = 1.5
        private const val YAKINLIK_BEKLE_SN = 25.0
        private const val CEPTEN_CIKTI_SN = 2.0
        private const val HAZIRLIK_SN = 3.0
        private const val CEBE_KONMADI_SN = 5 * 60.0
        private const val HAREKETSIZ_SN = 8 * 60.0
        private const val TESBIHAT_SN = 90.0
        private const val SECDE_EN_UZUN_SN = 90.0
        private const val EN_UZUN_SN = 2 * 3600.0
        /** Dinlemeye başlayınca bu kadar sürede yere inildiyse ilk rekâtın başı görülmemiştir. */
        private const val BASLAMIS_SN = 90.0
        private const val GEC_SESSIZ_SN = 150.0
        /** Telefon cebe bundan sonra konduysa kişi o an namazda değildi. */
        private const val CEPTE_BASLADI_SN = 5.0
        /** Kendiliğinden açılmada ilk inişten geriye: kıyam ve rükûnun yaklaşık süresi. */
        private const val ILK_KIYAM_SN = 60.0

        /** Bekle, titre, bekle, titre… (ms). Sayı kadar kısa; bitiş tek uzun; fazla üç uzun. */
        fun desen(titresim: Int, guc: TitresimGucu = TitresimGucu.ORTA): LongArray = when {
            titresim > 0 -> LongArray(titresim * 2) { if (it == 0) 0L else if (it % 2 == 1) guc.kisaMs else 230L }
            titresim == BITTI -> longArrayOf(0, 800)
            titresim == FAZLA -> longArrayOf(0, 600, 250, 600, 250, 600)
            else -> longArrayOf()
        }
    }
}
