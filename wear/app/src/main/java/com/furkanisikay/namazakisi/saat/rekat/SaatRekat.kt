package com.furkanisikay.namazakisi.saat.rekat

import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import androidx.core.app.NotificationCompat
import androidx.wear.ongoing.OngoingActivity
import androidx.wear.ongoing.Status
import com.furkanisikay.namazakisi.ortak.rekat.RekatAlici
import com.furkanisikay.namazakisi.ortak.rekat.RekatAlarmi
import com.furkanisikay.namazakisi.ortak.rekat.RekatDeposu
import com.furkanisikay.namazakisi.ortak.rekat.RekatDurumu
import com.furkanisikay.namazakisi.ortak.rekat.RekatServisi
import com.furkanisikay.namazakisi.ortak.rekat.RekatSorusu
import com.furkanisikay.namazakisi.ortak.rekat.RekatUygulamasi
import com.furkanisikay.namazakisi.ortak.rekat.SayacYeri
import com.furkanisikay.namazakisi.saat.R
import com.furkanisikay.namazakisi.saat.cekirdek.AlarmZinciri
import com.furkanisikay.namazakisi.saat.cekirdek.KalanSure
import com.furkanisikay.namazakisi.saat.cekirdek.VakitHesabi
import com.furkanisikay.namazakisi.saat.cekirdek.Yuk
import com.furkanisikay.namazakisi.saat.ui.AnaAktivite
import com.furkanisikay.namazakisi.saat.ui.yerelRakamla
import com.furkanisikay.namazakisi.saat.veri.Senkron
import com.furkanisikay.namazakisi.saat.veri.YukDeposu
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.launch

/** Rekât saymanın saat ucu. Seçimler ve metinler telefondan yükün `rekat` alanıyla gelir. */
object SaatRekat : RekatUygulamasi {
    override val cihaz = "saat"
    override val yer = SayacYeri.BILEK
    override val servis = SaatRekatServisi::class.java
    override val alici = SaatRekatAlicisi::class.java
    override val simge = R.drawable.ic_rekat

    /** Ana ekrandaki düğme bunu izler. */
    val durum = MutableStateFlow<RekatDurumu?>(null)

    /** Eksik ya da fazla sayılan namazın sorusu; bildirimle birlikte ana ekranda da durur. */
    val soru = MutableStateFlow<RekatSorusu?>(null)

    /** Yeni yük geldi ya da bir vakit kılındı: plan yazılır, sıradaki izleme yeniden kurulur. */
    fun tazele(c: Context, yuk: Yuk?) {
        RekatDeposu.planYaz(c, yuk?.rekat)
        RekatServisi.etkin?.planDegisti()
        RekatAlarmi.kur(c, this)
    }

    override fun aktifVakit(c: Context): Pair<String, String>? {
        val yuk = YukDeposu(c).yuk() ?: return null
        val an = VakitHesabi.sayilanAn(yuk, System.currentTimeMillis()) ?: return null
        return if (an.mod == KalanSure.Mod.CIKIS) an.tarih to an.vakit else null
    }

    override fun kilindiMi(c: Context, tarih: String, vakit: String): Boolean {
        val depo = YukDeposu(c)
        return AlarmZinciri.kilinmisMi(depo.yuk() ?: return false, depo.bekleyenler(), tarih, vakit)
    }

    override fun kildim(c: Context, tarih: String, vakit: String, baslangicMs: Long) {
        val app = c.applicationContext
        CoroutineScope(SupervisorJob() + Dispatchers.IO).launch {
            Senkron.kildimGonder(app, tarih, vakit, KAYNAK, baslangicMs)
        }
    }

    override fun acilis(c: Context): Intent =
        Intent(c, AnaAktivite::class.java).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP)

    /** Kadrandaki küçük simge: sayım sürerken dokununca uygulama açılır. */
    override fun susle(c: Context, b: NotificationCompat.Builder, metin: String, no: Int) {
        val ac = PendingIntent.getActivity(c, no, acilis(c), PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
        OngoingActivity.Builder(c, no, b)
            .setStaticIcon(simge)
            .setTouchIntent(ac)
            .setStatus(Status.Builder().addTemplate("#r#").addPart("r", Status.TextPart(c.yerelRakamla(metin))).build())
            .build()
            .apply(c)
    }

    override fun durumDegisti(c: Context) {
        durum.value = RekatServisi.durum
        soru.value = RekatDeposu.soru(c)
    }

    /** Telefon `KildimKuyruguKurallari.KAYNAK_REKAT_SAAT` ile AYNI. */
    private const val KAYNAK = "rekat-saat"
}

class SaatRekatServisi : RekatServisi(SaatRekat)

class SaatRekatAlicisi : RekatAlici(SaatRekat)
