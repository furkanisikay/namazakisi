package com.furkanisikay.namazakisi.tv.cekirdek

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import java.io.File
import java.time.LocalDate
import java.time.LocalDateTime
import java.time.ZoneId

private fun kaynak(ad: String) = YeniAnlarTest::class.java.classLoader!!.getResource(ad)?.readText()

class YeniAnlarTest {
    private val okumalar = Okumalar.coz(kaynak("tv-okuma.json")!!)
    private fun sozluk(dil: String) = TelefonSozlugu(kaynak("dil/$dil.ts")!!)

    @Test
    fun `ezan her secimde sirasini tutar, sabah kayit calmaz`() {
        for (s in EzanSecimi.entries) for (v in Vakit.entries - Vakit.GUNES) {
            val d = Ezan.dilimler(s, v)
            assertEquals("$s $v", if (v == Vakit.IMSAK) 14 else 12, d.size)
            assertTrue(d.zipWithNext().all { (a, b) -> a.sonSn <= b.basSn && a.basSn < a.sonSn })
            assertTrue(d.all { it.cumle in okumalar.ezan.indices })
        }
        assertNull(Ezan.ses(EzanSecimi.CAMI, Vakit.IMSAK))
        val d = Ezan.dilimler(EzanSecimi.CAMI, Vakit.AKSAM)
        assertEquals(0, Ezan.sira(d, 0.0))
        assertEquals(2, Ezan.sira(d, 20.0))
        assertEquals(11, Ezan.sira(d, 500.0))
        assertEquals(2, Ezan.dilimler(EzanSecimi.YOK, Vakit.IMSAK).count { it.cumle == 5 })
    }

    @Test
    fun `ezan kayitlari uygulamanin icinde`() {
        for (s in EzanSecimi.entries) s.dosya?.let { assertNotNull(it, javaClass.classLoader!!.getResource(it)) }
    }

    @Test
    fun `okunus dilin alfabesinde, arap harflide yok`() {
        val tekbir = okumalar.ezan[0]
        assertEquals("Allâhü ekber, Allâhü ekber", tekbir.okunus("tr"))
        assertEquals("Allahu akbar, Allahu akbar", tekbir.okunus("de"))
        assertEquals("Аллаху акбар, Аллаху акбар", tekbir.okunus("kk"))
        assertNull(tekbir.okunus("fa"))
        assertEquals(listOf(1, 108, 109, 112, 113, 114), okumalar.sureler.map { it.no })
    }

    @Test
    fun `gunun bilgisi her dilde dolu`() {
        for (dil in listOf("tr", "en", "ar", "ru", "ja")) {
            val h = GununBilgisi.havuz(okumalar, sozluk(dil), dil)
            assertEquals(dil, if (dil == "tr") 77 else 19, h.size)
            assertTrue(dil, h.all { '{' !in it.soru && it.cevap.isNotBlank() && it.kunye.isNotBlank() })
        }
        assertEquals(1, Math.floorMod(GununBilgisi.sira(LocalDate.of(2027, 1, 2), 77) - GununBilgisi.sira(LocalDate.of(2027, 1, 1), 77), 77))
    }

    @Test
    fun `nafile pencereleri`() {
        val bolge = ZoneId.of("Europe/Istanbul")
        fun n(t: String): Nafile? {
            val ms = LocalDateTime.parse(t).atZone(bolge).toInstant().toEpochMilli()
            return Nafile.simdi(PanoHesabi.hesapla(ms, bolge) { VakitHesabi.hesapla(41.008, 28.978, it) }, ms)
        }
        // 2027-01-01 İstanbul: güneş 08.28, öğle 13.13, akşam 17.47, yatsı 19.17, ertesi imsak 06.50.
        assertNull(n("2027-01-01T08:50"))
        assertEquals(Nafile.KUSLUK, n("2027-01-01T10:00"))
        assertNull("istiva", n("2027-01-01T13:06"))
        assertEquals(Nafile.EVVABIN, n("2027-01-01T18:10"))
        assertNull(n("2027-01-01T22:00"))
        assertEquals(Nafile.TEHECCUD, n("2027-01-02T04:00"))
    }

    @Test
    fun `hutbe cozulur, sayfalara bolunur, dipnotu altina gecer`() {
        val uzun = "Aziz kardeşim! " + "Bu cümle yaklaşık altmış harf uzunluğunda kurulmuş bir cümledir. ".repeat(6) + "Allah’a çağırandan güzel sözlü kimdir?”¹ Sonra gelen cümle."
        val ham = """{"surum":1,"kapali":false,"hutbeler":[
            {"tarih":"2026-12-25","baslik":"Eski","metin":["a"]},
            {"tarih":"2027-01-01","baslik":"Yeni","metin":["$uzun"],"dipnot":["Fussilet, 41/33."],"ses":"https://baska.com/x.mp3","oz":{"soru":null,"ayet":{"metin":"m","kunye":"k"}}}]}"""
        val h = Hutbe.coz(ham)!!.hutbe!!
        assertEquals("Yeni", h.baslik)
        assertNull("yalnız Diyanet'in adresi", h.ses)
        assertNull(h.soru)
        assertEquals("m" to "k", h.ayet)
        val s = h.sayfalar()
        assertTrue(s.size >= 2 && s.all { it.metin.length < 300 && '¹' !in it.metin })
        assertEquals(listOf("Fussilet, 41/33"), s.mapNotNull { it.kunye })
        assertNull("kaldırılan hutbe", Hutbe.coz(ham.replace("\"kapali\":false", "\"kapali\":true"))!!.hutbe)
        assertNull("bozuk paket eldekini ezmez", Hutbe.coz("<html>"))
    }

    @Test
    fun `hutbe ne zaman aranir`() {
        val cuma = LocalDate.of(2027, 1, 1)
        fun t(s: String) = LocalDateTime.parse(s)
        assertEquals(cuma, Hutbe.beklenen(t("2026-12-31T14:00")))
        assertEquals(LocalDate.of(2026, 12, 25), Hutbe.beklenen(t("2026-12-31T13:00")))
        assertEquals(cuma, Hutbe.beklenen(t("2027-01-03T10:00")))
        val saat = 3_600_000L
        assertTrue(Hutbe.indirilsinMi(null, saat, t("2027-01-01T10:00")))
        assertTrue(!Hutbe.indirilsinMi(cuma, 5 * saat, t("2027-01-01T10:00")))
        assertTrue(Hutbe.indirilsinMi(cuma, -1, t("2027-01-01T10:00")))
    }

    /** Telefonun sözlüğünde bir yol değişirse ekran o dilde açılırken düşer; derleyici bunu göremez. */
    @Test
    fun `koddaki her sozluk yolu her dilde var`() {
        val kod = File("src/main/java").walk().filter { it.extension == "kt" }.map { it.readText() }.toList()
        val yollar = kod.flatMap { k -> Regex("""(?:\bsoz\(|\.al\()"([a-zA-Z.]+)"""").findAll(k).map { it.groupValues[1] } }.toSet()
        assertTrue("yollar bulunamadı", yollar.size > 30)
        val diller = File("../../src/core/dil/paket").listFiles()!!.map { it.nameWithoutExtension } - setOf("index", "dillerArasi")
        assertTrue(diller.size >= 78)
        val eksik = diller.flatMap { d ->
            val s = sozluk(d)
            yollar.filter { runCatching { s.al(it) }.getOrNull().isNullOrBlank() }.map { "$d $it" } +
                listOfNotNull("$d uykudan iki cümle değil".takeIf { cumlelerine(s.al("icerik.vakitGirdi.uykudan")).size != 2 })
        }
        assertEquals(emptyList<String>(), eksik)
    }

    @Test
    fun `ezberde gosterilen meal paketten acilir`() {
        val paket = File("../../assets/rehber/ayetler.bin").readText()
        val tr = mealAc(paket, "tr")!!
        assertTrue(tr.getString("baslik").isNotBlank())
        assertTrue(tr.getJSONObject("ayetler").getString("1:2").isNotBlank())
        assertNull(mealAc(paket, "yok"))
    }

    @Test
    fun `ezberde iki satirda ayni sozcuk gizlenir`() {
        for (dil in listOf("tr", "de", "kk")) for (s in okumalar.sureler) for (a in s.ayetler) {
            val okunus = sozcukler(a.okunus(dil)!!)
            assertEquals(a.okunus(dil), okunus.joinToString(""))
            assertEquals("${s.no} $okunus", sozcukler(a.ar).size, okunus.size)
        }
    }
}
