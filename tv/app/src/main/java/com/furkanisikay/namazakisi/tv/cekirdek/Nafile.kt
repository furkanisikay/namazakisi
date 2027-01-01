package com.furkanisikay.namazakisi.tv.cekirdek

/** Şu an kılınabilen nafile (telefon ikizi `core/nafile/nafileVakitleri.ts`). SAF. */
enum class Nafile {
    KUSLUK, EVVABIN, TEHECCUD;

    companion object {
        private const val DK = 60_000L

        fun simdi(d: PanoDurumu, simdiMs: Long): Nafile? = when (d.aktif) {
            Vakit.GUNES -> KUSLUK.takeIf { simdiMs in d.vakitler.gunes + 45 * DK..d.vakitler.ogle - 10 * DK }
            Vakit.AKSAM -> EVVABIN
            // Gecenin son üçte biri; yatsı sürerken sıradaki vakit ertesi günün imsakıdır.
            Vakit.YATSI -> TEHECCUD.takeIf { simdiMs >= d.vakitler.aksam + (d.siradakiMs - d.vakitler.aksam) * 2 / 3 }
            else -> null
        }
    }
}
