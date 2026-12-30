package com.furkanisikay.namazakisi.tv.cekirdek

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test
import java.io.File
import java.time.LocalDate
import java.time.LocalDateTime
import java.time.ZoneId

/** İzlemeden önce, kıble yönü ve imsakiye günleri. */
class YeniEkranlarTest {
    private val bolge = ZoneId.of("Europe/Istanbul")
    private fun ms(an: String) = LocalDateTime.parse(an).atZone(bolge).toInstant().toEpochMilli()
    private fun durum(an: String) = PanoHesabi.hesapla(ms(an), bolge) { VakitHesabi.hesapla(41.01, 28.95, it) }

    @Test
    fun `film bitince ikindiye ne kaldigini soyler, vakit cikiyorsa once namaz onerir`() {
        // 29 Aralık İstanbul: akşam 17.4x.
        val an = "2026-12-29T16:12:00"
        val d = durum(an)
        val yarim = Izleme.karar(d, ms(an), 30)
        assertEquals(Izleme.Hal.KALIYOR, yarim.hal)
        assertEquals(Vakit.IKINDI, yarim.vakit)
        assertEquals(d.siradakiMs, ms(an) + 30 * 60_000L + yarim.kalanMs)
        assertEquals(false, yarim.once)
        val uzun = Izleme.karar(d, ms(an), 120)
        assertEquals(Izleme.Hal.CIKIYOR to true, uzun.hal to uzun.once)
        assertEquals(listOf(Vakit.AKSAM), Izleme.girisler(d, ms(an), ms(an) + 100 * 60_000L).map { it.first })
    }

    @Test
    fun `namaz payi kalmiyorsa cikmasa da once kilmak onerilir`() {
        val d = durum("2026-12-29T16:12:00")
        val simdi = d.siradakiMs - 65 * 60_000L
        assertEquals(Izleme.Hal.KALIYOR to true, Izleme.karar(d, simdi, 60).let { it.hal to it.once })
    }

    @Test
    fun `ikindi kerahate dusuyorsa once kilmak onerilir ve kerahat soylenir`() {
        val d = durum("2026-12-29T16:12:00")
        val s = Izleme.karar(d, d.siradakiMs - 75 * 60_000L, 60)
        assertEquals(listOf(Izleme.Hal.KALIYOR, true, d.siradakiMs - Kerahat.GURUB_DK * 60_000L), listOf(s.hal, s.once, s.kerahatMs))
        assertNull(Izleme.karar(d, d.siradakiMs - 90 * 60_000L, 60).kerahatMs)
    }

    @Test
    fun `gunes dogduktan sonra ogleye bakar, gece yarini imsaki gorur`() {
        val sabah = "2026-12-29T10:00:00"
        assertEquals(Izleme.Sonuc(Izleme.Hal.VAR, Vakit.OGLE, durum(sabah).siradakiMs - ms(sabah) - 30 * 60_000L, false), Izleme.karar(durum(sabah), ms(sabah), 30))
        val oglen = "2026-12-29T12:30:00"
        assertEquals(Izleme.Hal.GIRIYOR, Izleme.karar(durum(oglen), ms(oglen), 120).hal)
        val gece = "2026-12-30T05:30:00"
        assertEquals(Izleme.Hal.CIKIYOR to Vakit.YATSI, Izleme.karar(durum(gece), ms(gece), 120).let { it.hal to it.vakit })
        assertEquals(listOf(Vakit.IMSAK), Izleme.girisler(durum(gece), ms(gece), ms(gece) + 120 * 60_000L).map { it.first })
    }

    @Test
    fun `kible yonu televizyona bakana gore soylenir, tam tur doner`() {
        assertEquals(
            listOf(KibleYonu.ON, KibleYonu.SAG_ON, KibleYonu.SAG, KibleYonu.SAG_ARKA, KibleYonu.ARKA, KibleYonu.SOL_ARKA, KibleYonu.SOL, KibleYonu.SOL_ON),
            listOf(15, 45, 90, 135, 180, 225, -90, 315).map(KibleYonu::bul),
        )
        assertEquals(KibleYonu.ON, KibleYonu.bul(720))
    }

    @Test
    fun `imsakiye Ramazandan bir hafta once gelir, bayramda gider`() {
        val o = OzelGunler.coz(File("src/main/assets/tv-tablo.json").readText())
        assertNull(o.imsakiye(LocalDate.parse("2027-01-31")))
        assertEquals(LocalDate.parse("2027-02-08")..LocalDate.parse("2027-03-08"), o.imsakiye(LocalDate.parse("2027-02-01")))
        assertEquals(LocalDate.parse("2027-02-08")..LocalDate.parse("2027-03-08"), o.imsakiye(LocalDate.parse("2027-03-08")))
        assertNull(o.imsakiye(LocalDate.parse("2027-03-09")))
    }
}
