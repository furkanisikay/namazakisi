package expo.modules.camigeofence.cekirdek

/** Alarm anında telefonun hâli. Algılayıcı cevap vermediyse alan `null`'dır. */
data class TelefonAni(
    val ekranAcik: Boolean,
    val kilitli: Boolean,
    val gorusmede: Boolean,
    /** Uygulamanın kendi ekranı önde (hutbe metni ya da namaz rehberi açık olabilir). */
    val uygulamaOnde: Boolean,
    val cepte: Boolean?,
    /** Eldeki telefon hep biraz oynar; yere ya da rahleye konan oynamaz. */
    val kipirdiyor: Boolean?,
)

/** Kesintisiz kullanımın izi: ne zaman başladı, en son ne zaman görüldü. */
data class KullanimIzi(val basMs: Long, val sonMs: Long) {
    companion object { val YOK = KullanimIzi(0, 0) }
}

/**
 * Hutbede telefonu elinde tutana "bırak" denir mi? TEK KURAL: telefonuyla oynamayana ASLA
 * gitmez; emin olunamayan her hâl "oynamıyor" sayılır. Saf (`android.*` import etmez).
 */
object HutbeTelefonKarari {
    const val ARALIK_MS = 60_000L
    /** İki yoklama arası bundan uzunsa arada ekran kapanmış olabilir → sayım baştan. */
    private const val KOPUS_MS = 90_000L
    private const val GEREKEN_MS = 180_000L

    fun oynuyorMu(a: TelefonAni): Boolean =
        a.ekranAcik && !a.kilitli && !a.gorusmede && !a.uygulamaOnde && a.cepte != true && a.kipirdiyor != false

    /** Ekranı kendiliğinden geç kapanan telefonda bırakılmış telefon da bir süre açık görünür. */
    fun gerekenMs(ekranSuresiMs: Long): Long = maxOf(GEREKEN_MS, ekranSuresiMs.coerceAtLeast(0) + ARALIK_MS)

    fun izle(onceki: KullanimIzi, simdiMs: Long, oynuyor: Boolean): KullanimIzi = when {
        !oynuyor -> KullanimIzi.YOK
        onceki.basMs > 0 && simdiMs - onceki.sonMs in 0..KOPUS_MS -> onceki.copy(sonMs = simdiMs)
        else -> KullanimIzi(simdiMs, simdiMs)
    }

    fun soylensinMi(iz: KullanimIzi, gerekenMs: Long): Boolean = iz.basMs > 0 && iz.sonMs - iz.basMs >= gerekenMs

    /** Sıradaki yoklama; hutbe penceresi ya da camide kalış bittiyse `null`. */
    fun siradakiMs(simdiMs: Long, bas: Long, son: Long): Long? = maxOf(simdiMs + ARALIK_MS, bas).takeIf { it <= son }
}
