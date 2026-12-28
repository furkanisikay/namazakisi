package com.furkanisikay.namazakisi.cekirdek

import org.json.JSONArray
import org.json.JSONObject

/**
 * Duvar kâğıdı ANLARI (namazda, camide, cuma, çıkış, iftar, bayram) — JS `core/icerik/duvarAnlari.ts`
 * ikizi, SAF (JVM testi: DuvarAnlariTest, örnek `duvar-tasarim-ornek.json > an`). Ayet, durum yazısı
 * ve saatle bilinen pencereler yükle gelir; namazda ve camide hâlini yalnız native bilir.
 */
enum class DuvarAni(val kod: String) {
    NAMAZDA("namazda"), CAMIDE("camide"), CUMA("cuma"), CIKIS("cikis"), IFTAR("iftar"), BAYRAM("bayram");

    /** Gündüz resminin adı (`assets/duvar-anlar/<ad>.webp`); çıkış cumanın sahnesini kullanır. */
    val resim: String get() = if (this == CIKIS) CUMA.kod else kod

    companion object {
        fun coz(kod: Any?): DuvarAni? = values().firstOrNull { it.kod == kod }
    }
}

/** [durum]: durum yazısı görünsün mü; [kilitY]/[anaY]: yazının dikey merkezi, `null` = ayetin hemen üstünde. */
data class DuvarAnAyari(val acik: Boolean = true, val durum: Boolean = true, val kilitY: Double? = null, val anaY: Double? = null)

/** Saatle bilinen an, [bas, bit) epoch ms. */
data class AnPenceresi(val an: DuvarAni, val bas: Long, val bit: Long)

/** [resim]: çizilecek dosyanın adı (o anki ışıkla, [DuvarAnlari.resim]). */
data class AnIcerigi(val an: DuvarAni, val kayit: AyetKaydi, val durum: String, val resim: String = an.resim)

data class DuvarAnlariYuku(val icerik: Map<DuvarAni, AnIcerigi> = emptyMap(), val pencereler: List<AnPenceresi> = emptyList())

/** Native hâllerin bitişi (epoch ms) ya da `null`. */
data class NativeAnDurumu(val namazda: Long? = null, val camide: Long? = null, val camideCuma: Boolean = false)

data class YerlesimAsamasi(val adimlar: List<Double>, val arapca: Boolean, val merkez: Double, val bantlar: List<Bant>)

object DuvarAnlari {
    const val RESIM_GENISLIK = 1080.0
    const val RESIM_YUKSEKLIK = 2400.0
    /** Konunun (seccade, mihrap, cami) resimdeki üst sınırı. */
    const val KONU_UST = 0.61
    const val DURUM_BOSLUGU = 0.012
    /** Yazı konuya değince arkasına konan siyah perdenin opaklığı. */
    const val PERDE = 0.5

    // Durum yazısı (412 tasarım px; satır yüksekliği boyun katı).
    const val DURUM_BOYUT = 17.0
    const val DURUM_SATIR = 1.3
    const val DURUM_ALT = 12.0
    const val DURUM_RENK: Int = 0xFFFFE3A6.toInt()

    /** Bütün küçültme adımları (JS `KUCULTME_ADIMLARI`) ve konunun üstünde kalırken izin verilenler. */
    val ADIMLAR: List<Double> = listOf(1.0, 0.94, 0.88, 0.82, 0.76, 0.7, 0.64, 0.58)
    val DAR_ADIMLAR: List<Double> = ADIMLAR.take(6)

    // Ölçülmemiş kilit saati markaya göre (JS `AN_SAATI`): Pixel/AOSP ortada, öteki arayüzler üstte.
    val SAAT_ORTA = SaatAlani(0.33, 0.65)
    val SAAT_UST = SaatAlani(0.08, 0.33)
    /** Pixel/AOSP tarih satırının altı; Android kilitte duvar kâğıdını ~%8 büyüttüğü için yazı kenara kayar. */
    const val UST_SINIR = 0.135
    val ORTA_MARKALAR = listOf("google", "Android", "motorola", "Sony", "Nokia", "Fairphone")

    // --- Ayrıştırma ---------------------------------------------------------------------------

    fun ayarCoz(o: JSONObject?): DuvarAnAyari {
        fun y(ad: String): Double? = DuvarTasarimi.sayi(o?.opt(ad))?.let { minOf(1.0, maxOf(0.0, it)) }
        return DuvarAnAyari(o?.opt("acik") != false, o?.opt("durum") != false, y("kilitY"), y("anaY"))
    }

    fun yukCoz(o: JSONObject?): DuvarAnlariYuku {
        if (o == null) return DuvarAnlariYuku()
        val icerik = o.optJSONObject("icerik")
        return DuvarAnlariYuku(
            DuvarAni.values().mapNotNull { an ->
                val k = icerik?.optJSONObject(an.kod) ?: return@mapNotNull null
                GununAyetiKurallari.kaydiCoz(k)?.let { AnIcerigi(an, it, k.optString("durum")) }
            }.associateBy { it.an },
            pencerelerCoz(o.optJSONArray("pencereler")),
        )
    }

    fun pencerelerCoz(d: JSONArray?): List<AnPenceresi> = (0 until (d?.length() ?: 0)).mapNotNull { i ->
        val p = d?.optJSONObject(i) ?: return@mapNotNull null
        val an = DuvarAni.coz(p.opt("an")) ?: return@mapNotNull null
        AnPenceresi(an, p.optLong("bas"), p.optLong("bit"))
    }

    // --- Seçim --------------------------------------------------------------------------------

    /** Camide → namazda → pencereler (en son başlayan); cuma saatinde ilk ikisi de cuma sahnesidir. */
    fun sec(simdiMs: Long, pencereler: List<AnPenceresi>, durum: NativeAnDurumu): DuvarAni? {
        val pencere = pencereler.filter { simdiMs >= it.bas && simdiMs < it.bit }.maxByOrNull { it.bas }?.an
        val cuma = pencere == DuvarAni.CUMA
        if (durum.camide != null && durum.camide > simdiMs) return if (durum.camideCuma || cuma) DuvarAni.CUMA else DuvarAni.CAMIDE
        if (durum.namazda != null && durum.namazda > simdiMs) return if (cuma) DuvarAni.CUMA else DuvarAni.NAMAZDA
        return pencere
    }

    fun sonrakiSinir(simdiMs: Long, pencereler: List<AnPenceresi>, durum: NativeAnDurumu): Long? =
        (pencereler.flatMap { listOf(it.bas, it.bit) } + listOfNotNull(durum.namazda, durum.camide)).filter { it > simdiMs }.minOrNull()

    /** Şu an çizilecek an; ayar kapalıysa, an yoksa ya da yükte içeriği yoksa `null` (günün ayeti). */
    fun etkin(yuk: GununAyetiYuku, simdiMs: Long, durum: NativeAnDurumu): AnIcerigi? =
        if (!yuk.duvar.an.acik) null else sec(simdiMs, yuk.anlar.pencereler, durum)?.let { yuk.anlar.icerik[it] }
            ?.let { it.copy(resim = resim(it.an, simdiMs, GununAyetiKurallari.gecerliKayit(yuk.plan, simdiMs)?.vakitler)) }

    /** Bu kadar eski vakitler (plan bitmiş) güneşin yerini söyleyemez. */
    private const val VAKIT_OMRU_MS = 25 * 60 * 60_000L

    /** Sahne resminin adı: pencereden görünen gök o anın göğüdür; vakit yoksa ya da eskiyse gündüz. JS `anResmi`. */
    fun resim(an: DuvarAni, simdiMs: Long, vakitler: List<Long>?): String {
        if (vakitler == null || simdiMs - vakitler[0] >= VAKIT_OMRU_MS) return an.resim
        val gok = DuvarTasarimi.vaktinGogu(simdiMs, vakitler)
        val gece = gok == DuvarGogu.IMSAK || gok == DuvarGogu.AKSAM || gok == DuvarGogu.YATSI
        return when {
            an == DuvarAni.NAMAZDA && gece -> "${an.resim}-${gok.kod}"
            an == DuvarAni.CAMIDE && gece -> "${an.resim}-gece"
            an == DuvarAni.BAYRAM && gok == DuvarGogu.IMSAK -> "${an.resim}-${gok.kod}"
            else -> an.resim
        }
    }

    /** An sürerken sahnenin ışığının değişeceği ilk vakit; değişmeyecekse `null`. */
    fun sonrakiIsikMs(yuk: GununAyetiYuku, simdiMs: Long, durum: NativeAnDurumu): Long? {
        val an = etkin(yuk, simdiMs, durum) ?: return null
        val v = GununAyetiKurallari.gecerliKayit(yuk.plan, simdiMs)?.vakitler ?: return null
        return v.firstOrNull { it > simdiMs && resim(an.an, it, v) != an.resim }
    }

    // --- Yerleşim -----------------------------------------------------------------------------

    fun saatAlani(ekran: DuvarEkrani, olculen: SaatAlani?, marka: String): SaatAlani? = when {
        ekran != DuvarEkrani.KILIT -> null
        olculen != null -> olculen
        marka in ORTA_MARKALAR -> SAAT_ORTA
        else -> SAAT_UST
    }

    /** Anın yazı bantları: kilitte tarih satırının altından başlar. JS `anBantlari`. */
    fun bantlar(ekran: DuvarEkrani, olculen: SaatAlani?, marka: String): List<Bant> {
        val hepsi = DuvarTasarimi.izinliBantlar(ekran, saatAlani(ekran, olculen, marka))
        if (ekran != DuvarEkrani.KILIT) return hepsi
        return hepsi.map { Bant(maxOf(it.ust, UST_SINIR), it.alt) }.filter { it.alt - it.ust >= DuvarTasarimi.EN_DAR_BANT }.ifEmpty { hepsi }
    }

    /** Resmin ekrandaki yeri (px): ekranı kaplar, ALTA yaslanır, yatayda ortalanır. */
    fun resimYeri(ekranG: Double, ekranY: Double): Dikdortgen {
        val olcek = maxOf(ekranG / RESIM_GENISLIK, ekranY / RESIM_YUKSEKLIK)
        val g = RESIM_GENISLIK * olcek
        val y = RESIM_YUKSEKLIK * olcek
        return Dikdortgen((ekranG - g) / 2, ekranY - y, g, y)
    }

    /** Konunun ekrandaki üst sınırı (kesir). */
    fun konuUstu(ekranG: Double, ekranY: Double): Double = resimYeri(ekranG, ekranY).let { (it.y + KONU_UST * it.yukseklik) / ekranY }

    fun konuUstuBantlar(bantlar: List<Bant>, konu: Double): List<Bant> =
        bantlar.map { Bant(it.ust, minOf(it.alt, konu)) }.filter { it.alt - it.ust >= DuvarTasarimi.EN_DAR_BANT }

    /** En yüksek bant (eşitlikte üstteki). */
    fun enGenis(bantlar: List<Bant>): Bant = bantlar.reduce { a, x -> if (x.alt - x.ust > a.alt - a.ust) x else a }

    /** Denenecek yerleşimler, sırayla; ilk sığan kazanır. JS `yerlesimAsamalari`. */
    fun asamalar(arapca: Boolean, mealVar: Boolean, merkez: Double, bantlar: List<Bant>, darBantlar: List<Bant>): List<YerlesimAsamasi> {
        val arapcalar = if (arapca && mealVar) listOf(true, false) else listOf(arapca || !mealVar)
        val dar = if (darBantlar.isEmpty()) emptyList() else {
            val orta = enGenis(darBantlar).let { (it.ust + it.alt) / 2 }
            arapcalar.map { YerlesimAsamasi(DAR_ADIMLAR, it, orta, darBantlar) }
        }
        return dar + arapcalar.map { YerlesimAsamasi(ADIMLAR, it, merkez, bantlar) }
    }

    /**
     * Ayrı taşınan durum yazısının üst kenarı: ayetin yeri (iki yanda [DURUM_BOSLUGU] payla) çıkarılmış
     * bantlarda istenen merkeze en yakın yer; sığmıyorsa `null` (yazı ayetin bloğuna döner).
     */
    fun durumYeri(merkez: Double, yukseklik: Double, bantlar: List<Bant>, ayetUst: Double, ayetAlt: Double): Double? =
        DuvarTasarimi.yaziYerlesimi(
            merkez, yukseklik,
            bantlar.flatMap { listOf(Bant(it.ust, minOf(it.alt, ayetUst - DURUM_BOSLUGU)), Bant(maxOf(it.ust, ayetAlt + DURUM_BOSLUGU), it.alt)) }
                .filter { it.alt - it.ust > 0 },
        )?.ust

    fun konuyaDegiyor(alt: Double, konu: Double): Boolean = alt > konu + 0.005
}
