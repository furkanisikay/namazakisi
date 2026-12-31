package com.furkanisikay.namazakisi.saat.cekirdek

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import java.time.ZoneId

class SahneKarariTest {
    private val dk = 60_000L
    private val bolge = ZoneId.of("Europe/Istanbul")
    private val ham = (YukCozucu.coz(
        javaClass.classLoader!!.getResource("ornek-yuk.json")!!.readText()
    ) as CozumSonucu.Basarili).yuk
    /** Kılınmışlık testte açıkça kurulur; örnek dosyanınki okunmaz. */
    private fun yuk(kilinan: Set<String> = emptySet(), geri: Boolean = true) =
        ham.copy(gunler = ham.gunler.map { it.copy(kilinan = if (it.tarih == bugun.tarih) kilinan else emptySet()) }, canli = null, geriAlinir = geri)
    private val bugun = ham.gunler[1]
    private fun v(ad: String) = bugun.vakitler.getValue(ad)
    private fun kur(an: Long, yuk: Yuk = yuk(), bekleyen: Set<String> = emptySet(), secim: Int? = null) =
        SahneKarari.kur(yuk, an, bugun.tarih, bekleyen, secim, "tr", bolge)!!

    @Test
    fun kilinmamisVakitteKalanSureVeKildim() {
        val e = kur(v("ogle") + 10 * dk)
        assertEquals("ogle", e.gokyuzu)
        assertEquals("Öğle", e.ust)
        assertEquals(SahneKarari.Tus.KILDIM, e.tus)
        assertEquals("ogle", e.satir!!.vakit)
        assertTrue(e.aciklama.startsWith("Öğle vaktinin çıkmasına "))
    }

    @Test
    fun kilinincaSiradakiNamazaSayar() {
        val e = kur(v("ogle") + 10 * dk, yuk(setOf("ogle")))
        assertEquals("İkindiye", e.ust)
        assertEquals("ogle", e.gokyuzu)
        assertEquals(SahneKarari.Tus.KISAYOLLAR, e.tus)
        assertTrue(e.aciklama.startsWith("İkindi vaktinin girmesine "))
    }

    @Test
    fun gunesVaktindeOgleyeSayarSabahKilindiysaGuneseDegil() {
        assertEquals("Öğleye", kur(v("gunes") + 60 * dk).ust)
        // Sabah kılındıktan sonra sıradaki NAMAZ öğledir, güneş değil.
        assertEquals("Öğleye", kur(v("imsak") + 10 * dk, yuk(setOf("imsak"))).ust)
    }

    @Test
    fun ikindininSonundaKerahatSoylenirDugmeKalir() {
        val e = kur(v("aksam") - 20 * dk)
        assertEquals(SahneKarari.Alt.Kerahat, e.alt)
        assertEquals(SahneKarari.Tus.KILDIM, e.tus)
    }

    @Test
    fun gezinirkenVakitSaatiVeDurumaGoreDugme() {
        val an = v("ikindi") + 10 * dk
        val y = yuk(setOf("ogle"))
        val sabah = kur(an, y, secim = 0)
        assertEquals(SahneKarari.Tus.KILDIM, sabah.tus)
        assertNull(sabah.sayac)
        assertEquals(VakitHesabi.saat(v("imsak"), bolge), sabah.saat)
        val gunes = kur(an, y, secim = 1)
        assertEquals(SahneKarari.Tus.YOK, gunes.tus)
        assertEquals(SahneKarari.Alt.KerahatSuresi("${ham.kerahat.surukDk} dk"), gunes.alt)
        val ogle = kur(an, y, secim = 2)
        assertEquals(SahneKarari.Tus.GERI_AL, ogle.tus)
        assertEquals(SahneKarari.Alt.Kilindi, ogle.alt)
        val aksam = kur(an, y, secim = 4)
        assertEquals(SahneKarari.Tus.YOK, aksam.tus)
        assertTrue(aksam.alt is SahneKarari.Alt.Sonra)
    }

    @Test
    fun eskiTelefondaGeriAlDugmesiCizilmez() {
        val e = kur(v("ikindi") + 10 * dk, yuk(setOf("ogle"), geri = false), secim = 2)
        assertEquals(SahneKarari.Tus.YOK, e.tus)
    }

    @Test
    fun geriAlinanVakitHemenKilinmamisGorunurTelefonOnaylayincaAyiklanir() {
        val geri = setOf(VakitHesabi.geriKimligi(bugun.tarih, "ogle"))
        val e = kur(v("ogle") + 10 * dk, yuk(setOf("ogle")), geri)
        assertEquals(SahneKarari.Tus.KILDIM, e.tus)
        assertFalse(e.halka.first { it.vakit == "ogle" }.kilindi)
        // Uyarılar da yeniden canlanır.
        assertFalse(AlarmZinciri.kilinmisMi(yuk(setOf("ogle")), geri, bugun.tarih, "ogle"))
        // Telefon hâlâ kılındı diyorsa bekler, işareti kaldırınca düşer.
        assertEquals(geri, VakitHesabi.bekleyeniAyikla(yuk(setOf("ogle")), geri))
        assertEquals(emptySet<String>(), VakitHesabi.bekleyeniAyikla(yuk(), geri))
    }

    @Test
    fun halkaBesVakitVeGeceYarisiAltta() {
        val e = kur(v("ogle") + 10 * dk, yuk(setOf("imsak")))
        assertEquals(listOf("imsak", "ogle", "ikindi", "aksam", "yatsi"), e.halka.map { it.vakit })
        assertTrue(e.halka.first().kilindi)
        // Hiçbir yay komşusuna taşmaz; yatsı gece yarısını aşıp imsakta biter.
        assertTrue(e.halka.all { it.tarama > 0f && it.tarama < 200f })
        val yatsi = e.halka.last()
        assertTrue(yatsi.basAci + yatsi.tarama < e.halka.first().basAci + 360f)
        assertTrue(yatsi.basAci + yatsi.tarama > 90f + 360f)
    }

    @Test
    fun geceYarisindanSonraYatsiDuneAittir() {
        val yarin = ham.gunler[2]
        val an = yarin.vakitler.getValue("imsak") - 60 * dk
        val e = SahneKarari.kur(yuk(), an, yarin.tarih, emptySet(), null, "tr", bolge)!!
        assertEquals("yatsi", e.gokyuzu)
        assertEquals(bugun.tarih, e.satir!!.tarih)
    }

    @Test
    fun iftarPenceresindeFener() {
        val p = CanliPencere("iftar", "İftar", "İftar", v("aksam") - 60 * dk, v("aksam"), 2)
        val y = yuk(setOf("ikindi")).copy(canli = CanliSecim(emptyMap(), listOf(p)))
        val e = kur(v("aksam") - 10 * dk, y)
        assertTrue(e.fener)
        assertEquals("İftar", e.ust)
        // İkindi kılınmadıysa önce o.
        assertFalse(kur(v("aksam") - 10 * dk, y.copy(gunler = yuk().gunler)).fener)
    }

    @Test
    fun gezinmeUclardaDurur() {
        assertEquals(0, SahneKarari.gez(null, 0, -1))
        assertEquals(3, SahneKarari.gez(null, 2, 1))
        assertEquals(5, SahneKarari.gez(5, 2, 1))
    }
}
