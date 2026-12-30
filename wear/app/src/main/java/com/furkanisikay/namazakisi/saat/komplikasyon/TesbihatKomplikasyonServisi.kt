package com.furkanisikay.namazakisi.saat.komplikasyon

import android.app.PendingIntent
import android.content.Intent
import androidx.wear.watchface.complications.data.ComplicationData
import androidx.wear.watchface.complications.data.ComplicationType
import androidx.wear.watchface.complications.data.MonochromaticImageComplicationData
import androidx.wear.watchface.complications.data.ShortTextComplicationData
import androidx.wear.watchface.complications.data.SmallImageComplicationData
import com.furkanisikay.namazakisi.saat.R
import com.furkanisikay.namazakisi.saat.komplikasyon.KomplikasyonOrtak.duz
import com.furkanisikay.namazakisi.saat.ui.TesbihatAktivite

/** Tesbihat kısayolu: kadrandan tek dokunuşla sayaç. İçeriği hiç değişmez (`Senkron` listesinde değil). */
class TesbihatKomplikasyonServisi : GuvenliKomplikasyonServisi() {

    override fun araliklar(tur: ComplicationType): List<Triple<Long, Long, ComplicationData?>> = emptyList()

    override fun onizleme(type: ComplicationType): ComplicationData? = varsayilan(type)

    override fun varsayilan(tur: ComplicationType): ComplicationData? {
        val aciklama = duz(getString(R.string.tesbihat_ac))
        // İstek kodu 2: uygulamayı (0) ve kıbleyi (1) açan niyetlerden ayrı kalsın.
        val ac = PendingIntent.getActivity(
            this, 2, Intent(this, TesbihatAktivite::class.java), PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT,
        )
        return when (tur) {
            ComplicationType.SHORT_TEXT ->
                ShortTextComplicationData.Builder(duz(getString(R.string.tesbihat_adi)), aciklama)
                    .setMonochromaticImage(KomplikasyonOrtak.monokrom(this, R.drawable.ic_tesbihat)).setTapAction(ac).build()
            ComplicationType.MONOCHROMATIC_IMAGE ->
                MonochromaticImageComplicationData.Builder(KomplikasyonOrtak.monokrom(this, R.drawable.ic_tesbihat), aciklama)
                    .setTapAction(ac).build()
            ComplicationType.SMALL_IMAGE ->
                SmallImageComplicationData.Builder(KomplikasyonOrtak.kucukIkon(this, R.drawable.ic_tesbihat), aciklama)
                    .setTapAction(ac).build()
            else -> null
        }
    }
}
