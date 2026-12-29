package com.furkanisikay.namazakisi.cekirdek

import org.json.JSONArray
import org.json.JSONObject
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

/** Ortak örnek `dunya-ornek.json`: Swift ikizi aynı hâlleri, aynı noktaları ve aynı renkleri vermeli. */
class DunyaKutusuTest {
    private val ornek = JSONObject(javaClass.classLoader!!.getResource("dunya-ornek.json")!!.readText())
    private val yuk = ornek.getJSONObject("yuk")
    private val veri = DunyaVerisi.coz(yuk.getJSONObject("dunya"))
    private val vakitler = yuk.getJSONArray("vakitler").nesneler()
        .map { VakitAni(it.getString("vakit"), it.getLong("ms"), it.getString("tarih")) }

    private fun JSONArray.nesneler() = (0 until length()).map(::getJSONObject)
    private fun JSONObject.metin(k: String) = if (isNull(k)) null else getString(k)
    private fun kanallar(renk: Int) = listOf(renk shr 16 and 255, renk shr 8 and 255, renk and 255)

    /** Yapay dilim: enlem ve dilimle değişen gündüz, seyrek gece ışığı (`main.swift` ile aynı). */
    private fun karo(i: Int) = IntArray(DunyaCizimi.KARO_EN * DunyaCizimi.KARO_BOY) { n ->
        val s = n / DunyaCizimi.KARO_EN
        if (s < 2048) ((60 + i * 8) shl 16) or ((40 + s / 16) shl 8) or 90
        else if ((s / 32 + n % DunyaCizimi.KARO_EN / 32) % 3 == 0) 0x969696 else 0
    }

    @Test
    fun hallerOrnegeUyar() = ornek.getJSONArray("haller").nesneler().forEach { h ->
        val kilinan = h.getJSONArray("kilinan").let { k -> (0 until k.length()).map(k::getString) }
        val hal = DunyaKarari.hal(vakitler, h.getLong("simdiMs"), veri) { it.kod in kilinan }
        assertEquals(
            h.getString("ad"),
            listOf(h.metin("kilinacak"), kilinan.firstOrNull(), h.metin("hedef"), h.metin("isik"), h.metin("sehir")),
            listOf(hal?.kilinacak?.kod, hal?.kilinan?.kod, hal?.hedef?.kod, hal?.isik?.kod, hal?.sehir?.ad),
        )
    }

    @Test
    fun cizimlerOrnegeUyar() = ornek.getJSONArray("cizimler").nesneler().forEach { c ->
        val en = c.getInt("en")
        val yukseklik = c.getInt("yukseklik")
        val simdi = c.getLong("simdiMs")
        val hal = DunyaKarari.hal(vakitler, simdi, veri) { false }!!
        val cizim = DunyaCizimi(DunyaBoyu.valueOf(c.getString("boy")), en, yukseklik, veri, hal, simdi)
        val siz = cizim.yer(veri.enlem, veri.boylam)!!
        assertEquals(c.getJSONArray("siz").getDouble(0), siz.first.toDouble(), .02)
        assertEquals(c.getJSONArray("siz").getDouble(1), siz.second.toDouble(), .02)
        val resim = cizim.ciz(::karo)
        val renkler = c.getJSONArray("renkler")
        for (n in 0 until renkler.length()) {
            val renk = resim[(yukseklik - 1 - n / 4 * (yukseklik / 5)) * en + (n % 4 * 2 + 1) * en / 8]
            kanallar(renkler.getInt(n)).zip(kanallar(renk)).forEach { (b, g) -> assertEquals("${c.getString("boy")} nokta $n", b.toDouble(), g.toDouble(), 2.0) }
        }
    }

    /** Asıl söz: ışık, vakit KULLANICIYA girdiğinde kullanıcının üstündedir (hesap yöntemi ne olursa olsun). */
    @Test
    fun isikVakitGirinceKullanicininUstunde() {
        val siyah = IntArray(DunyaCizimi.KARO_EN * DunyaCizimi.KARO_BOY)
        for (giris in vakitler.filter { it.tarih == "2026-12-26" }) {
            val en = 120
            val boy = 56
            fun parlaklik(farkDk: Int): Int {
                val simdi = giris.ms + farkDk * 60_000L
                val hal = DunyaHali(null, null, giris, giris, null)
                val c = DunyaCizimi(DunyaBoyu.GENIS, en, boy, veri, hal, simdi)
                val (x, y) = c.yer(veri.enlem, veri.boylam)!!
                return c.ciz { siyah }[y.toInt() * en + x.toInt()] shr 16 and 255
            }
            assertTrue("${giris.kod}: önce ${parlaklik(-60)}, girince ${parlaklik(4)}", parlaklik(4) > parlaklik(-60) + 20)
        }
    }
}
