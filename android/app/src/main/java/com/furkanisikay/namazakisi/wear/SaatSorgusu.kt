package com.furkanisikay.namazakisi.wear

import android.content.Context
import android.util.Log
import com.furkanisikay.namazakisi.cekirdek.SaatKomutKurallari
import com.google.android.gms.tasks.Tasks
import com.google.android.gms.wearable.Wearable
import java.util.concurrent.TimeUnit

/**
 * "Saat şu an nerede ve ne hâlde?" Hatırlatma ANINDA sorulur, sonuç saklanmaz: şarja takma ve
 * uzaklaşma haberi iki tarafta da güvenilir gelmez, saklanan bilgi bayat kalırdı.
 *
 * BLOKE EDER (en çok ~5 sn) → yalnız arka plan iş parçacığından çağrılır. Asla fırlatmaz.
 */
object SaatSorgusu {
    private const val DUGUM_BEKLEME_SN = 2L
    private const val CEVAP_BEKLEME_SN = 3L

    /** `null` = bağlı saat yok (kapalı, uzakta ya da hiç eşlenmemiş). */
    fun sor(context: Context): SaatKomutKurallari.SaatHali? {
        val dugum = try {
            val dugumler = Tasks.await(Wearable.getNodeClient(context).connectedNodes, DUGUM_BEKLEME_SN, TimeUnit.SECONDS)
            dugumler.firstOrNull { it.isNearby } ?: dugumler.firstOrNull()
        } catch (e: Exception) {
            Log.w("SaatSorgusu", "Bagli saat okunamadi", e)
            null
        } ?: return null
        val cevap = try {
            val istek = Wearable.getMessageClient(context).sendRequest(dugum.id, SaatKomutKurallari.SAAT_HALI_YOLU, ByteArray(0))
            Tasks.await(istek, CEVAP_BEKLEME_SN, TimeUnit.SECONDS)?.toString(Charsets.UTF_8)
        } catch (e: Exception) {
            Log.w("SaatSorgusu", "Saat cevap vermedi", e)
            null
        }
        return SaatKomutKurallari.saatHaliCoz(cevap, dugum.isNearby)
    }
}
