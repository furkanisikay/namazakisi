package com.furkanisikay.namazakisi.saat.cekirdek

import com.furkanisikay.namazakisi.saat.cekirdek.PilTahmini.Olcum
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class PilTahminiTest {
    private val dk = 60_000L

    @Test
    fun dususHiziVakteYetmezseSoyler() {
        // Saatte %6 düşüş, %10 pil: iki saat sonraki vakte yetmez, bir saat sonrakine yeter.
        val once = Olcum(0, 16)
        val simdi = Olcum(60 * dk, 10)
        assertTrue(PilTahmini.yetmezMi(once, simdi, 180 * dk))
        assertFalse(PilTahmini.yetmezMi(once, simdi, 120 * dk))
    }

    @Test
    fun emindeDegilseSusar() {
        assertFalse(PilTahmini.yetmezMi(null, Olcum(0, 10), 600 * dk))
        assertFalse(PilTahmini.yetmezMi(Olcum(0, 60), Olcum(60 * dk, 30), 600 * dk))
        assertFalse(PilTahmini.yetmezMi(Olcum(0, 12), Olcum(5 * dk, 10), 600 * dk))
        assertFalse(PilTahmini.yetmezMi(Olcum(0, 10), Olcum(60 * dk, 10), 600 * dk))
        // Bitmek üzereyse hıza bakılmaz.
        assertTrue(PilTahmini.yetmezMi(null, Olcum(0, 4), 60 * dk))
    }

    @Test
    fun tabanSarjdaVeEskiyinceYenilenir() {
        val once = Olcum(0, 40)
        assertEquals(once, PilTahmini.taban(once, Olcum(60 * dk, 35)))
        assertEquals(Olcum(60 * dk, 80), PilTahmini.taban(once, Olcum(60 * dk, 80)))
        assertEquals(Olcum(200 * dk, 30), PilTahmini.taban(once, Olcum(200 * dk, 30)))
    }
}
