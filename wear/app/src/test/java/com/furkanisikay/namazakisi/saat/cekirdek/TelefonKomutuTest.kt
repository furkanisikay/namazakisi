package com.furkanisikay.namazakisi.saat.cekirdek

import org.json.JSONObject
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

/**
 * Sözleşme nöbetçisi (saat W3): telefon `SaatKomutKurallariTest` AYNI
 * `saat-komut-ornekleri.json`'u okur. Biri değişip diğeri değişmezse bir taraf kırılır.
 */
class TelefonKomutuTest {
    /** `JSONObject.similar` android.jar taklidinde yok (derleme yolu) → anahtar anahtar karşılaştır. */
    private fun ayni(a: JSONObject, b: JSONObject): Boolean {
        val anahtarlar = a.keys().asSequence().toSet()
        return anahtarlar == b.keys().asSequence().toSet() && anahtarlar.all { a.get(it).toString() == b.get(it).toString() }
    }

    private fun oku(ad: String) = javaClass.classLoader!!.getResource(ad)!!.readText()
    private val fikstur = JSONObject(oku("saat-komut-ornekleri.json"))
    private val simdi = fikstur.getLong("simdiMs")

    @Test
    fun saatinUrettigiAcIstegiFiksturdekiIlkIstektir() {
        val yuk = (YukCozucu.coz(oku("ornek-yuk.json")) as CozumSonucu.Basarili).yuk
        val uretilen = JSONObject(TelefonKomutu.namazModuAc(yuk, simdi))
        val beklenen = fikstur.getJSONArray("namazModu").getJSONObject(0).getJSONObject("istek")
        assertTrue("$uretilen", ayni(uretilen, beklenen))
    }

    @Test
    fun yukYokkenVakitsizIstekVeTavan() {
        val o = JSONObject(TelefonKomutu.namazModuAc(null, simdi))
        assertEquals("ac", o.getString("islem"))
        assertTrue(!o.has("vakit"))
        assertEquals(simdi + TelefonKomutu.SAAT_MODU_AZAMI_MS, o.getLong("bitisMs"))
    }

    @Test
    fun durumCozulurVeBitisGecinceGosterilmez() {
        val d = TelefonKomutu.durumCoz(fikstur.getJSONObject("durum").toString())!!
        assertEquals("Fatih Camii", d.camide!!.ad)
        assertNull(d.soru)
        assertEquals(1791805000000L, d.modBitisMs)
        assertEquals("Salon TV", d.tv)
        assertTrue(d.copy(tv = null).gecerli(1791805000001L).bos)
        // Eski telefon alanı göndermez.
        assertNull(TelefonKomutu.durumCoz("""{"camide":null,"soru":null,"modBitisMs":null}""")!!.tv)
        assertNull(TelefonKomutu.durumCoz("bozuk"))
    }

    @Test
    fun televizyonIstegiFiksturleAyniVeTelefonunCumlesiOkunur() {
        val o = fikstur.getJSONObject("tvBirlikte")
        assertEquals(o.getString("yol"), TelefonKomutu.TV_BIRLIKTE_YOLU)
        assertTrue(o.getInt("dk") in TelefonKomutu.TV_DAKIKALARI)
        assertTrue(ayni(JSONObject(TelefonKomutu.tvBirlikte(o.getInt("dk"))), o.getJSONObject("istek")))
        assertEquals("Salon TV: Birlikte kılalım", TelefonKomutu.sonucCoz("""{"sonuc":"tamam","metin":"Salon TV: Birlikte kılalım"}""").metin)
    }

    @Test
    fun cevapMetinleriKibarVeHalEkiYok() {
        assertEquals("Namaz modu açık · bitiş 13:40", TelefonKomutu.modMetni("acildi", "13:40"))
        assertEquals("Telefonunuzda Namaz modunu bir kez açın", TelefonKomutu.modMetni("erisimYok", null))
        assertEquals("Telefonunuzda Namaz modunu bir kez açın", TelefonKomutu.modMetni("kapali", null))
        assertEquals("Telefonunuza ulaşılamadı", TelefonKomutu.modMetni(TelefonKomutu.sonucCoz(null).sonuc, null))
        assertEquals(TelefonKomutu.Sonuc("acildi", 5L), TelefonKomutu.sonucCoz("""{"sonuc":"acildi","bitisMs":5}"""))
        assertEquals("Bu yer bir daha cami sayılmaz", TelefonKomutu.camiMetni("camiDegil", "tamam"))
        assertEquals("Bu soru artık geçerli değil", TelefonKomutu.camiMetni("evet", "gecersiz"))
    }

    /**
     * Saatin uyandırma cevabı, telefonun okuduğu fikstürle birebir. ERTELE YOK (2026-10-19):
     * `eskiSaat` kaydı güncelleme öncesi saatin cevabıdır, yeni saat onu ÜRETMEZ (atlanır;
     * telefonun onu yok saydığı `SaatKomutKurallariTest`'te). Fikstürde en az bir yeni kayıt olmalı.
     */
    @Test
    fun uyandirmaCevabiFiksturleAyni() {
        val dizi = fikstur.getJSONArray("uyandirma")
        var yeni = 0
        for (i in 0 until dizi.length()) {
            val o = dizi.getJSONObject(i)
            if (o.optBoolean("eskiSaat", false)) continue
            assertTrue("#$i", o.getString("islem") == "kapat" || o.getString("islem") == "kildim")
            val uretilen = JSONObject(TelefonKomutu.uyandirmaKapandi(o.getString("id"), o.getString("islem"), o.getLong("sonMs")))
            assertTrue("#$i $uretilen", ayni(uretilen, o))
            yeni++
        }
        assertTrue(yeni > 0)
    }

    @Test
    fun saatHaliVeYollarFiksturleAyni() {
        assertEquals(fikstur.getString("saatHaliYolu"), TelefonKomutu.SAAT_HALI_YOLU)
        assertEquals(fikstur.getString("uyandirmaSarjdaYolu"), TelefonKomutu.UYANDIRMA_SARJDA_YOLU)
        assertEquals(fikstur.getString("uyandirmaCevapOneki"), TelefonKomutu.UYANDIRMA_CEVAP_ONEKI)
        val dizi = fikstur.getJSONArray("saatHali")
        assertTrue(ayni(JSONObject(TelefonKomutu.saatHali(true, 98)), dizi.getJSONObject(0)))
        assertTrue(ayni(JSONObject(TelefonKomutu.saatHali(false, null)), dizi.getJSONObject(1)))
    }

    /** NÖBETÇİ (inceleme bulgusu 7): telefonda susturulan uyandırma yolu iki tarafta aynı; yalnız uyandırma kimliği. */
    @Test
    fun telefondaKapandiYoluVeKimlikKapisi() {
        assertEquals(fikstur.getString("telefondaKapandiYolu"), TelefonKomutu.TELEFONDA_KAPANDI_YOLU)
        val dizi = fikstur.getJSONArray("uyandirma")
        for (i in 0 until dizi.length()) assertTrue(UyandirmaZinciri.uyandirmaKimligiMi(dizi.getJSONObject(i).getString("id")))
        assertTrue(!UyandirmaZinciri.uyandirmaKimligiMi("muhafiz_2026-10-12_vakit_ogle_seviye_2_dk_25"))
        assertTrue(!UyandirmaZinciri.uyandirmaKimligiMi("nafile_2026-10-12_kusluk_45"))
    }
}
