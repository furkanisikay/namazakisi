package com.furkanisikay.namazakisi.ortak.rekat

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class RekatPlaniTest {
    private val dk = 60_000L
    private fun plan(oto: Boolean = true, cihaz: String = "telefon") = RekatPlani.coz(
        """{"cihaz":"$cihaz","oto":$oto,"sunnet":false,"cuma":true,"pencereler":[
        {"t":"2026-12-29","v":"ikindi","b":${200 * dk},"s":${230 * dk}},
        {"t":"2026-12-29","v":"ogle","b":${100 * dk},"s":${130 * dk}},
        {"t":"2026-12-29","v":"yatsi","b":${300 * dk},"s":${900 * dk}}],
        "m":{"rekat":"{vakit}: {n}. rekât"},"vakit":{"ogle":"Öğle"}}""",
    )!!

    @Test
    fun `soru surec olse de geri okunur`() {
        val s = RekatSorusu(2, "2026-12-29", "aksam", 1_798_000_000_000)
        assertEquals(s, RekatSorusu.coz(s.metne()))
        assertNull(RekatSorusu.coz(null))
        assertNull(RekatSorusu.coz("2|bozuk"))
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
        assertEquals(2, plan().bolumler("2027-01-01", "ogle").single().rekat)
        assertEquals(4, plan().bolumler("2026-12-29", "ogle").single().rekat)
        assertEquals(4, plan().bolumler("2027-01-01", "ikindi").single().rekat)
    }

    @Test
    fun `metin plandan gelir`() = assertEquals("Öğle: 3. rekât", plan().metin("rekat", "ogle", 3))

    @Test
    fun `sunnetler de sayiliyorsa hangi namaz oldugu yazar`() {
        assertEquals("Öğle: 2. rekât", plan().sayimMetni("ogle", 2, 4, true))
        val tam = RekatPlani.coz("""{"sunnet":true,"m":{"rekat":"{n}. rekât","farz":"Farz","sunnet":"Sünnet","vitir":"Vitir"}}""")!!
        assertEquals(
            listOf("Farz: 1. rekât", "Sünnet: 1. rekât", "Vitir: 1. rekât"),
            listOf(4 to true, 2 to false, 3 to false).map { (n, farz) -> tam.sayimMetni("yatsi", 1, n, farz) },
        )
        // Eski telefonun planında bölüm adı yoktur.
        assertEquals("1. rekât", RekatPlani.coz("""{"sunnet":true,"m":{"rekat":"{n}. rekât"}}""")!!.sayimMetni("yatsi", 1, 4, true))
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
