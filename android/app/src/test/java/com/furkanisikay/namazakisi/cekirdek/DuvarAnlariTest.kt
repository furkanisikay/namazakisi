package com.furkanisikay.namazakisi.cekirdek

import org.json.JSONArray
import org.json.JSONObject
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotEquals
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

/** Duvar kâğıdı anlarının JS ile EŞLİĞİ (`duvar-tasarim-ornek.json > an`) ve native kararlar. */
class DuvarAnlariTest {

    private fun kaynak(ad: String) = JSONObject(requireNotNull(javaClass.classLoader?.getResource(ad)) { "$ad yok" }.readText())
    private val an: JSONObject = kaynak("duvar-tasarim-ornek.json").getJSONObject("an")
    private val pencereler = DuvarAnlari.pencerelerCoz(an.getJSONArray("pencereler"))

    private fun JSONArray.nesneler() = (0 until length()).map { getJSONObject(it) }
    private fun bantlar(d: JSONArray) = (0 until d.length()).map { d.getJSONArray(it).let { b -> Bant(b.getDouble(0), b.getDouble(1)) } }
    private fun JSONObject.uzun(ad: String): Long? = if (isNull(ad)) null else getLong(ad)
    private fun ayniBantlar(ad: String, b: List<Bant>, g: List<Bant>) {
        assertEquals(ad, b.size, g.size)
        b.zip(g).forEach { (x, y) ->
            assertEquals(ad, x.ust, y.ust, 1e-9)
            assertEquals(ad, x.alt, y.alt, 1e-9)
        }
    }

    @Test
    fun sabitlerOrnekleAyni() {
        val r = an.getJSONObject("resim")
        assertEquals(r.getDouble("genislik"), DuvarAnlari.RESIM_GENISLIK, 0.0)
        assertEquals(r.getDouble("yukseklik"), DuvarAnlari.RESIM_YUKSEKLIK, 0.0)
        assertEquals(r.getDouble("konuUst"), DuvarAnlari.KONU_UST, 0.0)
        assertEquals(an.getDouble("perde"), DuvarAnlari.PERDE, 0.0)
        val d = an.getJSONObject("durum")
        assertEquals(d.getDouble("boyut"), DuvarAnlari.DURUM_BOYUT, 0.0)
        assertEquals(d.getDouble("satir"), DuvarAnlari.DURUM_SATIR, 0.0)
        assertEquals(d.getDouble("alt"), DuvarAnlari.DURUM_ALT, 0.0)
        assertEquals(GununAyetiKurallari.renkCoz(d.getString("renk")), DuvarAnlari.DURUM_RENK)
        val dar = an.getJSONArray("darAdimlar")
        assertEquals((0 until dar.length()).map { dar.getDouble(it) }, DuvarAnlari.DAR_ADIMLAR)
    }

    @Test
    fun saatBantlariOrnekleri() {
        val s = an.getJSONObject("saat")
        fun alan(ad: String) = s.getJSONArray(ad).let { SaatAlani(it.getDouble(0), it.getDouble(1)) }
        assertEquals(alan("orta"), DuvarAnlari.SAAT_ORTA)
        assertEquals(alan("ust"), DuvarAnlari.SAAT_UST)
        assertEquals(s.getDouble("ustSinir"), DuvarAnlari.UST_SINIR, 0.0)
        val m = s.getJSONArray("ortaMarkalar")
        assertEquals((0 until m.length()).map { m.getString(it) }, DuvarAnlari.ORTA_MARKALAR)
        for (o in an.getJSONArray("saatBantlari").nesneler()) {
            val ekran = if (o.getString("ekran") == "kilit") DuvarEkrani.KILIT else DuvarEkrani.ANA
            val olculen = if (o.isNull("saatAlani")) null else o.getJSONArray("saatAlani").let { SaatAlani(it.getDouble(0), it.getDouble(1)) }
            ayniBantlar("$o", bantlar(o.getJSONArray("beklenen")), DuvarAnlari.bantlar(ekran, olculen, o.getString("marka")))
        }
    }

    @Test
    fun secimOrnekleri() {
        assertEquals(4, pencereler.size)
        for (o in an.getJSONArray("secim").nesneler()) {
            val d = o.getJSONObject("durum")
            val durum = NativeAnDurumu(d.uzun("namazda"), d.uzun("camide"), d.getBoolean("camideCuma"))
            val simdi = o.getLong("simdi")
            assertEquals("$o", if (o.isNull("beklenen")) null else o.getString("beklenen"), DuvarAnlari.sec(simdi, pencereler, durum)?.kod)
            assertEquals("$o", o.uzun("sinir"), DuvarAnlari.sonrakiSinir(simdi, pencereler, durum))
        }
    }

    @Test
    fun isikOrnekleri() {
        for (o in an.getJSONArray("isik").nesneler()) {
            val v = if (o.isNull("vakitler")) null else o.getJSONArray("vakitler").let { d -> (0 until d.length()).map { d.getLong(it) } }
            assertEquals("$o", o.getString("beklenen"), DuvarAnlari.resim(requireNotNull(DuvarAni.coz(o.getString("an"))), o.getLong("simdi"), v))
        }
    }

    @Test
    fun yerOrnekleri() {
        val hepsi = DuvarTasarimi.IZINLI_BANTLAR.getValue(DuvarEkrani.KILIT) +
            bantlar(kaynak("duvar-tasarim-ornek.json").getJSONObject("izinliBantlar").getJSONObject("ios").getJSONArray("kilit"))
        for (o in an.getJSONArray("yer").nesneler()) {
            val g = o.getJSONArray("ekran").getDouble(0)
            val y = o.getJSONArray("ekran").getDouble(1)
            val r = o.getJSONObject("resim")
            val yer = DuvarAnlari.resimYeri(g, y)
            assertEquals(r.getDouble("sol"), yer.x, 1e-6)
            assertEquals(r.getDouble("ust"), yer.y, 1e-6)
            assertEquals(r.getDouble("genislik"), yer.genislik, 1e-6)
            assertEquals(r.getDouble("yukseklik"), yer.yukseklik, 1e-6)
            assertEquals(o.getDouble("konu"), DuvarAnlari.konuUstu(g, y), 1e-9)
            ayniBantlar("$o", bantlar(o.getJSONArray("bantlar")), DuvarAnlari.konuUstuBantlar(hepsi, o.getDouble("konu")))
        }
    }

    @Test
    fun asamaOrnekleri() {
        for (o in an.getJSONArray("asama").nesneler()) {
            val adimlar = o.getJSONArray("adimlar")
            assertEquals((0 until adimlar.length()).map { adimlar.getDouble(it) }, DuvarAnlari.ADIMLAR)
            val gercek = DuvarAnlari.asamalar(
                o.getBoolean("arapca"), o.getBoolean("mealVar"), o.getDouble("merkez"), bantlar(o.getJSONArray("bantlar")), bantlar(o.getJSONArray("darBantlar")),
            )
            val beklenen = o.getJSONArray("beklenen").nesneler()
            assertEquals("$o", beklenen.size, gercek.size)
            beklenen.zip(gercek).forEach { (b, g) ->
                assertEquals(b.getBoolean("arapca"), g.arapca)
                assertEquals(b.getDouble("merkez"), g.merkez, 1e-9)
                assertEquals(if (b.getBoolean("dar")) DuvarAnlari.DAR_ADIMLAR else DuvarAnlari.ADIMLAR, g.adimlar)
                ayniBantlar("$o", bantlar(b.getJSONArray("bantlar")), g.bantlar)
            }
        }
    }

    @Test
    fun durumYeriVeDegmeOrnekleri() {
        for (o in an.getJSONArray("durumYeri").nesneler()) {
            val g = DuvarAnlari.durumYeri(o.getDouble("merkez"), o.getDouble("yukseklik"), bantlar(o.getJSONArray("bantlar")), o.getDouble("ust"), o.getDouble("alt"))
            if (o.isNull("beklenen")) assertNull("$o", g) else assertEquals("$o", o.getDouble("beklenen"), requireNotNull(g), 1e-9)
        }
        for (o in an.getJSONArray("degme").nesneler()) {
            assertEquals("$o", o.getBoolean("beklenen"), DuvarAnlari.konuyaDegiyor(o.getDouble("alt"), o.getDouble("konu")))
        }
    }

    // --- Yük, alarm, imza ---------------------------------------------------------------------

    private fun yuk(duvar: JSONObject = JSONObject().put("acik", true).put("zemin", "gece"), anlar: Any? = anlarJson()): GununAyetiYuku =
        requireNotNull(GununAyetiKurallari.coz(kaynak("gunun-ayeti-ornek.json").put("duvar", duvar).put("anlar", anlar).toString()))

    private fun anlarJson(): JSONObject {
        val icerik = JSONObject()
        for (a in DuvarAni.values()) {
            icerik.put(a.kod, JSONObject().put("gun", a.kod).put("baslangicMs", 0).put("ref", a.kod).put("ar", "ar").put("meal", "m ${a.kod}").put("kisaKunye", "k").put("mealKaynagi", "q").put("durum", "d ${a.kod}"))
        }
        return JSONObject().put("icerik", icerik).put("pencereler", an.getJSONArray("pencereler"))
    }

    private val cuma = pencereler.first { it.an == DuvarAni.CUMA }

    @Test
    fun etkinAnYuktenGelir() {
        val y = yuk()
        assertEquals("d cuma", DuvarAnlari.etkin(y, cuma.bas, NativeAnDurumu())?.durum)
        assertEquals("m namazda", DuvarAnlari.etkin(y, 1, NativeAnDurumu(namazda = 2))?.kayit?.meal)
        // Bitiş anında biter; ayar kapalıysa, eski ya da bozuk yükte an yoktur.
        assertNull(DuvarAnlari.etkin(y, 2, NativeAnDurumu(namazda = 2)))
        assertNull(DuvarAnlari.etkin(yuk(JSONObject().put("acik", true).put("an", JSONObject().put("acik", false))), cuma.bas, NativeAnDurumu()))
        assertNull(DuvarAnlari.etkin(yuk(anlar = null), cuma.bas, NativeAnDurumu(namazda = Long.MAX_VALUE)))
        assertNull(DuvarAnlari.etkin(yuk(anlar = "x"), cuma.bas, NativeAnDurumu()))
    }

    @Test
    fun suregidenSahneninIsigiVakitGirinceDegisir() {
        val dk = 60_000L
        val t = 1_798_000_000_000L
        val v = listOf(t, t + 90 * dk, t + 500 * dk, t + 650 * dk, t + 740 * dk)
        val y = yuk().let { it.copy(plan = listOf(it.plan.first().copy(baslangicMs = t, vakitler = v)), anlar = it.anlar.copy(pencereler = emptyList())) }
        val namazda = NativeAnDurumu(namazda = t + 800 * dk)
        assertEquals("namazda", DuvarAnlari.etkin(y, v[1], namazda)?.resim)
        assertEquals("namazda-aksam", DuvarAnlari.etkin(y, v[3], namazda)?.resim)
        // İkindi gündüzü değiştirmez: uyanma akşama kurulur; yatsıdan sonra an biter.
        assertEquals(v[3], GununAyetiKurallari.sonrakiUyanmaMs(y, v[1], namazda))
        assertEquals(v[4], GununAyetiKurallari.sonrakiUyanmaMs(y, v[3], namazda))
        assertEquals(t + 800 * dk, GununAyetiKurallari.sonrakiUyanmaMs(y, v[4], namazda))
    }

    @Test
    fun alarmAnSinirindaKurulur() {
        val y = yuk()
        val simdi = cuma.bas
        assertEquals(cuma.bit, GununAyetiKurallari.sonrakiUyanmaMs(y, simdi))
        assertEquals(simdi + 5, GununAyetiKurallari.sonrakiUyanmaMs(y, simdi, NativeAnDurumu(namazda = simdi + 5)))
        val kapali = y.copy(duvar = y.duvar.copy(an = DuvarAnAyari(acik = false)))
        assertEquals(GununAyetiKurallari.sonrakiSinirMs(y.plan, simdi), GununAyetiKurallari.sonrakiUyanmaMs(kapali, simdi, NativeAnDurumu(namazda = simdi + 5)))
    }

    @Test
    fun imzaAnBasinaBirKezDegisir() {
        val y = yuk()
        val d = y.duvar
        val gun = GununAyetiKurallari.duvarImzasi(y.plan.first(), y.metin, d)
        fun imza(a: DuvarAni, ayar: DuvarAyari = d): String {
            val i = y.anlar.icerik.getValue(a)
            return GununAyetiKurallari.duvarImzasi(i.kayit, y.metin, ayar, an = i)
        }
        assertEquals(DuvarAni.values().size, DuvarAni.values().map { imza(it) }.toSet().size)
        assertNotEquals(gun, imza(DuvarAni.NAMAZDA))
        val n = imza(DuvarAni.NAMAZDA)
        // Görünmeyen zemin ve süs imzayı değiştirmez.
        assertEquals(n, imza(DuvarAni.NAMAZDA, d.copy(zemin = DuvarZemini.PALET, sus = DuvarSusAyari(SusTuru.MIHRAP))))
        // Durum yazısının yeri yalnız çizilen ekranda ve yazı görünürken sayılır.
        assertNotEquals(n, imza(DuvarAni.NAMAZDA, d.copy(an = d.an.copy(kilitY = 0.1))))
        assertEquals(n, imza(DuvarAni.NAMAZDA, d.copy(an = d.an.copy(anaY = 0.1))))
        val yazisiz = d.copy(an = d.an.copy(durum = false))
        assertNotEquals(n, imza(DuvarAni.NAMAZDA, yazisiz))
        assertEquals(imza(DuvarAni.NAMAZDA, yazisiz), imza(DuvarAni.NAMAZDA, yazisiz.copy(an = yazisiz.an.copy(kilitY = 0.1))))
        // Anlar yokken olağan imza an ayarından etkilenmez.
        assertEquals(gun, GununAyetiKurallari.duvarImzasi(y.plan.first(), y.metin, yazisiz))
        assertTrue(y.anlar.pencereler.isNotEmpty())
    }
}
