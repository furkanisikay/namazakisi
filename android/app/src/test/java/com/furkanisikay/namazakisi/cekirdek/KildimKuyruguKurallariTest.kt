package com.furkanisikay.namazakisi.cekirdek

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertSame
import org.junit.Assert.assertTrue
import org.junit.Test

class KildimKuyruguKurallariTest {

    private val k = KildimKuyruguKurallari

    @Test
    fun gecerliOgeKaynagiylaEklenir() {
        val l = k.ekle(emptyList(), "2026-10-13", "ogle", k.KAYNAK_WIDGET)!!
        assertEquals(listOf(KuyrukOgesi("2026-10-13_ogle", "2026-10-13", "ogle", "widget", 0)), l)
    }

    @Test
    fun ilkBasisAniKorunur() {
        val l1 = k.ekle(emptyList(), "2026-10-13", "ogle", k.KAYNAK_WIDGET, 1000)!!
        val l2 = k.ekle(l1, "2026-10-13", "ogle", k.KAYNAK_WEAR, 5000)!!
        assertEquals(1000L, k.basarisiz(l2, "2026-10-13_ogle").single().ms)
    }

    @Test
    fun sayacKaynagiKabulEdilir() {
        // Öne çıkarılmış vakit sayacındaki "Kıldım" (issue #282) — kaynak tanıda ayrı görünür.
        val l = k.ekle(emptyList(), "2026-10-13", "ikindi", k.KAYNAK_SAYAC)!!
        assertEquals("sayac", l.single().kaynak)
    }

    @Test
    fun bildirimKaynagiKabulEdilir() {
        // Muhafız bildirimindeki "Kıldım" native yolu (issue #299).
        val l = k.ekle(emptyList(), "2026-10-12", "yatsi", k.KAYNAK_BILDIRIM)!!
        assertEquals("bildirim", l.single().kaynak)
        assertEquals("2026-10-12_yatsi", l.single().id)
    }

    @Test
    fun otomasyonKaynagiKabulEdilir() {
        // Tasker/MacroDroid eklentisinin "Kıldım" eylemi (issue #278).
        val l = k.ekle(emptyList(), "2026-10-13", "aksam", k.KAYNAK_OTOMASYON)!!
        assertEquals("otomasyon", l.single().kaynak)
    }

    @Test
    fun asistanKaynagiKabulEdilir() {
        // Sistem asistanının AppFunctions "Kıldım" çağrısı (issue #94).
        val l = k.ekle(emptyList(), "2026-10-13", "ogle", k.KAYNAK_ASISTAN)!!
        assertEquals("asistan", l.single().kaynak)
    }

    @Test
    fun gecersizOgeReddedilir() {
        assertNull(k.ekle(emptyList(), "13.10.2026", "ogle", k.KAYNAK_WIDGET))
        // Widget kodu 'sabah' kuyruğa GİRMEZ: kayıt katmanı 'imsak' bekler.
        assertNull(k.ekle(emptyList(), "2026-10-13", "sabah", k.KAYNAK_WIDGET))
        assertNull(k.ekle(emptyList(), "2026-10-13", "gunes", k.KAYNAK_KUTU))
        assertNull(k.ekle(emptyList(), null, "ogle", k.KAYNAK_KUTU))
        assertNull(k.ekle(emptyList(), "2026-10-13", "ogle", "bilinmeyen"))
    }

    @Test
    fun ayniVakitFarkliKaynaktanTekOgeKalir() {
        val l1 = k.ekle(emptyList(), "2026-10-13", "yatsi", k.KAYNAK_WEAR)!!
        val l2 = k.ekle(l1, "2026-10-13", "yatsi", k.KAYNAK_WIDGET)!!
        assertSame(l1, l2)
        assertEquals("wear", l2.single().kaynak)
    }

    @Test
    fun geriAlmaVeKildimBirlikteDurmaz() {
        val kildim = k.ekle(emptyList(), "2026-10-13", "ogle", k.KAYNAK_WEAR, 1000)!!
        val geri = k.geriEkle(kildim, "2026-10-13", "ogle", k.KAYNAK_WEAR, 2000)!!
        assertEquals(listOf(KuyrukOgesi("geri_2026-10-13_ogle", "2026-10-13", "ogle", "wear", 0, 2000, geri = true)), geri)
        // Widget ve alarm geri almayı "kılındı bekliyor" saymaz.
        assertFalse("2026-10-13_ogle" in k.bekleyenKimlikler(geri))
        assertEquals(kildim.map { it.copy(ms = 3000) }, k.ekle(geri, "2026-10-13", "ogle", k.KAYNAK_WEAR, 3000))
        assertNull(k.geriEkle(emptyList(), "2026-10-13", "gunes", k.KAYNAK_WEAR))
    }

    @Test
    fun zehirliOgeBesDenemedeDuser() {
        var l = k.ekle(emptyList(), "2026-10-13", "aksam", k.KAYNAK_KUTU)!!
        repeat(KildimKuyruguKurallari.MAKS_DENEME - 1) { l = k.basarisiz(l, "2026-10-13_aksam") }
        assertEquals(4, l.single().deneme)
        l = k.basarisiz(l, "2026-10-13_aksam")
        assertTrue(l.isEmpty())
    }

    @Test
    fun tamamlananOgeCikar() {
        val l = k.ekle(k.ekle(emptyList(), "2026-10-13", "ogle", k.KAYNAK_WIDGET)!!, "2026-10-13", "ikindi", k.KAYNAK_KUTU)!!
        val sonuc = k.tamamlandi(l, "2026-10-13_ogle")
        assertEquals(setOf("2026-10-13_ikindi"), k.bekleyenKimlikler(sonuc))
        assertFalse(k.gecerliMi("2026-10-13", "imsak "))
        assertTrue(k.gecerliMi("2026-10-13", "imsak"))
    }

    @Test
    fun kaynaklarUcDildeAyni() {
        val metin = javaClass.classLoader!!.getResource("kildim-kaynaklari.json")!!.readText()
        val dizi = org.json.JSONObject(metin).getJSONArray("kaynaklar")
        val fikstur = (0 until dizi.length()).map { dizi.getString(it) }.toSet()
        assertEquals(fikstur, k.KAYNAKLAR)
        val l = k.ekle(emptyList(), "2026-10-21", "ogle", k.KAYNAK_CIHAZ)!!
        assertEquals(k.KAYNAK_CIHAZ, l.single().kaynak)
    }
}
