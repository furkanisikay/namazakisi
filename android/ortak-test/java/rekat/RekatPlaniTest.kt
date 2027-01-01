package com.furkanisikay.namazakisi.ortak.rekat

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class RekatPlaniTest {
    private val dk = 60_000L
    private fun plan(oto: Boolean = true, cihaz: String = "telefon") = RekatPlani.coz(
        """{"cihaz":"$cihaz","guc":"guclu","sor":true,"pencereler":[${if (oto) pencereler else ""}],
        "v":{"ogle":{"b":[-4,4],"c":[2],"y":true},"ikindi":{"b":[4]}},
        "m":{"rekat":"{vakit}: {n}. rekât"},"vakit":{"ogle":"Öğle","ikindi":"İkindi"}}""",
    )!!
    private val pencereler get() = """
        {"t":"2026-12-29","v":"ikindi","b":${200 * dk},"s":${230 * dk}},
        {"t":"2026-12-29","v":"ogle","b":${100 * dk},"s":${130 * dk}},
        {"t":"2026-12-29","v":"yatsi","b":${300 * dk},"s":${900 * dk}}"""

    @Test
    fun `soru surec olse de geri okunur`() {
        val s = RekatSorusu(2, "2026-12-29", "aksam", 1_798_000_000_000)
        assertEquals(s, RekatSorusu.coz(s.metne()))
        assertNull(RekatSorusu.coz(null))
        assertEquals(s.copy(tam = true), RekatSorusu.coz(s.copy(tam = true).metne()))
        assertNull(RekatSorusu.coz("2|bozuk"))
        val c = CamiSonucu("2026-12-29", "ogle", 4, true, 1_798_000_000_000)
        assertEquals(c, CamiSonucu.coz(c.metne()))
        assertNull(CamiSonucu.coz("2026-12-29|ogle|x|true|0"))
    }

    @Test
    fun `siradaki pencere yalniz secili cihazda ve bir kez acilir`() {
        assertEquals("ogle", plan().siradaki("telefon", 0, 0)?.vakit)
        // Pencerenin içinde: yeniden kurulsa da açılmamışsa açılır, açıldıysa sıradakine geçer.
        assertEquals("ogle", plan().siradaki("telefon", 110 * dk, 0)?.vakit)
        assertEquals("ikindi", plan().siradaki("telefon", 110 * dk, 100 * dk)?.vakit)
        // Bir saatten uzun pencere bozuk plandır.
        assertNull(plan().siradaki("telefon", 250 * dk, 200 * dk))
        assertNull(plan().siradaki("saat", 0, 0))
        assertNull(plan(oto = false).siradaki("telefon", 0, 0))
        assertNull(RekatPlani.coz("bozuk"))
    }

    @Test
    fun `cuma ogle iki, diger gunler dort rekat`() {
        assertEquals(listOf(NamazBolumu(2, true)), plan().bolumler("2027-01-01", "ogle"))
        assertEquals(listOf(NamazBolumu(4, false), NamazBolumu(4, true)), plan().bolumler("2026-12-29", "ogle"))
        assertEquals(2, plan().farzRekati("2027-01-01", "ogle"))
        assertTrue(plan().bolumler("2026-12-29", "gunes").isEmpty())
        assertEquals(4, plan().bolumler("2027-01-01", "ikindi").single().rekat)
    }

    @Test
    fun `camide cumanin ilk sunneti araya girer, yolcu imamla tam kilar, kapatilan vakit bilinir`() {
        val p = RekatPlani.coz("""{"cami":true,"v":{"ogle":{"b":[2],"c":[2],"i":4},"ikindi":{"b":[2],"i":4,"k":true},"aksam":{"b":[3,-2]}}}""")!!
        assertEquals(listOf(NamazBolumu(4, false), NamazBolumu(2, true)), p.camideBolumler("2027-01-01", "ogle"))
        assertEquals(listOf(NamazBolumu(4, true)), p.camideBolumler("2026-12-29", "ogle"))
        assertEquals(p.bolumler("2026-12-29", "aksam"), p.camideBolumler("2026-12-29", "aksam"))
        assertEquals(listOf(true, false), listOf("ikindi", "ogle").map { p.vakitKapali(it) })
        assertTrue(p.camide && !plan().camide)
    }

    @Test
    fun `her vaktin kendi titresimi, bekleyen izleme yalniz planda oldukca surer`() {
        assertEquals(listOf(true, false, false), listOf("ogle", "ikindi", "gunes").map { plan().yanilinca(it) })
        assertEquals(TitresimGucu.GUCLU, plan().guc)
        assertEquals(TitresimGucu.ORTA, RekatPlani.coz("{}")!!.guc)
        assertTrue(plan().bekler("telefon", "2026-12-29", "ikindi"))
        assertEquals(false, plan().bekler("telefon", "2026-12-30", "ikindi") || plan().bekler("saat", "2026-12-29", "ikindi"))
    }

    @Test
    fun `metin plandan gelir`() = assertEquals("Öğle: 3. rekât", plan().metin("rekat", "ogle", 3))

    @Test
    fun `vakitte birden cok namaz sayiliyorsa hangi namaz oldugu yazar`() {
        assertEquals("İkindi: 2. rekât", plan().sayimMetni("ikindi", 2, 4, true))
        val tam = RekatPlani.coz("""{"v":{"yatsi":{"b":[4,-2,-3]}},"m":{"rekat":"{n}. rekât","farz":"Farz","sunnet":"Sünnet","vitir":"Vitir"}}""")!!
        assertEquals(
            listOf("Farz: 1. rekât", "Sünnet: 1. rekât", "Vitir: 1. rekât"),
            listOf(4 to true, 2 to false, 3 to false).map { (n, farz) -> tam.sayimMetni("yatsi", 1, n, farz) },
        )
    }

    @Test
    fun `ayri obeklerle gelen iki akis zaman sirasiyla eslesir ve seyreltilir`() {
        val gelen = ArrayList<List<Double>>()
        val e = OrnekEslestirici { dt, ax, _, _, wx, _, _ -> gelen.add(listOf(dt, ax, wx)) }
        // 200 Hz ivme öbeği önce, 100 Hz dönüş öbeği sonra.
        for (i in 1..200) e.ivme(i * 5_000_000L, i.toFloat(), 0f, 0f)
        assertTrue(gelen.isEmpty())
        for (i in 1..100) e.donus(i * 10_000_000L, i.toFloat(), 0f, 0f)
        assertTrue("en cok ~67 Hz: ${gelen.size}", gelen.size in 60..70)
        assertEquals(1.0, gelen.sumOf { it[0] }, 0.03)
        // Dönüş, ivmenin anına ait olandır (ivme sırası dönüşün iki katı).
        for (g in gelen.drop(1)) assertEquals(g[1] / 2, g[2], 1.0)
    }
}
