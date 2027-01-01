package com.furkanisikay.namazakisi.tv.cekirdek

import java.time.Instant
import java.time.LocalDate
import java.time.LocalTime
import java.time.ZoneId

/** Ekranın kendiliğinden döndüğü an. SAF; hiçbiri yoksa ana ekran olağan hâlindedir. */
sealed interface An {
    /** Kişi bu anı kapatınca yalnız bu an susar. */
    val anahtar: String

    data class VakitGirdi(val vakit: Vakit, val girisMs: Long, val iftar: Boolean) : An { override val anahtar = "vakit-$girisMs" }
    data class Iftar(val hedefMs: Long) : An { override val anahtar = "iftar-$hedefMs" }
    data class Sahur(val hedefMs: Long) : An { override val anahtar = "sahur-$hedefMs" }
    data class Bayram(val gun: LocalDate, val namazMs: Long?) : An { override val anahtar = "bayram-$gun" }
    data class Cuma(val ogleMs: Long, val cikisMs: Long?) : An { override val anahtar = "cuma-$ogleMs" }
    /** Ramazan gecesi, yatsıdan sonra. */
    data class Teravih(val gun: LocalDate, val ilkGece: Boolean) : An { override val anahtar = "teravih-$gun" }
    /** Yarın oruç tutulan günlerden; akşam bir kez sorulur. */
    data class OrucSorusu(val gun: LocalDate, val tur: OrucTuru) : An { override val anahtar = "oruc-$gun" }
}

object AnlikSahne {
    private const val DK = 60_000L
    const val VAKIT_GIRDI_MS = 10 * DK
    const val IFTAR_ONCESI_MS = 45 * DK
    const val SAHUR_ONCESI_MS = 60 * DK
    const val CUMA_ONCESI_MS = 90 * DK
    /** Yatsının sahnesi bitince teravih; farz ile son sünnete yer kalır. */
    const val TERAVIH_MS = 70 * DK
    private val ORUC_SORUSU = LocalTime.of(20, 30)..LocalTime.of(23, 30)

    /**
     * @param orucluMu Ramazan ya da evin "Evet" dediği gün.
     * @param orucSorusu Yarın oruç sorulacaksa türü.
     * @param kapatilanlar Kişinin kapattığı anların anahtarları.
     * @param vakitSahnesi "Vakit girince" ayarı; kapalıysa yalnız vakit girdi sahnesi susar.
     */
    fun karar(
        durum: PanoDurumu,
        simdiMs: Long,
        bolge: ZoneId,
        ramazanMi: (LocalDate) -> Boolean,
        bayramMi: (LocalDate) -> Boolean,
        bayramNamaziMs: (LocalDate) -> Long?,
        cumaCikisMs: Long?,
        vakitSahnesi: Boolean,
        kapatilanlar: Set<String>,
        orucluMu: (LocalDate) -> Boolean = ramazanMi,
        orucSorusu: (LocalDate) -> OrucTuru? = { null },
    ): An? = adaylar(durum, simdiMs, bolge, ramazanMi, bayramMi, bayramNamaziMs, cumaCikisMs, vakitSahnesi, orucluMu, orucSorusu)
        .firstOrNull { it.anahtar !in kapatilanlar }

    private fun adaylar(
        durum: PanoDurumu, simdiMs: Long, bolge: ZoneId, ramazanMi: (LocalDate) -> Boolean, bayramMi: (LocalDate) -> Boolean,
        bayramNamaziMs: (LocalDate) -> Long?, cumaCikisMs: Long?, vakitSahnesi: Boolean, orucluMu: (LocalDate) -> Boolean,
        orucSorusu: (LocalDate) -> OrucTuru?,
    ) = sequence {
        val simdi = Instant.ofEpochMilli(simdiMs).atZone(bolge)
        val bugun = simdi.toLocalDate()
        val giris = durum.vakitler.saat(durum.aktif)
        if (vakitSahnesi && durum.aktif != Vakit.GUNES && simdiMs - giris in 0 until VAKIT_GIRDI_MS) {
            yield(An.VakitGirdi(durum.aktif, giris, durum.aktif == Vakit.AKSAM && orucluMu(bugun)))
        }
        if (durum.siradaki == Vakit.AKSAM && durum.kalanMs <= IFTAR_ONCESI_MS && orucluMu(bugun)) yield(An.Iftar(durum.siradakiMs))
        if (durum.siradaki == Vakit.IMSAK && durum.kalanMs <= SAHUR_ONCESI_MS) {
            val gun = Instant.ofEpochMilli(durum.siradakiMs).atZone(bolge).toLocalDate()
            if (orucluMu(gun)) yield(An.Sahur(durum.siradakiMs))
        }
        // Teravih ertesi günün orucunun gecesindedir: ilk gece Ramazan'dan bir gün önce, son gün bayram gecesidir, kılınmaz.
        if (durum.aktif == Vakit.YATSI && simdiMs - giris in VAKIT_GIRDI_MS until TERAVIH_MS && ramazanMi(durum.tarih.plusDays(1))) {
            yield(An.Teravih(durum.tarih, ilkGece = !ramazanMi(durum.tarih)))
        }
        if (durum.tarih == bugun && bayramMi(bugun)) {
            val namaz = bayramNamaziMs(bugun)
            if (simdiMs < (namaz ?: durum.vakitler.ogle)) yield(An.Bayram(bugun, namaz))
        }
        if (durum.cuma && durum.vakitler.ogle - simdiMs in 1..CUMA_ONCESI_MS) yield(An.Cuma(durum.vakitler.ogle, cumaCikisMs))
        if (durum.aktif >= Vakit.AKSAM && durum.tarih == bugun && simdi.toLocalTime() in ORUC_SORUSU) {
            val yarin = bugun.plusDays(1)
            orucSorusu(yarin)?.let { yield(An.OrucSorusu(yarin, it)) }
        }
    }

    /** Gece: yatsıdan bir saat sonra, en erken 23.00'te ekran kısılır; imsakta açılır. */
    fun gece(durum: PanoDurumu, simdiMs: Long, bolge: ZoneId): Boolean =
        durum.aktif == Vakit.YATSI && simdiMs >= maxOf(
            durum.vakitler.yatsi + 60 * DK,
            durum.tarih.atTime(23, 0).atZone(bolge).toInstant().toEpochMilli(),
        )

    /** Arka plandaki gök: güneş doğduktan 90 dk sonra öğle göğüne döner. */
    fun gok(durum: PanoDurumu, simdiMs: Long): Vakit =
        if (durum.aktif == Vakit.GUNES && simdiMs - durum.vakitler.gunes > 90 * DK) Vakit.OGLE else durum.aktif
}
