package expo.modules.camigeofence

import android.app.PendingIntent
import android.content.Context

/**
 * Camideyken rekât saymanın ucu. Sayaç uygulamadadır, modül onu göremez: uygulama [kanca]'yı
 * süreç açılırken (`Application.onCreate`) kurar, böylece süreç ölüyken gelen giriş de bulur.
 */
interface CamiRekati {
    fun girildi(ctx: Context, c: CamiDepo.Camide)

    /** Sayım gerçekten bekliyorsa "Camidesiniz" bildirimine eklenecekler. */
    fun ek(ctx: Context): Ek?

    /**
     * @param gecerli yanlış algılamaysa false: sayılan atılır, soru çıkmaz.
     * @param sor sayım bir sonuç vermediyse çağrılacak olağan "kıldınız mı?".
     */
    fun cikildi(ctx: Context, c: CamiDepo.Camide, gecerli: Boolean, sor: () -> Unit)

    class Ek(val cumle: String, val kapatEtiketi: String, val kapat: PendingIntent)

    companion object {
        @Volatile var kanca: CamiRekati? = null
    }
}
