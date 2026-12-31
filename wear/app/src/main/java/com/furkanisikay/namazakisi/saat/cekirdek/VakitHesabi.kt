package com.furkanisikay.namazakisi.saat.cekirdek

import java.time.Instant
import java.time.ZoneId
import java.time.format.DateTimeFormatter

/**
 * Saatin SAF hesap çekirdeği (issue #269) — Android'e bağımlı değil, JVM birim
 * testinde koşar. Zaman (`simdi`) ve bugünün tarihi (`bugun`) ENJEKTE edilir.
 *
 * Kurallar telefonla AYNI:
 * - Aktif gün: şu an < bugünün imsakı ise DÜN (yatsı sürüyor) — `aktifGunuHesapla`.
 * - Kerahat: güneş + şuruk, öğle − istiva, akşam − gurub (dakikalar yükten gelir;
 *   `KazaHesaplayiciServisi.mekruhVakitKontrolEt` ile aynı kaynak). UYAR, ENGELLEME.
 */
object VakitHesabi {

    /**
     * Görünen TÜRKÇE adlar — sabit harita (Türkçe büyük/küçük harf dönüşümü yapılmaz).
     * Başka dil için [ad] (`SaatDili`); `ad` özellikleri Türkçedir (testler/eski çağıranlar).
     */
    val ADLAR = mapOf(
        "imsak" to "Sabah", "gunes" to "Güneş", "ogle" to "Öğle",
        "ikindi" to "İkindi", "aksam" to "Akşam", "yatsi" to "Yatsı",
    )

    /** Vaktin [dil]deki görünen adı. */
    fun ad(vakit: String, dil: String = "tr"): String = saatDili(dil).vakitAdi(vakit)

    data class VakitAni(val tarih: String, val vakit: String, val ms: Long) {
        val ad: String get() = ADLAR[vakit] ?: vakit

        fun ad(dil: String): String = VakitHesabi.ad(vakit, dil)
    }

    data class Satir(
        val tarih: String,
        val vakit: String,
        val ad: String,
        val ms: Long,
        /** Vakit girdi mi? (girmeyen vakit işaretlenemez) */
        val girdi: Boolean,
        val kilindi: Boolean,
        /** Saatte işaretlendi, telefondan onay bekleniyor */
        val esitleniyor: Boolean,
        /** İşaretlenebilir mi? (vakti girdi, kılınmadı, onay beklemiyor) */
        val isaretlenebilir: Boolean,
    )

    fun tumVakitler(yuk: Yuk): List<VakitAni> =
        yuk.gunler.flatMap { g -> VAKITLER.map { VakitAni(g.tarih, it, g.vakitler.getValue(it)) } }
            .sortedBy { it.ms }

    fun siradaki(yuk: Yuk, simdi: Long): VakitAni? = tumVakitler(yuk).firstOrNull { it.ms > simdi }

    /**
     * GÜNEŞ NAMAZ DEĞİLDİR, sabahın ÇIKIŞ sınırıdır. Sınır olarak zaman çizelgesinde,
     * sayılan anda (sabah güneşe doğru sayar) ve kerahatte kalır; "sıradaki namaz", vakit
     * listesi, Kıldım ve gün sayımı gibi NAMAZ soran her yüzeyden düşer. Telefonun
     * `aktifVakitBul` kararıyla aynı: güneş→öğle arasında sıradaki ÖĞLEDİR.
     */
    fun namazMi(vakit: String): Boolean = vakit != "gunes"

    /** Şu andan sonraki ilk NAMAZ vakti (güneş atlanır) — "Sıradaki vakit" tile'ı bunu okur. */
    fun siradakiNamaz(yuk: Yuk, simdi: Long): VakitAni? =
        tumVakitler(yuk).firstOrNull { it.ms > simdi && namazMi(it.vakit) }

    fun simdiki(yuk: Yuk, simdi: Long): VakitAni? = tumVakitler(yuk).lastOrNull { it.ms <= simdi }

    /** Şu anki vakit penceresinin ilerlemesi [0,1]; bilinmiyorsa null. */
    fun ilerleme(yuk: Yuk, simdi: Long): Float? {
        val bas = simdiki(yuk, simdi) ?: return null
        val son = siradaki(yuk, simdi) ?: return null
        val uzunluk = (son.ms - bas.ms).toFloat()
        if (uzunluk <= 0f) return null
        return ((simdi - bas.ms) / uzunluk).coerceIn(0f, 1f)
    }

    /**
     * Ekranın sorusu: "içinde bulunduğum vakit ne zaman çıkıyor?" — ana ekran yayı ve
     * sayacı, "Bugün" tile'ı, vakit listesi şeridi ve komplikasyonlar YALNIZ bunu okur.
     *
     * Mod kuralı TEK yerde (`KalanSure.mod`): farz vakti sürüyorsa o vaktin ÇIKIŞINA,
     * güneş→öğle arasında (farz yok) öğlenin GİRİŞİNE sayılır; önceki vakit bilinmiyorsa
     * (yükün ilk anı) sıradakinin girişine.
     */
    data class SayilanAn(
        val mod: KalanSure.Mod,
        /** Sayılan vakit: çıkışta şu anki vakit, girişte gelecek vakit. */
        val vakit: String,
        /** Sayılan vaktin günü — gece yarısından sonra süren yatsı DÜNE aittir. */
        val tarih: String,
        /** Aralığın başı; yükün ilk anında bilinmez (null). */
        val baslangic: Long?,
        /** Sayılan an (çıkışta sıradakinin girişi = bu vaktin çıkışı). */
        val hedef: Long,
        val siradaki: VakitAni,
    ) {
        val ad: String get() = ADLAR[vakit] ?: vakit

        fun ad(dil: String): String = VakitHesabi.ad(vakit, dil)

        fun kalanMs(simdi: Long): Long = (hedef - simdi).coerceAtLeast(0L)

        /** Kalan kısım [0,1]; başlangıç bilinmiyorsa 1 (yay dolu). */
        fun kalanOran(simdi: Long): Float {
            val bas = baslangic ?: return 1f
            val uzunluk = (hedef - bas).toFloat()
            if (uzunluk <= 0f) return 0f
            return ((hedef - simdi) / uzunluk).coerceIn(0f, 1f)
        }

        /** Vaktin son `SaatPaleti.ACIL_ESIK_DK` dakikası (yalnız çıkışa sayarken). */
        fun acilMi(simdi: Long): Boolean =
            mod == KalanSure.Mod.CIKIS && hedef - simdi <= SaatPaleti.ACIL_ESIK_DK * DK
    }

    fun sayilanAn(onceki: VakitAni?, siradaki: VakitAni): SayilanAn =
        when (KalanSure.mod(onceki?.vakit)) {
            KalanSure.Mod.CIKIS -> SayilanAn(KalanSure.Mod.CIKIS, onceki!!.vakit, onceki.tarih, onceki.ms, siradaki.ms, siradaki)
            KalanSure.Mod.GIRIS -> SayilanAn(KalanSure.Mod.GIRIS, siradaki.vakit, siradaki.tarih, onceki?.ms, siradaki.ms, siradaki)
        }

    /** Yük bittiyse (sıradaki vakit yok) null → "telefonunuzda açın" durumu. */
    fun sayilanAn(yuk: Yuk, simdi: Long): SayilanAn? {
        val siradaki = siradaki(yuk, simdi) ?: return null
        return sayilanAn(simdiki(yuk, simdi), siradaki)
    }

    /**
     * İkindinin son `gurubDk` dakikası (gurub kerahati) — yalnız ikindinin ÇIKIŞINA
     * sayarken; `kerahatMi` ile aynı kaynak (akşam − gurub). Kerahat UYARIDIR, engel değil.
     */
    fun kerahatBandi(yuk: Yuk, s: SayilanAn): Pair<Long, Long>? {
        if (s.mod != KalanSure.Mod.CIKIS || s.vakit != "ikindi" || yuk.kerahat.gurubDk <= 0) return null
        return (s.hedef - yuk.kerahat.gurubDk * DK) to s.hedef
    }

    fun aktifGun(yuk: Yuk, simdi: Long, bugun: String): String {
        val idx = yuk.gunler.indexOfFirst { it.tarih == bugun }
        if (idx < 0) return bugun
        val imsak = yuk.gunler[idx].vakitler.getValue("imsak")
        return if (simdi < imsak && idx > 0) yuk.gunler[idx - 1].tarih else bugun
    }

    fun kerahatMi(yuk: Yuk, simdi: Long): Boolean {
        val dk = 60_000L
        return yuk.gunler.any { g ->
            val gunes = g.vakitler.getValue("gunes")
            val ogle = g.vakitler.getValue("ogle")
            val aksam = g.vakitler.getValue("aksam")
            (simdi in gunes..gunes + yuk.kerahat.surukDk * dk) ||
                (simdi in ogle - yuk.kerahat.istivaDk * dk..ogle) ||
                (simdi in aksam - yuk.kerahat.gurubDk * dk..aksam)
        }
    }

    /**
     * Aktif günün BEŞ NAMAZ satırı (güneş namaz değildir, listede yok). `bekleyen` = saatte işaretlenip telefonda henüz
     * onaylanmamış "<tarih>_<vakit>" kimlikleri ve geri alınanların [geriKimligi]'leri (iyimser gösterim).
     */
    fun satirlar(yuk: Yuk, simdi: Long, bugun: String, bekleyen: Set<String>): List<Satir> {
        val tarih = aktifGun(yuk, simdi, bugun)
        val gun = yuk.gunler.firstOrNull { it.tarih == tarih } ?: return emptyList()
        return VAKITLER.filter { namazMi(it) }.map { v ->
            val ms = gun.vakitler.getValue(v)
            val kilindiTelefonda = v in gun.kilinan && geriKimligi(tarih, v) !in bekleyen
            val bekliyor = !kilindiTelefonda && "${tarih}_$v" in bekleyen
            Satir(
                tarih = tarih,
                vakit = v,
                ad = ADLAR[v] ?: v,
                ms = ms,
                girdi = ms <= simdi,
                kilindi = kilindiTelefonda || bekliyor,
                esitleniyor = bekliyor,
                isaretlenebilir = ms <= simdi && !kilindiTelefonda && !bekliyor,
            )
        }
    }

    /**
     * Telefon onaylayınca ya da gün yükten çıkınca bekleyen kimlikleri ayıkla. Günün yükteki
     * SIRASINA bakılmaz: telefon birkaç gün susunca bugün 2., 3. sıraya kayar ve yeni işaret
     * silinirdi.
     */
    fun bekleyeniAyikla(yuk: Yuk, bekleyen: Set<String>): Set<String> =
        bekleyen.filter { id ->
            val geri = geriMi(id)
            val (tarih, vakit) = coz(id)
            val gun = yuk.gunler.firstOrNull { it.tarih == tarih }
            // Kıldım telefonda görününce, geri alma telefondan silinince onaylanmıştır.
            gun != null && (vakit in gun.kilinan) == geri
        }.toSet()

    fun saat(ms: Long, bolge: ZoneId = ZoneId.systemDefault()): String =
        DateTimeFormatter.ofPattern("HH:mm").withZone(bolge).format(Instant.ofEpochMilli(ms))

    /** Anın yerel takvim günü (`YYYY-MM-DD`) — zaman çizelgesindeki her girdinin "bugün"ü. */
    fun tarih(ms: Long, bolge: ZoneId = ZoneId.systemDefault()): String =
        Instant.ofEpochMilli(ms).atZone(bolge).toLocalDate().toString()

    /** "1 sa 12 dk" / "12 dk" / "1 dk'dan az" (İngilizce "1 h 12 min" / "<1 min") */
    fun kalanMetni(ms: Long, dil: String = "tr"): String {
        val d = saatDili(dil)
        val dk = ms / 60_000L
        if (dk < 1) return d.birDakikadanAzKisa
        val sa = dk / 60
        val kalanDk = dk % 60
        // Boşluklar dilden (`birimAyirici`/`parcaAyirici`; Çince "1小时12分钟").
        val b = d.birimAyirici
        return when {
            sa == 0L -> "${kalanDk}${b}${d.birimDk}"
            kalanDk == 0L -> "${sa}${b}${d.birimSa}"
            else -> "${sa}${b}${d.birimSa}${d.parcaAyirici}${kalanDk}${b}${d.birimDk}"
        }
    }

    /** Ekran okuyucu için uzun biçim: "1 saat 58 dakika" / "58 dakika" / "1 dakikadan az". */
    fun kalanSesliMetni(ms: Long, dil: String = "tr"): String {
        val d = saatDili(dil)
        val dk = ms / DK
        if (dk < 1) return d.birDakikadanAzSesli
        val sa = dk / 60
        val kalanDk = dk % 60
        return when {
            sa == 0L -> d.dakikaSesli(kalanDk)
            kalanDk == 0L -> d.saatSesli(sa)
            else -> d.sesliBirlesik(d.saatSesli(sa), d.dakikaSesli(kalanDk))
        }
    }

    private const val DK = 60_000L

    /** Bekleyen kimlik ("<tarih>_<vakit>") */
    fun kimlik(tarih: String, vakit: String) = "${tarih}_$vakit"

    /** Saatte GERİ ALINAN işaretin bekleyen kimliği; aynı vaktin [kimlik]'iyle birlikte durmaz. */
    fun geriKimligi(tarih: String, vakit: String) = "$GERI_ONEKI${kimlik(tarih, vakit)}"

    fun geriMi(id: String): Boolean = id.startsWith(GERI_ONEKI)

    /** Bekleyen kimlik → (tarih, vakit); geri alma öneki atılır. */
    fun coz(id: String): Pair<String, String> =
        id.removePrefix(GERI_ONEKI).let { it.substringBefore('_') to it.substringAfter('_') }

    private const val GERI_ONEKI = "-"
}
