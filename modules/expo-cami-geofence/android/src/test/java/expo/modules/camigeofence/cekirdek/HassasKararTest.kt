package expo.modules.camigeofence.cekirdek

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import org.json.JSONObject

/** Üst kattaki ofis ile alt kattaki mescidi ayıran kural; sayılar IPIN 2026 ölçümünden. */
class HassasKararTest {
    private val dk = 60_000L
    private val simdi = 1_800_000_000_000L
    private val ofisHPa = 1010.0
    /** İki kat aşağı. */
    private val mescitHPa = 1010.74
    private val mescitIzi = mapOf("a" to -45, "b" to -60, "c" to -75)
    private val ofisIzi = mapOf("c" to -50, "d" to -48, "e" to -66)
    private val ofisHalkasi = listOf(BasincOrnegi(simdi - 6 * dk, ofisHPa), BasincOrnegi(simdi - 3 * dk, ofisHPa + 0.02))
    private val ogrenmis = HassasBilgi(tanitildiMs = 1, izler = listOf(mescitIzi), katFarki = 0.72, girisSayisi = 3)

    private fun karar(
        hPa: Double? = mescitHPa,
        halka: List<BasincOrnegi> = ofisHalkasi,
        benzerlik: Double? = 0.95,
        diger: Double = 0.0,
        tarandi: Boolean = true,
        bilgi: HassasBilgi = ogrenmis,
        wifi: Boolean = true,
        vakitGirdi: Boolean = true,
        soruldu: Boolean = false,
        bicim: String = "akilli",
    ) = HassasKarar.karar(HassasGirdi(simdi, wifi, hPa, halka, benzerlik, diger, tarandi, vakitGirdi, soruldu, bilgi, bicim)).eylem

    @Test
    fun katVeOdaUyuncaOgrenmisYerKendiliginenAcilir() {
        assertEquals(HassasEylem.AC, karar())
        assertEquals(HassasEylem.AC, karar(soruldu = true))
        assertEquals(HassasEylem.SOR, karar(bicim = "sorarak"))
    }

    @Test
    fun ilkUcGiristeSorar() {
        for (n in 0..2) assertEquals(HassasEylem.SOR, karar(bilgi = ogrenmis.copy(girisSayisi = n)))
        assertEquals(HassasEylem.BEKLE, karar(bilgi = ogrenmis.copy(girisSayisi = 0), soruldu = true))
        assertEquals(HassasEylem.AC, karar(bilgi = ogrenmis.copy(girisSayisi = 0), bicim = "otomatik"))
    }

    @Test
    fun ofistenKipirdamayanKisiyeHicbirZamanSorulmaz() {
        // Wifi izi yanlışlıkla çok benzese bile basınç aynıysa kişi kat değiştirmemiştir.
        assertEquals(HassasEylem.BEKLE, karar(hPa = ofisHPa, benzerlik = 0.99))
        assertEquals(HassasEylem.BEKLE, karar(hPa = ofisHPa, benzerlik = null, tarandi = false))
        assertEquals(HassasEylem.BEKLE, karar(hPa = ofisHPa, wifi = false))
    }

    @Test
    fun ayniKattakiYerdeVakitBasinaBirKezSorar() {
        val ayniKat = ogrenmis.copy(katFarki = null)
        assertEquals(HassasEylem.SOR, karar(hPa = ofisHPa, bilgi = ayniKat))
        assertEquals(HassasEylem.BEKLE, karar(hPa = ofisHPa, bilgi = ayniKat, soruldu = true))
        assertEquals("oda uymuyor", HassasEylem.BEKLE, karar(hPa = ofisHPa, bilgi = ayniKat, benzerlik = 0.70))
        assertEquals(HassasEylem.BEKLE, karar(hPa = ofisHPa, bilgi = ayniKat, wifi = false))
    }

    @Test
    fun ayniKattaBaskaOdaVeTersYonAcmaz() {
        assertEquals(HassasEylem.BEKLE, karar(benzerlik = 0.40))
        // Yukarı çıktı: kat tutmuyor, wifi çok benziyorsa en fazla sorulur.
        assertEquals(HassasEylem.BEKLE, karar(hPa = 1009.3, benzerlik = 0.70))
        assertEquals(HassasEylem.SOR, karar(hPa = 1009.3, benzerlik = 0.95))
        // İki kat aşağıdaki mescit bir kat inişte açılmaz.
        assertEquals(HassasEylem.SOR, karar(hPa = 1010.37))
        assertEquals(HassasEylem.BEKLE, karar(benzerlik = 0.8, diger = 0.9))
    }

    @Test
    fun ilkBakistaMescitteyseSorar() {
        // Vakitten önce inmiş kişi: önceki basınç yok, oda tanıdık.
        assertEquals(HassasEylem.SOR, karar(halka = emptyList()))
        assertEquals(HassasEylem.BEKLE, karar(halka = emptyList(), benzerlik = 0.70))
    }

    @Test
    fun tazeTaramaYoksaOnceTararSonraSorar() {
        assertEquals(HassasEylem.TARA, karar(benzerlik = null, tarandi = false))
        assertEquals(HassasEylem.SOR, karar(benzerlik = null, tarandi = true))
        // Basıncı olmayan telefon: tarama da yoksa bekler.
        assertEquals(HassasEylem.TARA, karar(hPa = null, benzerlik = null, tarandi = false))
        assertEquals(HassasEylem.BEKLE, karar(hPa = null, benzerlik = null, tarandi = true))
        assertEquals(HassasEylem.SOR, karar(hPa = null, benzerlik = 0.9))
    }

    @Test
    fun eksikSecimdeVakitBasinaBirKezSorar() {
        assertEquals(HassasEylem.SOR, karar(wifi = false))
        assertEquals(HassasEylem.BEKLE, karar(wifi = false, soruldu = true))
        assertEquals(HassasEylem.SOR, karar(wifi = false, hPa = null))
        assertEquals(HassasEylem.BEKLE, karar(wifi = false, hPa = null, vakitGirdi = false))
        assertEquals(HassasEylem.BEKLE, karar(wifi = false, hPa = null, soruldu = true))
        val tam = HassasSecimi(wifi = true, kat = true)
        assertTrue(HassasKarar.vakitBittiMi(true, tam, basincVar = false, ogrenmis, "akilli"))
        assertFalse(HassasKarar.vakitBittiMi(true, tam, basincVar = true, ogrenmis, "akilli"))
        assertTrue(HassasKarar.vakitBittiMi(true, tam, basincVar = true, ogrenmis, "sorarak"))
        assertFalse(HassasKarar.vakitBittiMi(false, tam, basincVar = false, ogrenmis, "akilli"))
    }

    @Test
    fun benzerlikAyniOdadaYuksekBaskaOdadaDusuk() {
        assertEquals(1.0, HassasKarar.benzerlik(mescitIzi, mescitIzi), 1e-9)
        assertTrue(HassasKarar.benzerlik(mescitIzi, mapOf("a" to -49, "b" to -57, "c" to -80)) > 0.95)
        assertTrue(HassasKarar.benzerlik(mescitIzi, ofisIzi) < HassasKarar.UZAK_ESIK)
        assertEquals(0.0, HassasKarar.benzerlik(mescitIzi, emptyMap()), 0.0)
        assertEquals(0.0, HassasKarar.benzerlik(mapOf("a" to -100), mapOf("a" to -100)), 0.0)
        assertEquals(0.0, HassasKarar.enIyiBenzerlik(emptyList(), mescitIzi), 0.0)
    }

    @Test
    fun havaDegisimiKatSayilmaz() {
        // Fırtınada saatte 0,6 hPa: 12 dakikada 0,12.
        val halka = (1..6).map { BasincOrnegi(simdi - it * 3 * dk, 1010.0 + it * 0.03) }
        assertNull(HassasKarar.katDegisimi(simdi, 1010.0, halka))
        assertNull(HassasKarar.katDegisimi(simdi, 1010.0, listOf(BasincOrnegi(simdi - 13 * dk, 1005.0))))
        assertNull(HassasKarar.katDegisimi(simdi, null, ofisHalkasi))
        assertEquals(0.74, HassasKarar.katDegisimi(simdi, mescitHPa, ofisHalkasi)!!, 1e-6)
    }

    @Test
    fun merdivendenGecenYerlesmemistir() {
        assertTrue(HassasKarar.yerlestiMi(1010.74, 1010.70))
        assertFalse(HassasKarar.yerlestiMi(1010.40, 1010.74))
        assertTrue(HassasKarar.yerlestiMi(null, 1010.0))
    }

    @Test
    fun cikis() {
        val giris = simdi - 10 * dk
        val icerde = listOf(BasincOrnegi(giris - 5 * dk, ofisHPa), BasincOrnegi(giris - 5_000, mescitHPa), BasincOrnegi(simdi - 3 * dk, mescitHPa))
        assertFalse("girişin kendisi çıkış sayılmaz", HassasKarar.ciktiMi(simdi, giris, mescitHPa, icerde, null, emptyList()))
        assertTrue(HassasKarar.ciktiMi(simdi, giris, ofisHPa, icerde, 0.74, emptyList()))
        assertTrue(HassasKarar.ciktiMi(simdi, giris, ofisHPa, icerde, null, emptyList()))
        assertFalse("bir kat daha inmek (abdesthane) çıkış değil", HassasKarar.ciktiMi(simdi, giris, 1011.1, icerde, 0.74, emptyList()))
        assertTrue(HassasKarar.ciktiMi(simdi, giris, null, emptyList(), null, listOf(0.9, 0.3, 0.2)))
        assertFalse(HassasKarar.ciktiMi(simdi, giris, null, emptyList(), null, listOf(0.3, 0.8)))
        assertTrue("ara katta duran da çıkmıştır", HassasKarar.ciktiMi(simdi, giris, mescitHPa - 0.37, icerde, 1.2, emptyList()))
        assertTrue("aynı kattaki odasına döndü", HassasKarar.ciktiMi(simdi, giris, mescitHPa, icerde, 0.74, listOf(0.1, 0.1)))
        assertFalse(HassasKarar.ciktiMi(simdi, giris, mescitHPa, icerde, 0.74, listOf(0.9, 0.1)))
    }

    @Test
    fun pencereVaktinSonunaUzarImsaktaUzamaz() {
        val g = simdi
        fun p(bas: Long, sonDk: Int, vakit: String, cuma: Boolean = false) = KapiPenceresi(bas, bas + sonDk * dk, vakit, "2027-01-01", cuma)
        val l = HassasKarar.pencereler(
            listOf(p(g + 600 * dk, 80, "ikindi"), p(g, 80, "imsak"), p(g + 420 * dk, 180, "ogle", cuma = true), p(g + 700 * dk, 80, "aksam")),
        )
        assertEquals(listOf("imsak", "ogle", "ikindi", "aksam"), l.map { it.kapi.vakit })
        assertEquals(g + 80 * dk, l[0].son)
        assertEquals(g + 510 * dk, l[1].girisMs)
        assertEquals("sonraki vaktin kapısında biter", g + 600 * dk, l[1].son)
        assertEquals(g + 700 * dk, l[2].son)
        assertEquals(g + 720 * dk + HassasKarar.PENCERE_AZAMI_MS, l[3].son)
        assertNull(HassasKarar.simdikiPencere(g + 100 * dk, l))
        assertEquals("ikindi", HassasKarar.simdikiPencere(g + 600 * dk, l)?.kapi?.vakit)
        assertEquals(HassasKarar.YOKLAMA_SIK_MS, HassasKarar.aralikMs(l[3].girisMs, l[3]))
        assertEquals(HassasKarar.YOKLAMA_SEYREK_MS, HassasKarar.aralikMs(l[3].girisMs + 61 * dk, l[3]))
    }

    @Test
    fun evetVeHayirOgretir() {
        val b = HassasKarar.evet(ogrenmis.copy(girisSayisi = 1, katFarki = null), 0.7, ofisIzi)
        assertEquals(2, b.girisSayisi)
        assertEquals(0.7, b.katFarki!!, 0.0)
        assertEquals(2, b.izler.size)
        assertEquals(0.7, HassasKarar.evet(b, null, null).katFarki!!, 0.0)
        assertEquals(HassasKarar.IZ_AZAMI, (1..6).fold(b) { x, _ -> HassasKarar.evet(x, null, ofisIzi) }.izler.size)
        val h = (1..6).fold(b) { x, _ -> HassasKarar.hayir(x, ofisIzi) }
        assertEquals(0, h.girisSayisi)
        assertEquals(HassasKarar.IZ_AZAMI, h.digerIzler.size)
    }

    @Test
    fun ayarKaydiCozulur() {
        assertNull(YerKaydi.coz(JSONObject("""{"kendi":true}""")).hassas)
        val h = YerKaydi.coz(JSONObject("""{"kendi":true,"hassas":{"wifi":false}}""")).hassas
        assertNotNull(h)
        assertEquals(HassasSecimi(wifi = false, kat = true), h)
    }
}
