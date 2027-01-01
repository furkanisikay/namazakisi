package expo.modules.camigeofence.cekirdek

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class YoklamaKarariTest {
    private val cami = IzlenenYer("a", "A", 41.0, 29.0, 20.0, null, null, "osm", false)
    private val bekleme = 3 * 60_000L
    private fun bak(simdi: Long, lat: Double, onceki: Map<String, Long> = emptyMap(), dogruluk: Double = 20.0, bilinen: Set<String> = emptySet()) =
        YoklamaKarari.karar(simdi, lat, 29.0, dogruluk, listOf(cami), YenilemeMerkezi(41.0, 29.0, 2000.0, true), onceki, bilinen, bekleme)

    @Test
    fun girisBeklemeVeCikis() {
        val giris = bak(1_000, 41.0)
        assertEquals(mapOf("a" to 1_000L), giris.icerideler)
        assertTrue(giris.beklemesiDolan.isEmpty())
        val dolan = bak(1_000 + bekleme, 41.0, giris.icerideler)
        assertEquals(listOf("a"), dolan.beklemesiDolan)
        // Bekleme olayı bir kez verilir.
        assertTrue(bak(2_000 + bekleme, 41.0, dolan.icerideler).beklemesiDolan.isEmpty())
        val cikis = bak(3_000 + bekleme, 41.005, dolan.icerideler)
        assertEquals(listOf("a"), cikis.cikilan)
        assertTrue(cikis.icerideler.isEmpty())
        assertFalse(cikis.cevreDegisti)
    }

    @Test
    fun kabaKonumDurumuBozmaz() {
        val s = bak(9_000, 41.005, mapOf("a" to 1_000L), dogruluk = 800.0)
        assertEquals(mapOf("a" to 1_000L), s.icerideler)
        assertTrue(s.cikilan.isEmpty())
    }

    @Test
    fun girisiGorulmeyenCamideHaliDeCikisUretir() {
        assertEquals(listOf("a"), bak(9_000, 41.005, bilinen = setOf("a")).cikilan)
        assertTrue(bak(9_000, 41.005).cikilan.isEmpty())
    }

    @Test
    fun listesiYenilenenCamidenCikisKaybolmaz() {
        assertEquals(listOf("eski"), bak(9_000, 41.005, bilinen = setOf("eski")).cikilan)
        // Liste de bayatsa önce çevre yenilenir; karar bir sonraki ölçümün.
        assertTrue(bak(9_000, 41.05, bilinen = setOf("eski")).cikilan.isEmpty())
    }

    @Test
    fun cevredenCikincaYenilenir() = assertTrue(bak(9_000, 41.05).cevreDegisti)

    @Test
    fun pencereDisindaKonumOlculmez() {
        val p = listOf(KapiPenceresi(100_000, 200_000, "ogle", "2027-01-01", false))
        fun son(simdi: Long, camide: Boolean = false, ic: Map<String, Long> = emptyMap(), uzak: Double? = 50_000.0) =
            YoklamaKarari.sonrakiMs(simdi, true, p, camide, ic, uzak, bekleme)
        assertEquals(100_000L, son(1_000))
        assertEquals(null, son(300_000))
        assertEquals(300_000L + 5 * 60_000, son(300_000, camide = true))
        assertEquals(150_000L + YoklamaKarari.SEYREK_MS, son(150_000))
        assertEquals(150_000L + YoklamaKarari.SIK_MS, son(150_000, uzak = 100.0))
        assertEquals(140_000L + bekleme, son(150_000, ic = mapOf("a" to 140_000L)))
    }
}
