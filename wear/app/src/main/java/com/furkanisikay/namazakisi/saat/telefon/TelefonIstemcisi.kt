package com.furkanisikay.namazakisi.saat.telefon

import android.content.Context
import android.util.Log
import com.furkanisikay.namazakisi.saat.cekirdek.TelefonKomutu
import com.google.android.gms.wearable.Node
import com.google.android.gms.wearable.PutDataMapRequest
import com.google.android.gms.wearable.Wearable
import kotlinx.coroutines.tasks.await
import kotlinx.coroutines.withTimeoutOrNull

/**
 * Saat → telefon RPC (saat W3): `MessageClient.sendRequest`, cevap aynı turda gelir.
 * Kuyruk YOKTUR (bilerek): Namaz modu ve "cami değil" ANINDA anlamlıdır; telefon yoksa
 * kişiye "Telefonunuza ulaşılamadı" denir, sonra kendiliğinden uygulanmaz.
 *
 * Hedef düğüm: önce YAKINDAKİ (Bluetooth) bağlı düğüm, yoksa ilk bağlı düğüm (bulut).
 */
object TelefonIstemcisi {
    private const val ZAMAN_ASIMI_MS = 8_000L

    /** Televizyon isteğinde telefon önce uygulamayı uyandırır, sonra televizyonu arar. */
    const val TV_ZAMAN_ASIMI_MS = 20_000L

    suspend fun gonder(context: Context, yol: String, govde: String, sureMs: Long = ZAMAN_ASIMI_MS): TelefonKomutu.Sonuc {
        val app = context.applicationContext
        return try {
            withTimeoutOrNull(sureMs) {
                val dugumler = Wearable.getNodeClient(app).connectedNodes.await()
                val hedef = dugumler.firstOrNull { it.isNearby } ?: dugumler.firstOrNull()
                    ?: return@withTimeoutOrNull TelefonKomutu.Sonuc(TelefonKomutu.ULASILAMADI)
                val cevap = Wearable.getMessageClient(app).sendRequest(hedef.id, yol, govde.toByteArray(Charsets.UTF_8)).await()
                TelefonKomutu.sonucCoz(cevap?.toString(Charsets.UTF_8))
            } ?: TelefonKomutu.Sonuc(TelefonKomutu.ULASILAMADI)
        } catch (e: Exception) {
            Log.w("TelefonIstemcisi", "Telefona istek gonderilemedi: $yol", e)
            TelefonKomutu.Sonuc(TelefonKomutu.ULASILAMADI)
        }
    }

    /** Uyandırma cevabını kalıcı bırakır: telefon bağlanınca okur, uygular ve öğeyi siler. */
    suspend fun cevapBirak(context: Context, id: String, govde: String) {
        try {
            val istek = PutDataMapRequest.create(TelefonKomutu.UYANDIRMA_CEVAP_ONEKI + id).apply { dataMap.putString("govde", govde) }
            Wearable.getDataClient(context.applicationContext).putDataItem(istek.asPutDataRequest().setUrgent()).await()
        } catch (e: Exception) {
            Log.w("TelefonIstemcisi", "Uyandirma cevabi birakilamadi", e)
        }
    }

    /** Yakında (Bluetooth ile) bağlı bir telefon var mı? Anons yeri kararı için (fikir 9). */
    suspend fun yakindaTelefonVarMi(context: Context): Boolean = bagliDugum(context) { it.isNearby }

    /**
     * Herhangi bir yoldan bağlı telefon var mı? Yoksa (kapalı, uzakta) şarjdaki saat susmaz.
     * Okunamazsa "yok": fazladan titreşim, hiç uyarı gelmemesinden iyidir.
     */
    suspend fun telefonBagliMi(context: Context): Boolean = bagliDugum(context) { true }

    private suspend fun bagliDugum(context: Context, uyar: (Node) -> Boolean): Boolean = try {
        withTimeoutOrNull(3_000L) {
            Wearable.getNodeClient(context.applicationContext).connectedNodes.await().any(uyar)
        } ?: false
    } catch (_: Exception) {
        false
    }
}
