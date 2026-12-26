package expo.modules.camigeofence.cekirdek

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class SessizSozleriTest {
    @Test
    fun `her soz iki parca, karta sigar ve kurallara uyar`() {
        val hepsi = SessizSozleri.CAMIDE + SessizSozleri.NAMAZDA
        for (s in hepsi) {
            val p = s.split(" | ")
            assertEquals(s, 2, p.size)
            assertTrue(s, p[0].length <= 38 && p[1].length <= 76)
            assertFalse(s, Regex("[!·—–]").containsMatchIn(s))
        }
        assertEquals(hepsi.size, hepsi.map { it.substringBefore(" | ") }.toSet().size)
    }

    @Test
    fun `ayni tur ayni soz`() {
        val a = SessizSozleri.sec(SessizSozleri.NAMAZDA, "vakit:2026-12-25_ikindi")
        assertEquals(a, SessizSozleri.sec(SessizSozleri.NAMAZDA, "vakit:2026-12-25_ikindi"))
    }
}
