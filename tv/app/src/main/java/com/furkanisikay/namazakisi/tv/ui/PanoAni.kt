package com.furkanisikay.namazakisi.tv.ui

import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.ui.res.stringResource
import com.furkanisikay.namazakisi.tv.R
import com.furkanisikay.namazakisi.tv.cekirdek.An
import com.furkanisikay.namazakisi.tv.cekirdek.AnlikSahne
import com.furkanisikay.namazakisi.tv.cekirdek.Bicim
import com.furkanisikay.namazakisi.tv.cekirdek.EvDurumu
import com.furkanisikay.namazakisi.tv.cekirdek.Il
import com.furkanisikay.namazakisi.tv.cekirdek.Nafile
import com.furkanisikay.namazakisi.tv.cekirdek.OzelGunler
import com.furkanisikay.namazakisi.tv.cekirdek.PanoDurumu
import com.furkanisikay.namazakisi.tv.cekirdek.PanoHesabi
import com.furkanisikay.namazakisi.tv.cekirdek.UyeHali
import com.furkanisikay.namazakisi.tv.cekirdek.Vakit
import com.furkanisikay.namazakisi.tv.cekirdek.VakitHesabi
import com.furkanisikay.namazakisi.tv.veri.PanoAyarlari
import com.furkanisikay.namazakisi.tv.veri.turkiyede
import java.time.LocalDate
import java.time.ZoneId

/** Ekranların ortak girdisi: konum, evdeki telefonların durumu, özel gün tablosu ve tercihler. */
class PanoGirdisi(val il: Il, val uyeler: List<UyeHali>, val ozel: OzelGunler, val ayar: PanoAyarlari) {
    /** Diyanet tablosu yalnız Türkiye'de geçerli. */
    val turkiye = il.turkiyede()

    fun imsakiye(bugun: LocalDate) = if (turkiye) ozel.imsakiye(bugun) else null

    fun ramazanMi(gun: LocalDate, simdi: Long) =
        if (turkiye && ozel.biliyor(gun)) ozel.ramazanMi(gun) else EvDurumu.ramazan(uyeler, simdi)

    /** Ramazan ya da evin "Evet" dediği oruç günü. */
    fun orucluMu(gun: LocalDate, simdi: Long) = ramazanMi(gun, simdi) || ayar.orucluMu(gun)

    fun orucSorusu(gun: LocalDate) = if (turkiye && ayar.orucSor && !ayar.orucluMu(gun)) ozel.orucTuru(gun) else null

    fun bayramMi(gun: LocalDate) = turkiye && ozel.bayramMi(gun)
}

/** Bir saniyenin hâli. */
class PanoAni(val simdi: Long, val bolge: ZoneId, val durum: PanoDurumu, val an: An?, val gece: Boolean)

@Composable
fun panoAni(g: PanoGirdisi): PanoAni {
    val simdi by simdiyiIzle()
    val bolge = ZoneId.systemDefault()
    val onbellek = remember(g.il) { VakitOnbellegi(g.il) }
    val durum = PanoHesabi.hesapla(simdi, bolge, onbellek::al)
    val an = AnlikSahne.karar(
        durum, simdi, bolge,
        ramazanMi = { g.ramazanMi(it, simdi) },
        bayramMi = g::bayramMi,
        bayramNamaziMs = { VakitHesabi.bayramNamazi(g.il.lat, g.il.lng, it) },
        cumaCikisMs = EvDurumu.cumaCikisMs(durum, g.uyeler, simdi),
        vakitSahnesi = g.ayar.vakitSahnesi,
        kapatilanlar = g.ayar.kapatilanlar,
        orucluMu = { g.orucluMu(it, simdi) },
        orucSorusu = g::orucSorusu,
    )
    return PanoAni(simdi, bolge, durum, an, g.ayar.geceKisilsin && AnlikSahne.gece(durum, simdi, bolge))
}

/** Kılınan namazın adı: imsakta "Sabah". */
@Composable
fun namazAdi(vakit: Vakit): String =
    if (vakit == Vakit.IMSAK) stringResource(R.string.sabah) else vakit.ad(stringResource(R.string.dil_kodu))

/** "Akşama 1 sa 26 dk" */
@Composable
fun kalanMetni(durum: PanoDurumu): String {
    val dil = stringResource(R.string.dil_kodu)
    val sure = Bicim.kalanDakika(durum.kalanMs, dil)
    return if (dil == "tr") {
        "${Bicim.yonelmeTr(durum.siradaki, durum.cuma)} $sure"
    } else {
        stringResource(R.string.pano_vaktine_kalan, durum.gorunenAd(durum.siradaki, dil), sure)
    }
}

/**
 * Kalanın altındaki tek cümle; aynı anda yalnız en gereklisi: evin sessiz hatırlatması, duası,
 * kerahat, cuma, iftara kalan, günün selamı, şimdi kılınabilen nafile.
 */
@Composable
fun bilgiMetni(p: PanoAni, g: PanoGirdisi): String? {
    val dil = stringResource(R.string.dil_kodu)
    val bant = EvDurumu.bant(p.durum, g.uyeler, p.simdi, dil)
    val kabul = kabulGosterilsin(bant, EvDurumu.hepsiKildi(p.durum, g.uyeler, p.simdi), p.simdi)
    val kerahat = p.durum.kerahat
    val cikis = EvDurumu.cumaCikisMs(p.durum, g.uyeler, p.simdi)
    val gunduzOruc = p.durum.aktif in Vakit.IMSAK..Vakit.OGLE && g.orucluMu(p.durum.tarih, p.simdi)
    return when {
        bant != null -> bant
        kabul -> EvDurumu.kabulDuasi(dil)
        kerahat != null -> "${stringResource(R.string.pano_kerahat_vakti)}, ${stringResource(R.string.pano_bitis, Bicim.saat(kerahat.bitis, p.bolge))}"
        cikis != null -> cikisMetni(cikis, p)
        gunduzOruc -> "${EvDurumu.ramazanSayaci(p.durum.vakitler, 0, p.simdi, dil).baslik} ${Bicim.kalanDakika(p.durum.vakitler.aksam - p.simdi, dil)}"
        else -> EvDurumu.selam(p.durum, g.uyeler, p.simdi, dil) ?: when (Nafile.simdi(p.durum, p.simdi)) {
            Nafile.KUSLUK -> soz("nafile.bildirim.kuslukBaslik")
            Nafile.EVVABIN -> soz("nafile.bildirim.evvabinBaslik")
            Nafile.TEHECCUD -> soz("nafile.bildirim.teheccudBaslik")
            null -> null
        }
    }
}

@Composable
fun cikisMetni(cikisMs: Long, p: PanoAni): String = stringResource(R.string.pano_bugun_cuma) + ", " +
    if (p.simdi >= cikisMs) stringResource(R.string.pano_cikis_geldi) else stringResource(R.string.pano_cikis, Bicim.saat(cikisMs, p.bolge))
