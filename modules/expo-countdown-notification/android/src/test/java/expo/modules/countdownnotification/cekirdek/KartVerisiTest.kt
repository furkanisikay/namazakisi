package expo.modules.countdownnotification.cekirdek

import org.json.JSONObject
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test

class KartVerisiTest {
    @Test
    fun `eksik ya da bos kart duz bildirime duser`() {
        assertNull(KartVerisi.coz(null))
        assertNull(KartVerisi.coz(JSONObject("{}")))
        assertNull(KartVerisi.coz(JSONObject("""{"ust":"Öğle","buyuk":"  ","gok":"ogle"}""")))
    }

    @Test
    fun `tam kart okunur, sinir disi degerler kistirilir`() {
        val k = KartVerisi.coz(
            JSONObject("""{"ust":"Öğle","buyuk":"19 dakika kaldı","cumle":"Kıl.","gok":"ogle","sekil":"bes","sayi":9,"ilerleme":1.4,"omurDk":10}"""),
        )!!
        assertEquals(KartVerisi("Öğle", "19 dakika kaldı", "Kıl.", "", "ogle", "bes", 1.0, 5, 10), k)
    }

    @Test
    fun `taninmayan gok ve sekil varsayilana duser, ilerleme yoksa cubuk yok`() {
        val k = KartVerisi.coz(JSONObject("""{"ust":"a","buyuk":"b","gok":"mars","sekil":"uzay"}"""))!!
        assertEquals("yesil", k.gok)
        assertEquals(KartVerisi.CAMI_UZAK, k.sekil)
        assertNull(k.ilerleme)
    }

    @Test
    fun `govde ilk satirda cumle, kalani kunye`() {
        assertEquals("Kıl." to "", KartVerisi.govdeyiBol(" Kıl. "))
        assertEquals("Söz." to "Buhârî, Ezân 34", KartVerisi.govdeyiBol("Söz.\n— Buhârî, Ezân 34"))
        assertEquals("Gövde." to "«Söz» (Kaynak)", KartVerisi.govdeyiBol("Gövde.\n\n«Söz» (Kaynak)"))
    }

    @Test
    fun `sayac gogu temadan, vakit sayacinda kimligin sonundan`() {
        assertEquals("aksam", KartVerisi.sayacGogu("iftar", "iftar_2026-12-25"))
        assertEquals("yatsi", KartVerisi.sayacGogu("sahur", "x"))
        assertEquals("ikindi", KartVerisi.sayacGogu("vakit", "sayac_2026-12-25_ikindi"))
        assertEquals("kusluk", KartVerisi.sayacGogu("vakit", "sayac_2026-12-25_gunes"))
        assertEquals("yesil", KartVerisi.sayacGogu("vakit", "bilinmeyen"))
    }

    @Test
    fun `Kildim yalniz namaz vakti sayacinda`() {
        assertEquals("2026-12-25" to "ikindi", KartVerisi.sayacVakti("sayac_2026-12-25_ikindi"))
        assertNull(KartVerisi.sayacVakti("sayac_2026-12-25_gunes"))
        assertNull(KartVerisi.sayacVakti("iftar_sayac_2026-12-25"))
    }
}
