package com.furkanisikay.namazakisi.saat.cekirdek

import java.time.Instant
import java.time.ZoneId

/**
 * Ana ekran sahnesinin kararı: hangi gökyüzü, ortada hangi yazı, altta hangi düğme. SAF, JVM testli.
 *
 * Kılınmamış vakit sürerken soru "ne kadar kaldı?"dır (`AnaEkranKarari`), kılındıktan sonra ve
 * güneş ile öğle arasında "sıradaki namaza ne kadar var?"dır. Taç ya da çerçeve çevrilince
 * ([kur] `secim`) günün altı vakti tek tek gezilir.
 */
object SahneKarari {
    /** Kenar halkası 24 saattir: alt orta gece yarısı, saat yönünde. Açılar Compose düzeninde (0° = saat 3). */
    data class Dilim(val vakit: String, val basAci: Float, val tarama: Float, val kilindi: Boolean)

    enum class Tus { KILDIM, GERI_AL, KISAYOLLAR, YOK }

    /** Alt satır: çekirdeğin metni ya da kaynaktan yazılan durum. */
    sealed interface Alt {
        data class Metin(val yazi: String) : Alt
        data object Kerahat : Alt
        data class KerahatSuresi(val sure: String) : Alt
        data object Kilindi : Alt
        data class Sonra(val sure: String) : Alt
        data object Yok : Alt
    }

    data class Ekran(
        /** Gökyüzü ve renk tonu */
        val gokyuzu: String,
        val ust: String,
        /** Ortadaki iri yazı: birimli süre ya da ([sayac] null iken) saat */
        val sayac: AnaEkranKarari.Sayac?,
        val saat: String,
        val alt: Alt,
        val renk: Long,
        val tus: Tus,
        /** Düğmenin işaretleyeceği ya da geri alacağı satır */
        val satir: VakitHesabi.Satir?,
        val halka: List<Dilim>,
        /** Halkadaki noktanın açısı: şu an ya da gezilen vakit */
        val noktaAcisi: Float,
        val fener: Boolean,
        val aciklama: String,
    )

    const val DK_ACI = 0.25f
    /** Komşu vakitlerin yayları arasındaki boşluğun yarısı (dk). */
    private const val BOSLUK_DK = 16f
    private const val DK = 60_000L
    private const val GUN_DK = 1440

    /** Bu an ile sonraki namaz arasında seçim yokken "şimdi"nin sırası (0..5). */
    fun simdikiSira(yuk: Yuk, simdi: Long): Int =
        VakitHesabi.simdiki(yuk, simdi)?.let { VAKITLER.indexOf(it.vakit) } ?: 0

    fun aci(ms: Long, bolge: ZoneId = ZoneId.systemDefault()): Float {
        val s = Instant.ofEpochMilli(ms).atZone(bolge)
        return 90f + (s.hour * 60 + s.minute) * DK_ACI
    }

    fun halka(yuk: Yuk, tarih: String, satirlar: List<VakitHesabi.Satir>, bolge: ZoneId = ZoneId.systemDefault()): List<Dilim> {
        val gun = yuk.gunler.firstOrNull { it.tarih == tarih } ?: return emptyList()
        // Yatsı ertesi imsakta biter; yükün son gününde kendi imsağı yeterince yakındır.
        val ertesiImsak = yuk.gunler.firstOrNull { it.tarih > tarih }?.vakitler?.get("imsak") ?: gun.vakitler.getValue("imsak")
        return satirlar.map { s ->
            val sonraki = VAKITLER.getOrNull(VAKITLER.indexOf(s.vakit) + 1)
            val bas = aci(s.ms, bolge)
            val bitis = aci(if (sonraki != null) gun.vakitler.getValue(sonraki) else ertesiImsak, bolge)
            val uzunlukDk = Math.floorMod(Math.round((bitis - bas) / DK_ACI), GUN_DK)
            // Çok kısa vakitte (yüksek enlem) boşluk yayı yutmasın.
            val bosluk = minOf(BOSLUK_DK, uzunlukDk * 0.2f)
            Dilim(s.vakit, bas + bosluk * DK_ACI, (uzunlukDk - bosluk * 2) * DK_ACI, s.kilindi)
        }
    }

    /**
     * @param secim taçla gezilen vaktin `VAKITLER` sırası; null = şimdi
     * @return yük bittiyse null ("telefonunuzda açın")
     */
    fun kur(
        yuk: Yuk,
        simdi: Long,
        bugun: String,
        bekleyen: Set<String>,
        secim: Int? = null,
        dil: String = "tr",
        bolge: ZoneId = ZoneId.systemDefault(),
    ): Ekran? {
        val g = AnaEkranKarari.kur(yuk, simdi, bugun, bekleyen, dil) ?: return null
        val d = saatDili(dil)
        val satirlar = VakitHesabi.satirlar(yuk, simdi, bugun, bekleyen)
        val aktifGun = VakitHesabi.aktifGun(yuk, simdi, bugun)
        val halka = halka(yuk, aktifGun, satirlar, bolge)
        val simdikiVakit = VakitHesabi.simdiki(yuk, simdi)?.vakit ?: g.sayilan.vakit
        val fark = { ms: Long -> VakitHesabi.kalanMetni(ms - simdi, dil) }

        val vakit = secim?.let { VAKITLER.getOrNull(it) }
        val gun = yuk.gunler.firstOrNull { it.tarih == aktifGun }
        if (vakit != null && gun != null) {
            val ms = gun.vakitler.getValue(vakit)
            val satir = satirlar.firstOrNull { it.vakit == vakit }
            val saat = VakitHesabi.saat(ms, bolge)
            return Ekran(
                gokyuzu = vakit, ust = d.vakitAdi(vakit), sayac = null, saat = saat,
                alt = when {
                    satir == null && ms <= simdi -> Alt.KerahatSuresi(VakitHesabi.kalanMetni(yuk.kerahat.surukDk * DK, dil))
                    satir?.kilindi == true -> Alt.Kilindi
                    ms > simdi -> Alt.Sonra(fark(ms))
                    else -> Alt.Yok
                },
                renk = SaatPaleti.vakitRengi(vakit),
                tus = when {
                    satir?.isaretlenebilir == true -> Tus.KILDIM
                    satir != null && geriAlinabilirMi(yuk, satir) -> Tus.GERI_AL
                    else -> Tus.YOK
                },
                satir = satir, halka = halka, noktaAcisi = aci(ms, bolge), fener = false,
                aciklama = "${d.vakitAdi(vakit)}, $saat",
            )
        }

        val nokta = aci(simdi, bolge)
        val iftar = yuk.canli?.pencereler?.firstOrNull { it.oge == "iftar" && simdi >= it.bas && simdi < it.bitis }
        // Oruç gününde akşama doğru soru iftardır; ikindi kılınmadıysa vakit önce gelir.
        if (iftar != null && g.dugme != AnaEkranKarari.Dugme.ISARETLE) {
            return Ekran(
                gokyuzu = "aksam", ust = iftar.ad, sayac = AnaEkranKarari.sayac(iftar.bitis - simdi, dil),
                saat = "", alt = Alt.Metin(VakitHesabi.saat(iftar.bitis, bolge)), renk = SaatPaleti.vakitRengi("ikindi"),
                tus = Tus.KISAYOLLAR, satir = null, halka = halka, noktaAcisi = nokta, fener = true,
                aciklama = "${iftar.ad}, ${VakitHesabi.kalanSesliMetni(iftar.bitis - simdi, dil)}",
            )
        }
        if (g.dugme == AnaEkranKarari.Dugme.ISARETLE) {
            return Ekran(
                // "son 15 dk" eşiği yazılmaz: hemen altındaki sayaçla ("6 dk") çelişir; aciliyeti renk söyler.
                gokyuzu = simdikiVakit, ust = g.sayilan.ad(dil), sayac = g.sayac, saat = "",
                alt = if (VakitHesabi.kerahatMi(yuk, simdi)) Alt.Kerahat else Alt.Metin(g.altYazi),
                renk = g.renk, tus = Tus.KILDIM, satir = g.satir, halka = halka, noktaAcisi = nokta,
                fener = false, aciklama = g.aciklama,
            )
        }
        val sirada = VakitHesabi.siradakiNamaz(yuk, simdi)
            ?: return Ekran(
                simdikiVakit, g.adSatiri, g.sayac, "", Alt.Metin(g.altYazi), g.renk, Tus.KISAYOLLAR, null, halka, nokta, false, g.aciklama,
            )
        return Ekran(
            gokyuzu = simdikiVakit, ust = d.giriseUzun(sirada.vakit), sayac = AnaEkranKarari.sayac(sirada.ms - simdi, dil),
            saat = "",
            alt = Alt.Metin(VakitHesabi.saat(sirada.ms, bolge)),
            renk = SaatPaleti.vakitRengi(sirada.vakit), tus = Tus.KISAYOLLAR, satir = null, halka = halka,
            noktaAcisi = nokta, fener = false,
            aciklama = d.sayacAciklamasi(sirada.ad(dil), KalanSure.Mod.GIRIS, VakitHesabi.kalanSesliMetni(sirada.ms - simdi, dil)) +
                d.bugunEki(g.kilinanSayisi, GunDurumu.FARZ_SAYISI),
        )
    }

    /** Eski telefon geri almayı bilmez: düğme çizilseydi işaret geri gelirdi. */
    fun geriAlinabilirMi(yuk: Yuk, satir: VakitHesabi.Satir): Boolean = satir.kilindi && yuk.geriAlinir

    /** Gezinme günün iki ucunda durur, başa sarmaz (sabahtan önce yatsı "dün" sanılmasın). */
    fun gez(secim: Int?, simdikiSira: Int, yon: Int): Int = ((secim ?: simdikiSira) + yon).coerceIn(VAKITLER.indices)
}
