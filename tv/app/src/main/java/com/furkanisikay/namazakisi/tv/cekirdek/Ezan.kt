package com.furkanisikay.namazakisi.tv.cekirdek

/** "Vakit girince ezan okunsun mu?" Seçilmedikçe ses çıkmaz. */
enum class EzanSecimi(val dosya: String?) {
    YOK(null), YAZI(null), CAMI("ezan/cami.mp3"), YAKIN("ezan/yakin.mp3")
}

/**
 * Ezanın ekrandaki akışı — SAF. Her dilim bir cümledir; kayıtların dilim başları elle
 * ölçüldü (ses düzeyindeki duraklarla uyumlu).
 */
object Ezan {
    /** [cumle]: `Okumalar.ezan` sırası (0-6). */
    class Dilim(val cumle: Int, val basSn: Double, val sonSn: Double)

    private const val TEKBIR = 0
    private const val HAYRUN = 5
    private const val TEVHID = 6
    private val SIRA = listOf(TEKBIR, TEKBIR, 1, 1, 2, 2, 3, 3, 4, 4, TEKBIR, TEVHID)
    /** Sabah ezanında "namaz uykudan hayırlıdır" eklenir. */
    private val SABAH = SIRA.take(10) + listOf(HAYRUN, HAYRUN) + SIRA.drop(10)

    private val CAMI = doubleArrayOf(.5, 7.0, 17.0, 24.0, 34.0, 40.5, 50.5, 58.0, 68.5, 76.0, 86.0, 90.5, 99.5)
    private val YAKIN = doubleArrayOf(.6, 6.1, 11.5, 19.1, 28.8, 37.6, 47.9, 53.7, 60.2, 65.7, 72.0, 77.6, 84.5)
    private const val YAZI_SN = 6.0

    /** Sabah ezanının kaydı yoktur: sabah hep yazıyla geçer. */
    fun ses(secim: EzanSecimi, vakit: Vakit): String? = secim.dosya.takeIf { vakit != Vakit.IMSAK }

    fun dilimler(secim: EzanSecimi, vakit: Vakit): List<Dilim> {
        val baslar = when {
            ses(secim, vakit) == null -> null
            secim == EzanSecimi.CAMI -> CAMI
            else -> YAKIN
        }
        val sira = if (vakit == Vakit.IMSAK) SABAH else SIRA
        return sira.mapIndexed { i, c -> if (baslar != null) Dilim(c, baslar[i], baslar[i + 1]) else Dilim(c, i * YAZI_SN, (i + 1) * YAZI_SN) }
    }

    /** Kaydın [sn] anında okunan dilim; kayıt başlamadan ilk dilim görünür. */
    fun sira(dilimler: List<Dilim>, sn: Double): Int = dilimler.indexOfLast { sn >= it.basSn }.coerceAtLeast(0)

    /** Ezan yalnız vaktin girdiği anda başlar: televizyon sonradan açılırsa geç ezan okunmaz. */
    const val BASLAMA_PAYI_MS = 90_000L
}

/** Cümle bitirenler: Latin, Çince, Arap, Hint (danda), Habeş ve Khmer noktaları. */
private const val NOKTALAR = ".!?\u3002\uFF01\uFF1F\u06D4\u061F\u0964\u1362\u17D4"

/** Noktalama ile ayrılan cümleler; her yazının kendi noktasıyla. */
fun cumlelerine(metin: String): List<String> = Regex("[^$NOKTALAR\\n]+[$NOKTALAR]*")
    .findAll(metin.replace(Regex("(?<=[\\u0E00-\\u0E7F]) "), "\n")) // Tayca cümleyi noktayla değil boşlukla ayırır
    .map { it.value.trim() }.filter { it.any(Char::isLetter) }.toList()
