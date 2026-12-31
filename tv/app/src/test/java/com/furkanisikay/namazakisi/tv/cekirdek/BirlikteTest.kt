package com.furkanisikay.namazakisi.tv.cekirdek

import org.junit.Assert.assertEquals
import org.junit.Test

class BirlikteTest {
    private val dk = 60_000L

    @Test
    fun geriSayimVaktiKacirtmaz() {
        assertEquals(listOf(5, 10, 15), Birlikte.sureler(0, 25 * dk))
        assertEquals(listOf(5, 10), Birlikte.sureler(0, 25 * dk - 1))
        assertEquals(listOf(5), Birlikte.sureler(0, 15 * dk))
        assertEquals(emptyList<Int>(), Birlikte.sureler(0, 14 * dk))
    }
}
