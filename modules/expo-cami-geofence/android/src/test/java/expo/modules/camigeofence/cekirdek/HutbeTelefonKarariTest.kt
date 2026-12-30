package expo.modules.camigeofence.cekirdek

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

/** NÖBETÇİ: hutbede telefonuyla OYNAMAYANA hatırlatma gitmez. */
class HutbeTelefonKarariTest {
    private val elde = TelefonAni(true, kilitli = false, gorusmede = false, uygulamaOnde = false, cepte = false, kipirdiyor = true)
    private val dk = 60_000L

    /** Dakikada bir yoklanan hâller → söylendi mi? */
    private fun dene(anlar: List<Boolean>, ekranSuresiMs: Long = 30_000, aralik: Long = dk): Boolean {
        var iz = KullanimIzi.YOK
        val gereken = HutbeTelefonKarari.gerekenMs(ekranSuresiMs)
        return anlar.withIndex().any { (i, o) ->
            iz = HutbeTelefonKarari.izle(iz, 1_000_000 + i * aralik, o)
            HutbeTelefonKarari.soylensinMi(iz, gereken)
        }
    }

    @Test
    fun yalnizElindeKullananOynuyorSayilir() {
        assertTrue(HutbeTelefonKarari.oynuyorMu(elde))
        listOf(
            elde.copy(ekranAcik = false),
            elde.copy(kilitli = true),
            elde.copy(gorusmede = true),
            elde.copy(uygulamaOnde = true),
            elde.copy(cepte = true),
            elde.copy(kipirdiyor = false),
        ).forEach { assertFalse(it.toString(), HutbeTelefonKarari.oynuyorMu(it)) }
    }

    @Test
    fun algilayiciYoksaEkranVeKilitYeter() {
        assertTrue(HutbeTelefonKarari.oynuyorMu(elde.copy(cepte = null)))
        assertFalse(HutbeTelefonKarari.oynuyorMu(elde.copy(kipirdiyor = null)))
    }

    @Test
    fun ucDakikaKesintisizKullanimdaSoylenir() {
        assertFalse(dene(listOf(true, true, true)))
        assertTrue(dene(listOf(true, true, true, true)))
    }

    @Test
    fun saateBakipBirakanaSoylenmez() {
        assertFalse(dene(listOf(true, false, true, false, true, true, false, true)))
    }

    @Test
    fun yoklamaGeciktiyseSayimBastanBaslar() {
        // Uyuyan telefonda uyandırmayan alarm gecikir: arada ekran kapalıydı.
        assertFalse(dene(List(6) { true }, aralik = 5 * dk))
    }

    @Test
    fun ekraniGecKapananTelefondaDahaUzunBeklenir() {
        assertFalse(dene(List(10) { true }, ekranSuresiMs = 10 * dk))
        assertTrue(dene(List(12) { true }, ekranSuresiMs = 10 * dk))
        // "Hiç kapanmasın": pencere boyunca söylenmez, taşma da olmaz.
        assertFalse(dene(List(16) { true }, ekranSuresiMs = Int.MAX_VALUE.toLong()))
    }

    @Test
    fun yoklamaYalnizHutbePenceresinde() {
        assertEquals(100 * dk, HutbeTelefonKarari.siradakiMs(50 * dk, 100 * dk, 115 * dk))
        assertEquals(103 * dk, HutbeTelefonKarari.siradakiMs(102 * dk, 100 * dk, 115 * dk))
        assertNull(HutbeTelefonKarari.siradakiMs(115 * dk, 100 * dk, 115 * dk))
    }
}
