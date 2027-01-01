package com.furkanisikay.namazakisi.ortak.rekat

import org.json.JSONObject
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import java.nio.ByteBuffer
import java.nio.ByteOrder
import java.util.Base64

/** Ortak fikstür: JS ölçüm kodunun, Kotlin'in ve Swift'in aynı kayıtta aynı olayları vermesi şart. */
class RekatSayaciTest {
    private val kok = JSONObject(javaClass.classLoader!!.getResource("rekat-ornekleri.json")!!.readText())
    private val dt = 1.0 / kok.getInt("hz")

    private class Kayit(val o: JSONObject) {
        val b: ByteBuffer = ByteBuffer.wrap(Base64.getDecoder().decode(o.getString("veri"))).order(ByteOrder.LITTLE_ENDIAN)
        val n = b.capacity() / 12
        fun v(i: Int, k: Int) = b.getShort(i * 12 + k * 2) / (if (k < 3) 1000.0 else 2000.0)
        val yer = if (o.getString("yer") == "bilek") SayacYeri.BILEK else SayacYeri.CEP
        val sira = o.getJSONArray("sira").let { d -> List(d.length()) { d.getInt(it) } }
    }

    private fun kayit(ad: String): Kayit {
        val d = kok.getJSONArray("ornekler")
        return Kayit((0 until d.length()).map { d.getJSONObject(it) }.first { it.getString("ad") == ad })
    }

    private fun oturumKos(k: Kayit, o: RekatOturumu, bas: Int = 0, son: Int = k.n): List<OturumCiktisi> {
        val c = ArrayList<OturumCiktisi>()
        for (i in bas until son) o.ornek(dt, k.v(i, 0), k.v(i, 1), k.v(i, 2), k.v(i, 3), k.v(i, 4), k.v(i, 5))?.let { c.add(it) }
        return c
    }

    /** Son duruşta kıpırtısız bekleme. */
    private fun bekle(k: Kayit, o: RekatOturumu, sn: Int): List<OturumCiktisi> {
        val c = ArrayList<OturumCiktisi>()
        val i = k.n - 1
        repeat((sn / dt).toInt()) { o.ornek(dt, k.v(i, 0), k.v(i, 1), k.v(i, 2), 0.0, 0.0, 0.0)?.let { c.add(it) } }
        return c
    }

    @Test
    fun `ortak kayitlarda JS ile ayni olaylar ayni ornekte`() {
        val d = kok.getJSONArray("ornekler")
        for (j in 0 until d.length()) {
            val k = Kayit(d.getJSONObject(j))
            val s = RekatSayaci(k.o.getInt("beklenen"), k.sira, k.yer)
            val gelen = ArrayList<String>()
            for (i in 0 until k.n) s.ornek(dt, k.v(i, 0), k.v(i, 1), k.v(i, 2), k.v(i, 3), k.v(i, 4), k.v(i, 5))?.let {
                val ad = mapOf("INDI" to "indi", "TEK_SECDE" to "tekSecde", "REKAT" to "rekat", "FAZLA" to "fazla", "BITTI" to "bitti")
                gelen.add("$i ${ad[it.tur.name]} ${it.rekat}")
            }
            val b = k.o.getJSONArray("olaylar")
            val beklenen = List(b.length()) { val o = b.getJSONArray(it); "${o.getInt(0)} ${o.getString(1)} ${o.getInt(2)}" }
            assertEquals(k.o.getString("ad"), beklenen, gelen)
        }
    }

    @Test
    fun `farz ve ardindan sunnet - farz bitince isaretlenir, sunnet de sayilir`() {
        for (ad in listOf("cep-3-2", "bilek-3-2")) {
            val k = kayit(ad)
            val o = RekatOturumu(listOf(NamazBolumu(3, true), NamazBolumu(2, false)), k.yer)
            val c = oturumKos(k, o)
            assertEquals(ad, listOf(1, 2, 3, RekatOturumu.BITTI, 2, RekatOturumu.BITTI), c.map { it.titresim })
            assertEquals(ad, listOf(false, false, false, true, false, false), c.map { it.farzTamam })
            assertEquals(OturumSonu.TAMAM, c.last().son)
        }
    }

    @Test
    fun `yalniz farz seciliyse farz bitince oturum kapanir`() {
        val k = kayit("cep-3-2")
        val c = oturumKos(k, RekatOturumu(listOf(NamazBolumu(3, true)), k.yer))
        assertTrue(c.last().farzTamam)
        assertEquals(OturumSonu.TAMAM, c.last().son)
        assertEquals(4, c.size)
    }

    @Test
    fun `fazla rekatta uc uzun titrer ve kendiliginden isaretlenmez`() {
        val k = kayit("cep-fazla")
        val o = RekatOturumu(listOf(NamazBolumu(2, true)), k.yer)
        val c = oturumKos(k, o)
        assertEquals(listOf(1, 2, RekatOturumu.FAZLA), c.map { it.titresim })
        assertFalse(c.any { it.farzTamam })
        assertEquals(OturumSonu.FAZLA, o.bitir().son)
    }

    @Test
    fun `cepten erken cikan telefon yarim namazi isaretlemez, sorar`() {
        val k = kayit("cep-3-2")
        val o = RekatOturumu(listOf(NamazBolumu(3, true)), k.yer, yakinlikVar = true)
        o.yakinlik(true)
        oturumKos(k, o, 0, k.n / 4)
        assertTrue(o.rekat >= 2)
        o.yakinlik(false)
        assertEquals(OturumSonu.YARIM, oturumKos(k, o, k.n / 4, k.n / 4 + 200).single().son)
    }

    @Test
    fun `selamdan sonra oturarak tesbihatta kalan kisinin namazi tamamdir`() {
        for (ad in listOf("cep-tilavet", "bilek-tilavet")) {
            val k = kayit(ad)
            val o = RekatOturumu(listOf(NamazBolumu(2, true)), k.yer)
            oturumKos(k, o)
            val c = bekle(k, o, 120).single()
            assertTrue(ad, c.farzTamam)
            assertEquals(ad, OturumSonu.TAMAM, c.son)
        }
    }

    @Test
    fun `kendiliginden izleme ilk rekat kesinlesene dek titremez, namaz yoksa sessizce kapanir`() {
        val k = kayit("cep-3-2")
        val o = RekatOturumu(listOf(NamazBolumu(3, true)), k.yer, otomatik = true)
        val c = oturumKos(k, o)
        assertEquals(listOf(2, 3, RekatOturumu.BITTI), c.map { it.titresim })
        // İlk iniş bir dakikadan önce: başlangıç oturumun başına kırpılır.
        assertEquals(0.0, o.farzBaslangic, 1e-9)

        val bos = RekatOturumu(listOf(NamazBolumu(3, true)), k.yer, otomatik = true, izlemeSuresi = 60.0)
        assertEquals(OturumCiktisi(son = OturumSonu.BOS), bekle(k, bos, 70).single())
    }

    @Test
    fun `izlemede uzun oturma secde sayilmaz, namaz sonra yine yakalanir`() {
        val k = kayit("cep-3-2")
        val o = RekatOturumu(listOf(NamazBolumu(3, true)), k.yer, otomatik = true)
        // İlk inişe kadar oynat, sonra dakikalarca yerde (sandalyede) kal.
        var i = 0
        while (!o.canliGerek) { o.ornek(dt, k.v(i, 0), k.v(i, 1), k.v(i, 2), k.v(i, 3), k.v(i, 4), k.v(i, 5)); i++ }
        repeat((600 / dt).toInt()) { assertNull(o.ornek(dt, k.v(i, 0), k.v(i, 1), k.v(i, 2), 0.0, 0.0, 0.0)) }
        assertFalse(o.canliGerek)
        assertEquals(listOf(2, 3, RekatOturumu.BITTI), oturumKos(k, o).map { it.titresim })
        assertTrue(o.farzBaslangic > 500)
    }

    @Test
    fun `camide gec kalan izleme suren namazda susar, sonraki namazi sayar`() {
        val k = kayit("cep-3-2")
        val o = RekatOturumu(listOf(NamazBolumu(3, true)), k.yer, otomatik = true, baslamisOlabilir = true)
        assertTrue(oturumKos(k, o).isEmpty())
        assertTrue(bekle(k, o, 200).isEmpty())
        assertTrue(oturumKos(k, o).last().farzTamam)
        // Telefon izlemeden sonra cebe konduysa kişi henüz durmamıştı: o namaz sayılır.
        val c = RekatOturumu(listOf(NamazBolumu(3, true)), k.yer, otomatik = true, baslamisOlabilir = true, yakinlikVar = true)
        c.yakinlik(false); c.gecti(20.0); c.yakinlik(true)
        assertTrue(oturumKos(k, c).last().farzTamam)
    }

    @Test
    fun `izlemede tek rekat gorulup birakilirsa soru sorulmaz, elle baslatilirsa sorulur`() {
        val k = kayit("cep-3-2")
        for ((oto, son) in listOf(true to OturumSonu.BOS, false to OturumSonu.YARIM)) {
            val o = RekatOturumu(listOf(NamazBolumu(3, true)), k.yer, otomatik = oto)
            var i = 0
            while (o.rekat < 2) { o.ornek(dt, k.v(i, 0), k.v(i, 1), k.v(i, 2), k.v(i, 3), k.v(i, 4), k.v(i, 5)); i++ }
            assertEquals(son, o.bitir().son)
        }
    }

    @Test
    fun `telefon cepte degilken olcum durur ama izleme penceresi dolar`() {
        val o = RekatOturumu(listOf(NamazBolumu(3, true)), SayacYeri.CEP, otomatik = true, yakinlikVar = true, izlemeSuresi = 60.0)
        assertFalse(o.olcumGerek)
        assertNull(o.gecti(50.0))
        o.yakinlik(true)
        assertTrue(o.olcumGerek)
        o.yakinlik(false)
        assertEquals(OturumSonu.BOS, o.gecti(20.0)?.son)
    }

    @Test
    fun `yakinlik hic gelmezse yine sayilir, sonradan gelirse bastan baslar`() {
        val k = kayit("cep-3-2")
        val o = RekatOturumu(listOf(NamazBolumu(3, true)), k.yer, yakinlikVar = true)
        assertEquals(listOf(1), bekle(k, o, 30).map { it.titresim })
        o.yakinlik(true)
        assertEquals(listOf(1, 2, 3, RekatOturumu.BITTI), oturumKos(k, o).map { it.titresim })
    }

    @Test
    fun `cepten cikarilip bir daha konmayan telefon bes dakikada kapanir`() {
        val k = kayit("cep-3-2")
        val o = RekatOturumu(listOf(NamazBolumu(3, true)), k.yer, yakinlikVar = true)
        o.yakinlik(true); o.yakinlik(false)
        assertEquals(OturumCiktisi(son = OturumSonu.BOS), bekle(k, o, 310).single())
    }

    @Test
    fun `yalniz yanilinca seciliyse sayi titremez`() {
        val k = kayit("cep-fazla")
        val c = oturumKos(k, RekatOturumu(listOf(NamazBolumu(2, true)), k.yer, yalnizYanilinca = true))
        assertEquals(listOf(0, 0, RekatOturumu.FAZLA), c.map { it.titresim })
    }

    @Test
    fun `titresim deseni sayi kadar vurur`() {
        assertEquals(8, RekatOturumu.desen(4).size)
        assertEquals(listOf(140L, 220L, 320L), TitresimGucu.entries.map { RekatOturumu.desen(1, it)[1] })
        assertNull(RekatOturumu.desen(0).firstOrNull())
    }

    /** Ölçüm bekletmeliden canlıya, yarım saniye çakışarak geçer ([RekatOlcer]): hangi anda olursa olsun sayım aynı kalır. */
    @Test
    fun `canli olcume gecerken iki kez gelen ornekler sayimi degistirmez`() {
        val k = kayit("cep-3-2")
        for (gecis in 900..1500 step 25) {
            val o = RekatOturumu(listOf(NamazBolumu(3, true), NamazBolumu(2, false)), k.yer, otomatik = true)
            val c = ArrayList<Int>()
            var n = 0
            val e = OrnekEslestirici { t, ax, ay, az, wx, wy, wz -> n++; o.ornek(t, ax, ay, az, wx, wy, wz)?.let { c.add(it.titresim) } }
            fun ver(i: Int) {
                val t = (i + 1) * 20_000_000L
                fun v(j: Int) = k.v(i, j).toFloat()
                e.donus(t, v(3), v(4), v(5)); e.ivme(t, v(0), v(1), v(2))
            }
            for (i in 0 until gecis) ver(i)
            for (i in gecis - 25 until k.n) ver(i)
            assertEquals(k.n, n)
            assertEquals("gecis $gecis", listOf(2, 3, RekatOturumu.BITTI, 2, RekatOturumu.BITTI), c)
        }
    }
}
