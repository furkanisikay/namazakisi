package com.furkanisikay.namazakisi.tv.cekirdek

import java.time.Instant
import java.time.LocalDate
import java.time.ZoneId

/** Ekranın kendiliğinden döndüğü an. SAF; hiçbiri yoksa ana ekran olağan hâlindedir. */
sealed interface An {
    data class VakitGirdi(val vakit: Vakit, val girisMs: Long, val iftar: Boolean) : An
    data class Iftar(val hedefMs: Long) : An
    data class Sahur(val hedefMs: Long) : An
    data class Bayram(val namazMs: Long?) : An
    data class Cuma(val ogleMs: Long, val cikisMs: Long?) : An
}

object AnlikSahne {
    private const val DK = 60_000L
    const val VAKIT_GIRDI_MS = 10 * DK
    const val IFTAR_ONCESI_MS = 45 * DK
    const val SAHUR_ONCESI_MS = 60 * DK
    const val CUMA_ONCESI_MS = 90 * DK

    /**
     * @param kapatilanMs Kişinin kapattığı "vakit girdi" sahnesinin giriş anı.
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
        kapatilanMs: Long,
    ): An? {
        val bugun = Instant.ofEpochMilli(simdiMs).atZone(bolge).toLocalDate()
        val giris = durum.vakitler.saat(durum.aktif)
        if (vakitSahnesi && durum.aktif != Vakit.GUNES && giris != kapatilanMs && simdiMs - giris in 0 until VAKIT_GIRDI_MS) {
            return An.VakitGirdi(durum.aktif, giris, durum.aktif == Vakit.AKSAM && ramazanMi(bugun))
        }
        if (durum.siradaki == Vakit.AKSAM && durum.kalanMs <= IFTAR_ONCESI_MS && ramazanMi(bugun)) return An.Iftar(durum.siradakiMs)
        if (durum.siradaki == Vakit.IMSAK && durum.kalanMs <= SAHUR_ONCESI_MS) {
            val gun = Instant.ofEpochMilli(durum.siradakiMs).atZone(bolge).toLocalDate()
            if (ramazanMi(gun)) return An.Sahur(durum.siradakiMs)
        }
        if (durum.tarih == bugun && bayramMi(bugun)) {
            val namaz = bayramNamaziMs(bugun)
            if (simdiMs < (namaz ?: durum.vakitler.ogle)) return An.Bayram(namaz)
        }
        if (durum.cuma && durum.vakitler.ogle - simdiMs in 1..CUMA_ONCESI_MS) return An.Cuma(durum.vakitler.ogle, cumaCikisMs)
        return null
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
