package com.furkanisikay.namazakisi.cekirdek

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class SabahAlarmiKarariTest {
    private val dk = 60_000L
    private fun an(gun: Int, saat: Int, dakika: Int) = ((gun * 24 + saat) * 60L + dakika) * dk
    private val vakitler = (1..3).flatMap { g ->
        listOf("sabah" to (6 to 50), "gunes" to (8 to 22), "ogle" to (13 to 13), "ikindi" to (15 to 33), "aksam" to (17 to 54), "yatsi" to (19 to 20))
            .map { (kod, s) -> VakitAni(kod, an(g, s.first, s.second), "g$g") }
    }
    private fun karar(simdi: Long, alarm: Long?, gunler: Set<String> = setOf("g2", "g3")) =
        SabahAlarmiKarari.karar(vakitler, simdi, alarm, gunler)

    @Test
    fun gunestenSonrakiAlarmiYatsidaSoyler() {
        val u = karar(an(1, 19, 20), an(2, 9, 0))!!
        assertEquals("g2", u.tarih)
        assertEquals(an(2, 7, 40), u.onerilenMs)
        assertEquals(false, u.aksam)
        assertTrue(karar(an(1, 18, 0), an(2, 9, 0))!!.aksam)
        assertEquals("g2", karar(an(2, 1, 0), an(2, 9, 0))!!.tarih)
    }

    @Test
    fun gerekmeyenYerdeSusar() {
        assertNull(karar(an(1, 20, 0), null))
        assertNull(karar(an(1, 20, 0), an(2, 7, 30)))
        assertNull(karar(an(1, 20, 0), an(2, 14, 0)))
        assertNull(karar(an(1, 16, 0), an(2, 9, 0)))
        // Teheccüd alarmı az önce çaldı, sıradaki güneşten sonra: kişi zaten uyanık.
        assertNull(karar(an(2, 5, 0), an(2, 9, 0)))
        // Yarın özel gün: öbür günün vakti bu gece için sayılmaz.
        assertNull(karar(an(1, 20, 0), an(2, 9, 0), setOf("g3")))
        assertNull(karar(an(1, 20, 0), an(2, 9, 0), emptySet()))
    }

    @Test
    fun uyariylaKurulanAlarmErtesiAksamiSusturmaz() {
        val duzeltildi = { simdi: Long, alarm: Long? -> SabahAlarmiKarari.duzeltildi(vakitler, simdi, alarm, "g2") }
        assertTrue(duzeltildi(an(1, 19, 25), an(2, 7, 40)))
        // Uymadı: alarm hâlâ güneşten sonra, sabah çalınca sıradaki yarınki olur.
        assertEquals(false, duzeltildi(an(1, 19, 25), an(2, 9, 30)))
        assertEquals(false, duzeltildi(an(2, 9, 30), an(3, 9, 30)))
        assertEquals(false, duzeltildi(an(1, 19, 25), null))
        assertEquals(false, SabahAlarmiKarari.duzeltildi(vakitler, an(1, 19, 25), an(2, 7, 40), ""))
        assertEquals("g3", karar(an(2, 19, 20), an(3, 9, 30))!!.tarih)
    }

    @Test
    fun oneriImsaktanOnceOlmaz() {
        val kisa = vakitler.map { if (it.kod == "sabah") it.copy(ms = it.ms + 80 * dk) else it }
        assertEquals(an(2, 8, 10), SabahAlarmiKarari.karar(kisa, an(1, 20, 0), an(2, 9, 0), setOf("g2"))!!.onerilenMs)
    }

    /** İstanbul, 2 Ocak 2027: öğlede 26°, akşam vaktinde ufkun hemen altı. */
    @Test
    fun gunesYuksekligi() {
        val gun = 1_798_848_000_000L
        assertEquals(26.0, DunyaCizimi.gunesYuksekligi(gun + 608 * dk, 41.0, 29.0), .5)
        assertEquals(-1.0, DunyaCizimi.gunesYuksekligi(gun + 889 * dk, 41.0, 29.0), 1.5)
    }
}
