package com.furkanisikay.namazakisi.tv.cekirdek

import org.json.JSONObject
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import java.time.LocalDate
import java.time.LocalDateTime
import java.time.ZoneId

private fun kaynak(ad: String) = AnlikSahneTest::class.java.classLoader!!.getResource(ad)?.readText()

class AnlikSahneTest {
    private val bolge = ZoneId.of("Europe/Istanbul")
    private val lat = 41.008
    private val lng = 28.978
    private val ozel = OzelGunler.coz(kaynak("tv-tablo.json")!!)

    private fun ms(t: String) = LocalDateTime.parse(t).atZone(bolge).toInstant().toEpochMilli()
    private fun durum(t: Long) = PanoHesabi.hesapla(t, bolge) { VakitHesabi.hesapla(lat, lng, it) }
    private fun an(t: Long, cikis: Long? = null, sahne: Boolean = true, kapatilan: Long = 0) = AnlikSahne.karar(
        durum(t), t, bolge, ozel::ramazanMi, ozel::bayramMi, { VakitHesabi.bayramNamazi(lat, lng, it) }, cikis, sahne, kapatilan,
    )

    @Test
    fun `olagan ikindide an yok`() = assertNull(an(ms("2026-12-29T16:25")))

    @Test
    fun `vakit girince sahne on dakika durur, kapatilinca ve ayar kapaliyken cikmaz`() {
        val v = VakitHesabi.hesapla(lat, lng, LocalDate.of(2026, 12, 29))
        assertEquals(An.VakitGirdi(Vakit.AKSAM, v.aksam, false), an(v.aksam))
        assertEquals(An.VakitGirdi(Vakit.AKSAM, v.aksam, false), an(v.aksam + AnlikSahne.VAKIT_GIRDI_MS - 1))
        assertNull(an(v.aksam + AnlikSahne.VAKIT_GIRDI_MS))
        assertNull(an(v.aksam, kapatilan = v.aksam))
        assertNull(an(v.aksam, sahne = false))
        assertNull("güneşin doğuşu vakit girişi değildir", an(v.gunes))
    }

    @Test
    fun `ramazanda iftar ve sahur, ilk sahur bir onceki gecedir`() {
        val v = VakitHesabi.hesapla(lat, lng, LocalDate.of(2027, 2, 20))
        assertEquals(An.Iftar(v.aksam), an(v.aksam - 10 * 60_000))
        assertNull(an(v.aksam - 50 * 60_000))
        assertEquals(An.VakitGirdi(Vakit.AKSAM, v.aksam, true), an(v.aksam))
        assertEquals(An.Sahur(v.imsak), an(v.imsak - 42 * 60_000))
        val ilk = VakitHesabi.hesapla(lat, lng, LocalDate.of(2027, 2, 8))
        assertEquals(An.Sahur(ilk.imsak), an(ilk.imsak - 60_000))
        val bayram = VakitHesabi.hesapla(lat, lng, LocalDate.of(2027, 3, 9))
        assertNull("bayram gecesi sahur yok", an(bayram.imsak - 60_000))
    }

    @Test
    fun `bayram sabahi namaz saatine kadar`() {
        assertEquals(An.Bayram(ms("2027-03-09T07:58")), an(ms("2027-03-09T07:20")))
        assertNull(an(ms("2027-03-09T07:59")))
        assertNull("ikinci gün", an(ms("2027-03-10T07:40")))
    }

    @Test
    fun `cumaya bir bucuk saat kala`() {
        val v = VakitHesabi.hesapla(lat, lng, LocalDate.of(2027, 1, 1))
        assertEquals(An.Cuma(v.ogle, 5L), an(v.ogle - 48 * 60_000, cikis = 5L))
        assertNull(an(v.ogle - 95 * 60_000))
    }

    @Test
    fun `gece kisilmasi on birde baslar imsakta biter`() {
        fun gece(t: String) = ms(t).let { AnlikSahne.gece(durum(it), it, bolge) }
        assertFalse(gece("2026-12-29T22:59"))
        assertTrue(gece("2026-12-29T23:00"))
        assertTrue(gece("2026-12-30T03:00"))
        assertFalse(gece("2026-12-30T07:00"))
        // Yazın yatsı 22.30'u geçer: kısılma yatsıdan bir saat sonra.
        assertFalse(gece("2027-06-21T23:20"))
    }

    @Test
    fun `gunesten bir bucuk saat sonra ogle gogu`() {
        val v = VakitHesabi.hesapla(lat, lng, LocalDate.of(2026, 12, 29))
        assertEquals(Vakit.GUNES, AnlikSahne.gok(durum(v.gunes + 60_000), v.gunes + 60_000))
        assertEquals(Vakit.OGLE, AnlikSahne.gok(durum(v.gunes + 91 * 60_000), v.gunes + 91 * 60_000))
    }

    @Test
    fun `ay evresi bilinen dolunay ve yeni ayda`() {
        // 2026-08-28 04:18 UTC dolunay, 2026-08-12 17:37 UTC yeni ay (tam tutulma).
        assertEquals(.5, AyEvresi.evre(1_787_890_680_000), .03)
        val yeni = AyEvresi.evre(1_786_556_220_000)
        assertTrue("$yeni", yeni < .03 || yeni > .97)
    }
}

class GununAyetiTest {
    private val fikstur = JSONObject(kaynak("tv-ayet-fiksturu.json")!!)

    @Test
    fun `gunun ayeti telefonla ayni`() {
        val a = fikstur.getJSONArray("ayetler")
        for (i in 0 until a.length()) {
            val o = a.getJSONObject(i)
            val dil = o.getString("dil")
            val c = GununAyeti.sec(LocalDate.parse(o.getString("gun")), dil) { kaynak("ayet/$it.ts") }!!
            assertEquals("$dil ${o.getString("gun")}", o.getString("ref"), c.ref)
            assertEquals(if (o.isNull("meal")) null else o.getString("meal"), c.meal)
            assertTrue(c.ar.isNotEmpty() && (c.meal == null) == (c.kaynak == null))
        }
    }

    @Test
    fun `bayram namazi telefonla ayni`() {
        val a = fikstur.getJSONArray("bayram")
        for (i in 0 until a.length()) {
            val o = a.getJSONObject(i)
            assertEquals(o.toString(), o.getLong("ms"), VakitHesabi.bayramNamazi(o.getDouble("lat"), o.getDouble("lng"), LocalDate.parse(o.getString("gun"))))
        }
    }
}
