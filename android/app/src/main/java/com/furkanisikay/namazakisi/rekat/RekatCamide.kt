package com.furkanisikay.namazakisi.rekat

import android.app.Notification
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.net.Uri
import com.furkanisikay.namazakisi.arayuzDili
import com.furkanisikay.namazakisi.cekirdek.KildimKuyruguKurallari
import com.furkanisikay.namazakisi.cekirdek.KildimOnayMetni
import com.furkanisikay.namazakisi.kildim.KildimKuyrugu
import com.furkanisikay.namazakisi.ortak.rekat.CamiOturumu
import com.furkanisikay.namazakisi.ortak.rekat.RekatAlarmi
import com.furkanisikay.namazakisi.ortak.rekat.RekatDeposu
import com.furkanisikay.namazakisi.ortak.rekat.RekatOlcer
import com.furkanisikay.namazakisi.ortak.rekat.RekatPlani
import com.furkanisikay.namazakisi.ortak.rekat.RekatServisi
import com.furkanisikay.namazakisi.ortak.rekat.RekatSorusu
import com.furkanisikay.namazakisi.widget.WidgetGuncelleyici
import expo.modules.camigeofence.CamiBildirimleri
import expo.modules.camigeofence.CamiDepo
import expo.modules.camigeofence.CamiRekati

/**
 * Camideyim ile rekât sayacının buluştuğu yer: girince sayaç namazı bekler, çıkınca sonuç söylenir.
 * Kural ve gerekçeler: `docs/ajan/rekat-sayma.md` "Camide".
 */
object RekatCamide : CamiRekati {
    const val GERI_AL = "com.furkanisikay.namazakisi.REKAT_GERI_AL"

    /** Şu anki camide sayım beklemeli mi? Yerin kendi seçimi genel seçimden önce gelir. */
    fun oturum(c: Context): CamiOturumu? {
        val z = CamiDepo.camide(c)?.takeIf { it.bitisMs > System.currentTimeMillis() } ?: return null
        val plan = RekatDeposu.plan(c) ?: return null
        val (tarih, vakit) = vakit(c, z) ?: return null
        val sayar = (CamiDepo.ayarlar(c).yerler[z.yerId]?.rekat ?: plan.camide) &&
            !plan.vakitKapali(vakit) &&
            // Bu vakitte zaten saat bekleyecekse iki cihaz birden titremesin.
            !plan.bekler("saat", tarih, vakit) &&
            RekatOlcer.destekleniyorMu(c) &&
            !RekatTelefon.kilindiMi(c, tarih, vakit) &&
            !RekatDeposu.esSayiyorMu(c) &&
            !RekatDeposu.camideBitti(c, tarih, vakit)
        return if (sayar) CamiOturumu(tarih, vakit, z.bitisMs) else null
    }

    /** Vakit kapısı kapalıyken Camideyim vakti bilmez. */
    private fun vakit(c: Context, z: CamiDepo.Camide): Pair<String, String>? {
        val (t, v) = z.tarih to z.vakit
        return if (t != null && v != null) t to v else RekatTelefon.aktifVakit(c)
    }

    fun baslat(c: Context) {
        if (RekatServisi.etkin?.cami != true && oturum(c) != null) RekatAlarmi.cami(c, RekatTelefon)
    }

    fun bildirim(c: Context): Pair<Int, Notification>? = CamiDepo.camide(c)?.let {
        CamiBildirimleri.ID_CAMIDE to CamiBildirimleri.camidesinizKur(c, it, CamiDepo.ayarlar(c).sessiz)
    }

    override fun girildi(ctx: Context, c: CamiDepo.Camide) = baslat(ctx)

    override fun ek(ctx: Context): CamiRekati.Ek? {
        if (RekatServisi.etkin?.cami != true) return null
        val plan = RekatDeposu.plan(ctx) ?: return null
        return CamiRekati.Ek(plan.metin("camiBekler"), plan.metin("camiKapat"), RekatServisi.durdurNiyeti(ctx, RekatTelefon))
    }

    override fun cikildi(ctx: Context, c: CamiDepo.Camide, gecerli: Boolean, sor: () -> Unit) {
        val s = RekatServisi.etkin
        if (s?.cami == true) s.camidenCikildi { sonuclandir(ctx, c, gecerli, sor) } else sonuclandir(ctx, c, gecerli, sor)
    }

    private fun sonuclandir(c: Context, z: CamiDepo.Camide, gecerli: Boolean, sor: () -> Unit) {
        val s = RekatDeposu.camiSonuc(c)
        RekatDeposu.camiSonucYaz(c, null)
        val plan = RekatDeposu.plan(c)
        if (!gecerli || s == null || plan == null || RekatTelefon.kilindiMi(c, s.tarih, s.vakit)) return sor()
        val cuma = s.vakit == "ogle" && RekatPlani.cumaGunuMu(s.tarih)
        val tamMetin = if (cuma && s.rekat == 2) plan.metin("camiCuma") else plan.metin("camiFarz", s.vakit, s.rekat)
        if (s.tam && !plan.sor) {
            if (!RekatTelefon.isaretle(c, s.tarih, s.vakit, s.baslangic)) return sor()
            CamiBildirimleri.kabulEdildi(c, s.vakit, cuma, KildimOnayMetni.kabulDuasi(c.arayuzDili()), tamMetin, plan.metin("geriAl"), geriAlNiyeti(c, s.tarih, s.vakit))
        } else {
            val fazla = s.rekat > (plan.camideBolumler(s.tarih, s.vakit).firstOrNull { it.farz }?.rekat ?: 0)
            val metin = if (s.tam) tamMetin else plan.metin(if (fazla) "soru" else "camiEksik", s.vakit, s.rekat)
            RekatDeposu.soruYaz(c, RekatSorusu(s.rekat, s.tarih, s.vakit, System.currentTimeMillis(), s.tam))
            CamiBildirimleri.kildinizMi(c, s.vakit, s.tarih, z.cuma, metin)
        }
        RekatTelefon.durumDegisti(c)
    }

    private fun geriAlNiyeti(c: Context, tarih: String, vakit: String): PendingIntent = PendingIntent.getBroadcast(
        c, 0,
        Intent(c, RekatTelefonAlicisi::class.java).setAction(GERI_AL).setData(Uri.parse("namazakisi-rekat://$tarih/$vakit"))
            .putExtra(RekatServisi.EK_TARIH, tarih).putExtra(RekatServisi.EK_VAKIT, vakit),
        PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
    )

    fun geriAl(c: Context, i: Intent) {
        CamiBildirimleri.kapat(c, CamiBildirimleri.ID_SORU)
        val ok = KildimKuyrugu.geriEkle(
            c, i.getStringExtra(RekatServisi.EK_TARIH), i.getStringExtra(RekatServisi.EK_VAKIT),
            KildimKuyruguKurallari.KAYNAK_REKAT_TELEFON, System.currentTimeMillis(),
        )
        if (!ok) return
        RekatTelefon.sonucuKaldir(c)
        WidgetGuncelleyici.tumunuGuncelle(c)
        KildimKuyrugu.jsUyandir(c)
    }
}
