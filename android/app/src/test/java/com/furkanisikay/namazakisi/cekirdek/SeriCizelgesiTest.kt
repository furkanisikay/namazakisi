package com.furkanisikay.namazakisi.cekirdek

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test

class SeriCizelgesiTest {
    private val ham = """{"surum":1,"girisler":[
        {"an":1000,"hal":"canli","sayi":25,"kilinan":3,"satir":"günlük seri"},
        {"an":2000,"hal":"korundu","sayi":25,"kilinan":0,"satir":"Seri korundu","altSatir":"Kalan koruma: 1"},
        {"an":3000,"hal":"buzlu","sayi":25,"kilinan":0,"satir":"Buzun altında"},
        {"an":4000,"hal":"cozuluyor","sayi":25,"kilinan":9,"satir":"Buz çözülüyor"}]}"""

    @Test
    fun simdikiGirisVeSonrakiSinir() {
        val c = SeriCizelgesi.coz(ham)!!
        assertEquals(SeriHali.CANLI, SeriCizelgesi.simdiki(c, 500).hal)
        assertEquals("Kalan koruma: 1", SeriCizelgesi.simdiki(c, 2000).altSatir)
        assertEquals(3000L, SeriCizelgesi.sonrakiMs(c, 2000))
        assertEquals(SeriHali.COZULUYOR, SeriCizelgesi.simdiki(c, 9_000).hal)
        assertEquals(5, SeriCizelgesi.simdiki(c, 9_000).kilinan)
        assertNull(SeriCizelgesi.simdiki(c, 1000).altSatir)
        assertNull(SeriCizelgesi.sonrakiMs(c, 4000))
    }

    @Test
    fun simgeYalnizBuzdaVeCozulurkenDegisir() {
        assertEquals(
            listOf(SeriSimgeHali.CANLI, SeriSimgeHali.CANLI, SeriSimgeHali.CANLI, SeriSimgeHali.BUZLU, SeriSimgeHali.COZULEN),
            SeriHali.values().map { it.simge },
        )
    }

    @Test
    fun bozukYadaBosCizelgeYok() {
        assertNull(SeriCizelgesi.coz(null))
        assertNull(SeriCizelgesi.coz("{}"))
        assertNull(SeriCizelgesi.coz("""{"girisler":[]}"""))
        assertNull(SeriCizelgesi.coz("""{"girisler":[{"an":1}]}"""))
    }
}
