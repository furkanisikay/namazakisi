package com.furkanisikay.namazakisi.tv.cekirdek

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotEquals
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import java.io.File
import java.time.LocalDate

/** Telefonsuz şehir seçimi; gerçek paket verisiyle koşar. */
class SehirAramaTest {
    private fun oku(yol: String) = listOf(File(yol), File("../$yol"), File("../../$yol")).first { it.exists() }.readText()
    private fun tv(ad: String) = oku("tv/app/src/main/assets/$ad")
    private val arama by lazy { SehirArama.coz(IlListesi.coz(tv("iller.json")), tv("ilceler.txt"), oku("assets/konum/dunya.bin")) }
    private val hesap by lazy { UlkeHesabi(tv("ulke-hesap.json")) }
    private fun ilk(q: String, ulke: String? = "TR") = arama.sirala(arama.eslesen(q), q, ulke, 4)
    private fun sehir(q: String, ulke: String) = ilk(q, ulke).first { it.ulke == ulke }

    @Test fun anahtarHarfleriSadelestirir() {
        assertEquals("sanliurfa", SehirArama.anahtar("Şanlıurfa"))
        assertEquals("istanbul", SehirArama.anahtar("İSTANBUL"))
        assertEquals("aix en provence", SehirArama.anahtar(" Aix-en-Provence "))
        assertEquals("", SehirArama.anahtar("北京"))
    }

    @Test fun ilIlceVeDunyaSehriBulunur() {
        assertEquals("63", ilk("sanl").first().plaka)
        val k = ilk("kadikoy").first()
        assertEquals("İstanbul", k.il)
        assertNull(k.plaka)
        assertEquals("DE", ilk("berlin").first().ulke)
        assertTrue(ilk("koln").any { it.ulke == "DE" })
        assertTrue(ilk("koeln").any { it.ulke == "DE" })
    }

    @Test fun yalnizSonucVerenHarflerKalir() {
        for (q in listOf("", "s", "san", "new", "kadikoy")) {
            val e = arama.eslesen(q)
            for (c in arama.harfler(e, q)) assertFalse("$q$c", arama.eslesen("$q$c").isEmpty())
        }
        assertFalse(' ' in arama.harfler(arama.eslesen(""), ""))
    }

    @Test fun saatDilimindenTahmin() {
        assertEquals("34", arama.tahmin { it == "Europe/Istanbul" }?.plaka)
        assertEquals("Berlin", arama.tahmin { it == "Europe/Berlin" }?.ad)
        assertEquals("Amsterdam", arama.tahmin { it == "Europe/Amsterdam" }?.ad)
        assertNull(arama.tahmin { it == "UTC" })
    }

    @Test fun konumaEnYakinYer() {
        assertEquals("Kadıköy", arama.enYakin(40.99, 29.03)?.ad)
        assertEquals("Berlin", arama.sehirler.first { it.ad == "Berlin" && it.ulke == "DE" }.let { arama.enYakin(it.lat, it.lng) }?.ad)
        assertNull(arama.enYakin(0.0, -30.0))
    }

    @Test fun soylenenSoz() {
        assertEquals("kadikoy", arama.soylenen("Kadıköy İstanbul"))
        assertEquals("sanliurfa", arama.soylenen("Şanlıurfa"))
        assertNull(arama.soylenen("qqqq"))
    }

    @Test fun ulkeninTakvimi() {
        assertNull(hesap.varsayilan(ilk("sanl").first()))
        assertNotNull(hesap.varsayilan(sehir("london", "GB")))
        assertNull(hesap.esit(sehir("berlin", "DE")))
        val baku = arama.sehirler.first { it.ulke == "AZ" }
        assertNotNull(hesap.esit(baku))
        assertNotEquals(hesap.varsayilan(baku), hesap.esit(baku))
    }

    /** Mekke'de yatsı akşamdan 90 dk, Ramazan'da 120 dk sonra; her yılın Ramazanı tanınır. */
    @Test fun ummulKuraRamazani() {
        val mekke = arama.sehirler.first { it.ulke == "SA" }
        val h = hesap.varsayilan(mekke)
        fun fark(gun: String) = VakitHesabi.hesapla(mekke.lat, mekke.lng, LocalDate.parse(gun), h).let { (it.yatsi - it.aksam) / 60_000 }
        assertEquals(90L, fark("2026-12-30"))
        assertEquals(120L, fark("2027-02-20"))
        assertEquals(120L, fark("2028-02-10"))
        assertEquals(h, TvHesapCozucu.coz(org.json.JSONObject(TvHesapCozucu.yaz(h!!))))
    }
}
