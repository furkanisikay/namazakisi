package expo.modules.camigeofence

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.os.Build
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat
import expo.modules.camigeofence.cekirdek.CamiSabitleri
import expo.modules.camigeofence.cekirdek.IzlenenYer
import expo.modules.camigeofence.cekirdek.SessizSozleri
import expo.modules.countdownnotification.ArayuzDili
import expo.modules.countdownnotification.BildirimKarti
import expo.modules.countdownnotification.cekirdek.KartVerisi

/**
 * Camideyim bildirimleri (native — uygulama süreci ölüyken de gösterilir).
 *
 * İki kanal: "Camidesiniz" SESSİZ (IMPORTANCE_LOW; namazdaki kişiyi rahatsız
 * etmez), "kıldınız mı?" sorusu varsayılan önemde (camiden çıkınca gelir).
 * Kanallar yalnız YOKSA oluşturulur (AGENTS.md: mevcut kanala ses yazmaya kalkma);
 * var olan kanalın yalnız ADI etkin dile çekilir.
 *
 * Metin kayıtları: bunlar uygulamanın kullanıcıyla konuşmasıdır (durum + soru),
 * ibadete çağrı değil → kibar "siz" dili (kartta görünen [SessizSozleri] hariç: "sen"). Metinler `res/values/strings.xml` (Türkçe) ve `values-en`'de,
 * uygulamanın ARAYÜZ dilinde çözülür (`dildeBaglam`). "Camidesiniz" başlık öneki
 * her dilde aynıdır (Samsung Rutinler anahtar kelimesi; JS `CAMIDESINIZ_ANAHTAR_KELIMESI`).
 */
object CamiBildirimleri {
    const val KANAL_DURUM = "cami_durum"
    const val KANAL_SORU = "cami_soru"
    const val ID_CAMIDE = 7401
    const val ID_SORU = 7402
    const val ID_NAMAZDA = 7404
    /** Hassas yerin "Şu an içindeyim" hatırlatması ve sonucu. */
    const val ID_HASSAS = 7406
    private const val KANAL_HUTBE = "hutbe_telefon"
    private const val ID_HUTBE = 7405

    /** `NamazModu` kaynağının tur kimliği (`namazModuPlani.ts > turdanNamaz` ile aynı). */
    private val TUR = Regex("^(cuma|vakit|saat):(\\d{4}-\\d{2}-\\d{2})(?:_([a-z]+))?$")
    /** Faz 2: güven puanı sınırdayken "Camide misiniz?" (sessiz). */
    const val ID_CAMI_SORU = 7403

    /** Vakit kodu → "kıldınız mı?" sorusundaki namaz adı (kaynak; dil `dildeBaglam`'dan). */
    private val NAMAZ_ADLARI = mapOf(
        "imsak" to R.string.camigeofence_namaz_imsak,
        "ogle" to R.string.camigeofence_namaz_ogle,
        "ikindi" to R.string.camigeofence_namaz_ikindi,
        "aksam" to R.string.camigeofence_namaz_aksam,
        "yatsi" to R.string.camigeofence_namaz_yatsi,
    )

    /**
     * Kanallar YOKSA kurulur (ses/önem bir kez yazılır); VARSA yalnız kullanıcıya
     * görünen adı/açıklaması etkin dile çekilir ([kanaliGarantileVeAdlandir]).
     */
    private fun kanallariGarantile(ctx: Context) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return
        val nm = ctx.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
        val m = ctx.dildeBaglam()
        val durumAd = m.getString(R.string.camigeofence_kanal_durum_ad)
        val durumAciklama = m.getString(R.string.camigeofence_kanal_durum_aciklama)
        nm.kanaliGarantileVeAdlandir(KANAL_DURUM, durumAd, durumAciklama) {
            NotificationChannel(KANAL_DURUM, durumAd, NotificationManager.IMPORTANCE_LOW).apply {
                description = durumAciklama
                setShowBadge(false)
            }
        }
        val soruAd = m.getString(R.string.camigeofence_kanal_soru_ad)
        val soruAciklama = m.getString(R.string.camigeofence_kanal_soru_aciklama)
        nm.kanaliGarantileVeAdlandir(KANAL_SORU, soruAd, soruAciklama) {
            NotificationChannel(KANAL_SORU, soruAd, NotificationManager.IMPORTANCE_DEFAULT).apply {
                description = soruAciklama
            }
        }
    }

    private fun acilis(ctx: Context): PendingIntent {
        val i = ctx.packageManager.getLaunchIntentForPackage(ctx.packageName) ?: Intent()
        i.addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP)
        return PendingIntent.getActivity(ctx, 7400, i, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
    }

    private fun eylem(ctx: Context, eylem: String, kod: Int, ek: Map<String, String?> = emptyMap()): PendingIntent {
        val i = Intent(ctx, CamiEylemAlicisi::class.java).setAction(eylem).setPackage(ctx.packageName)
        ek.forEach { (k, v) -> if (v != null) i.putExtra(k, v) }
        return PendingIntent.getBroadcast(ctx, kod, i, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
    }

    private fun gonder(ctx: Context, id: Int, b: NotificationCompat.Builder, kart: KartVerisi) =
        gonder(ctx, id, BildirimKarti.giydir(ctx, b.build(), kart))

    private fun gonder(ctx: Context, id: Int, n: Notification) {
        try {
            NotificationManagerCompat.from(ctx).notify(id, n)
        } catch (_: SecurityException) {
            // POST_NOTIFICATIONS yoksa sessizce geç; olay günlükte görünür.
        }
    }

    fun camidesiniz(ctx: Context, c: CamiDepo.Camide, sessiz: Boolean) {
        kapat(ctx, ID_NAMAZDA)
        gonder(ctx, ID_CAMIDE, camidesinizKur(ctx, c, sessiz))
    }

    /** Rekât sayımı beklerken bu bildirim aynı zamanda sayacın ön plan bildirimidir: camide tek bildirim durur. */
    fun camidesinizKur(ctx: Context, c: CamiDepo.Camide, sessiz: Boolean): Notification {
        kanallariGarantile(ctx)
        val m = ctx.dildeBaglam()
        val rekat = CamiRekati.kanca?.ek(ctx)
        val durum = if (c.modAcildi) m.getString(R.string.camigeofence_govde_mod) else if (sessiz) m.getString(R.string.camigeofence_govde_sessiz) else ""
        val govde = if (rekat != null) "$durum ${rekat.cumle}".trim() else m.getString(
            when {
                c.modAcildi && sessiz -> R.string.camigeofence_govde_mod_sessiz
                c.modAcildi -> R.string.camigeofence_govde_mod
                sessiz -> R.string.camigeofence_govde_sessiz
                else -> R.string.camigeofence_govde_normal
            }
        )
        val b = NotificationCompat.Builder(ctx, KANAL_DURUM)
            .setSmallIcon(R.drawable.ic_namaz_modu)
            .setContentTitle(CamiSabitleri.camidesinizBasligi(c.ad))
            .setContentText(govde)
            .setPriority(NotificationCompat.PRIORITY_LOW)
            .setOnlyAlertOnce(true)
            .setSilent(true)
            .setContentIntent(acilis(ctx))
            .setCategory(NotificationCompat.CATEGORY_STATUS)
        if (c.modAcildi) b.addAction(0, m.getString(R.string.camigeofence_eylem_modu_kapat), eylem(ctx, CamiEylemAlicisi.MODU_KAPAT, 7410))
        val degil = if (HassasIzleyici.hassasMi(CamiDepo.ayarlar(ctx), c.yerId)) R.string.camigeofence_eylem_icinde_degilim else R.string.camigeofence_eylem_cami_degil
        b.addAction(0, m.getString(degil), eylem(ctx, CamiEylemAlicisi.CAMI_DEGIL, 7411, mapOf(CamiEylemAlicisi.EK_YER to c.yerId, CamiEylemAlicisi.EK_AD to c.ad)))
        if (rekat != null) b.addAction(0, rekat.kapatEtiketi, rekat.kapat)
        // Mod açıksa kart sözü söyler, durumu künye taşır; "Camidesiniz" başlığı (Rutinler anahtarı) standart alanda kalır.
        val soz = if (c.modAcildi && turkceMi(ctx)) SessizSozleri.sec(SessizSozleri.CAMIDE, "${c.yerId}${c.girisMs}") else null
        val kart = KartVerisi(
            ust = c.ad.ifBlank { m.getString(R.string.camigeofence_varsayilan_ad) },
            // Kapalı kart yalnız bu satırı gösterir: sayacın beklediği orada okunsun.
            buyuk = soz?.first ?: (rekat?.cumle ?: m.getString(
                when {
                    c.modAcildi -> R.string.camigeofence_govde_mod
                    sessiz -> R.string.camigeofence_govde_sessiz
                    else -> R.string.camigeofence_govde_normal
                }
            )).trimEnd('.', '。', '।', '۔', '።', '།', '។'),
            cumle = soz?.second ?: if (rekat != null) durum else if (c.modAcildi && sessiz) m.getString(R.string.camigeofence_govde_sessiz) else "",
            kunye = if (soz != null) govde else "",
            gok = "yesil",
            sekil = if (c.modAcildi) "camide" else "cami",
        )
        return BildirimKarti.giydir(ctx, b.build(), kart)
    }

    /**
     * Güven puanı sınırda (Faz 2): mod AÇILMADI, kullanıcıya sorulur. Sessiz kanal —
     * namazdaki kişiyi rahatsız etmez; soru süresi dolunca kendiliğinden kalkar.
     */
    fun camideMisiniz(ctx: Context, soru: CamiDepo.Soru, namazModu: Boolean) {
        kanallariGarantile(ctx)
        val m = ctx.dildeBaglam()
        val ad = soru.yer.ad.ifBlank { m.getString(R.string.camigeofence_varsayilan_ad) }
        val hassas = HassasIzleyici.hassasMi(CamiDepo.ayarlar(ctx), soru.yer.id)
        val b = NotificationCompat.Builder(ctx, KANAL_DURUM)
            .setSmallIcon(R.drawable.ic_namaz_modu)
            .setContentTitle(m.getString(R.string.camigeofence_soru_baslik))
            .setContentText(m.getString(R.string.camigeofence_soru_govde, ad))
            .setPriority(NotificationCompat.PRIORITY_LOW)
            .setOnlyAlertOnce(true)
            .setSilent(true)
            .setAutoCancel(true)
            .setContentIntent(acilis(ctx))
            .setCategory(NotificationCompat.CATEGORY_STATUS)
            .addAction(
                0,
                m.getString(if (namazModu) R.string.camigeofence_eylem_namaz_modunu_ac else R.string.camigeofence_eylem_evet_camideyim),
                eylem(ctx, CamiEylemAlicisi.SORU_EVET, 7413),
            )
            .addAction(0, m.getString(R.string.camigeofence_eylem_hayir), eylem(ctx, CamiEylemAlicisi.SORU_HAYIR, 7414))
        // Kişinin kendi eklediği hassas yer "cami değil" diye işaretlenemez; "Hayır" yeter.
        if (!hassas) {
            b.addAction(
                0,
                m.getString(R.string.camigeofence_eylem_cami_degil),
                eylem(ctx, CamiEylemAlicisi.CAMI_DEGIL, 7415, mapOf(CamiEylemAlicisi.EK_YER to soru.yer.id, CamiEylemAlicisi.EK_AD to soru.yer.ad)),
            )
        }
        val kalan = soru.bitisMs - System.currentTimeMillis()
        if (kalan > 0) b.setTimeoutAfter(kalan)
        val kart = KartVerisi(
            ust = ad,
            buyuk = m.getString(R.string.camigeofence_soru_baslik),
            cumle = m.getString(R.string.camigeofence_soru_govde, ad),
            gok = "yesil",
            sekil = "cami",
        )
        gonder(ctx, ID_CAMI_SORU, b, kart)
    }

    /** Hassas yer henüz tanıtılmadı: içindeyken tek dokunuş odayı öğretir. */
    fun hassasTanit(ctx: Context, yer: IzlenenYer, sureMs: Long) {
        val m = ctx.dildeBaglam()
        val baslik = yer.ad.ifBlank { m.getString(R.string.camigeofence_varsayilan_ad) }
        hassasGonder(ctx, baslik, m.getString(R.string.camigeofence_tanit_govde)) {
            it.setTimeoutAfter(sureMs)
            it.addAction(0, m.getString(R.string.camigeofence_eylem_icindeyim), eylem(ctx, CamiEylemAlicisi.HASSAS_TANIT, 7417, mapOf(CamiEylemAlicisi.EK_YER to yer.id, CamiEylemAlicisi.EK_AD to yer.ad)))
        }
    }

    /** Bildirimden tanıtmanın sonucu. Tanındıysa "Camidesiniz" bildirimi zaten ayrıca çıkar. */
    fun hassasSonuc(ctx: Context, ad: String, sonuc: String) {
        val m = ctx.dildeBaglam()
        val yer = ad.ifBlank { m.getString(R.string.camigeofence_varsayilan_ad) }
        if (sonuc == "tamam") hassasGonder(ctx, m.getString(R.string.camigeofence_tanindi_baslik, yer), m.getString(R.string.camigeofence_tanindi_govde)) {}
        else hassasGonder(ctx, m.getString(R.string.camigeofence_taninmadi_baslik, yer), m.getString(R.string.camigeofence_taninmadi_govde)) {}
    }

    private fun hassasGonder(ctx: Context, baslik: String, govde: String, ekle: (NotificationCompat.Builder) -> Unit) {
        kanallariGarantile(ctx)
        val b = NotificationCompat.Builder(ctx, KANAL_SORU)
            .setSmallIcon(R.drawable.ic_namaz_modu)
            .setContentTitle(baslik)
            .setContentText(govde)
            .setAutoCancel(true)
            .setOnlyAlertOnce(true)
            .setContentIntent(acilis(ctx))
        ekle(b)
        gonder(ctx, ID_HASSAS, b, KartVerisi(ust = ctx.dildeBaglam().getString(R.string.camigeofence_kanal_durum_ad), buyuk = baslik, cumle = govde, gok = "yesil", sekil = "cami"))
    }

    /** @param sayilan rekât sayıldıysa sonucu ("3 rekât sayıldı, eksik olabilir"). */
    fun kildinizMi(ctx: Context, vakit: String, tarih: String, cuma: Boolean, sayilan: String? = null) {
        kanallariGarantile(ctx)
        val namazKaynagi = if (cuma) R.string.camigeofence_namaz_cuma else NAMAZ_ADLARI[vakit] ?: return
        val m = ctx.dildeBaglam()
        val govde = sayilan ?: m.getString(R.string.camigeofence_kildiniz_mi_govde)
        val b = NotificationCompat.Builder(ctx, KANAL_SORU)
            .setSmallIcon(R.drawable.ic_namaz_modu)
            .setContentTitle(m.getString(R.string.camigeofence_kildiniz_mi, m.getString(namazKaynagi)))
            .setContentText(govde)
            .setAutoCancel(true)
            .setContentIntent(acilis(ctx))
            .addAction(0, m.getString(R.string.camigeofence_eylem_kildim), eylem(ctx, CamiEylemAlicisi.KILDIM, 7412, mapOf(CamiEylemAlicisi.EK_VAKIT to vakit, CamiEylemAlicisi.EK_TARIH to tarih)))
        val kart = KartVerisi(
            ust = m.getString(R.string.camigeofence_kanal_soru_ad),
            buyuk = m.getString(R.string.camigeofence_kildiniz_mi, m.getString(namazKaynagi)),
            cumle = govde,
            gok = if (cuma) "yesil" else KartVerisi.vakitGogu(vakit),
            sekil = "cami",
        )
        gonder(ctx, ID_SORU, b, kart)
    }

    /** Camide farz tam sayıldı, vakit çıkışta işaretlendi: duası, sayısı ve geri alma. */
    fun kabulEdildi(ctx: Context, vakit: String, cuma: Boolean, dua: String, sayilan: String, geriAlEtiketi: String, geriAl: PendingIntent) {
        kanallariGarantile(ctx)
        val b = NotificationCompat.Builder(ctx, KANAL_SORU)
            .setSmallIcon(R.drawable.ic_namaz_modu)
            .setContentTitle(dua)
            .setContentText(sayilan)
            .setAutoCancel(true)
            .setContentIntent(acilis(ctx))
            .addAction(0, geriAlEtiketi, geriAl)
        val kart = KartVerisi(
            ust = ctx.dildeBaglam().getString(R.string.camigeofence_kanal_soru_ad),
            buyuk = dua,
            cumle = sayilan,
            gok = if (cuma) "yesil" else KartVerisi.vakitGogu(vakit),
            sekil = "cami",
        )
        gonder(ctx, ID_SORU, b, kart)
    }

    /**
     * Namaz modu camide OLMADAN açıldı (vakit, cuma ya da saatten): telefonun neden sustuğunu
     * ve ne zaman açılacağını söyler. Camideyken [camidesiniz] bunu zaten anlatır.
     */
    fun namazdasiniz(ctx: Context, tur: String, bitisMs: Long) {
        if (CamiDepo.camide(ctx) != null) return
        kanallariGarantile(ctx)
        val m = ctx.dildeBaglam()
        val (tarih, vakit) = TUR.find(tur)?.let { it.groupValues[2] to it.groupValues[3].ifEmpty { "ogle" } } ?: (null to null)
        val baslik = m.getString(R.string.camigeofence_govde_mod).trimEnd('.', '。', '।', '۔', '።', '།', '។')
        val saatYaz = { ms: Long -> android.text.format.DateFormat.getTimeFormat(m).format(java.util.Date(ms)) }
        val saat = saatYaz(bitisMs)
        val aralik = "${saatYaz(System.currentTimeMillis())} – $saat"
        val sesNotu = "$saat olunca ses açılır."
        val soz = if (turkceMi(ctx)) SessizSozleri.sec(SessizSozleri.NAMAZDA, tur) else null
        val b = NotificationCompat.Builder(ctx, KANAL_DURUM)
            .setSmallIcon(R.drawable.ic_namaz_modu)
            .setContentTitle(baslik)
            .setContentText(if (soz != null) "${soz.first}. $sesNotu" else aralik)
            .setPriority(NotificationCompat.PRIORITY_LOW)
            .setOnlyAlertOnce(true)
            .setSilent(true)
            .setContentIntent(acilis(ctx))
            .setCategory(NotificationCompat.CATEGORY_STATUS)
            .setTimeoutAfter((bitisMs - System.currentTimeMillis()).coerceAtLeast(1_000))
        if (tarih != null && vakit != null && NAMAZ_ADLARI.containsKey(vakit)) {
            b.addAction(0, m.getString(R.string.camigeofence_eylem_kildim), eylem(ctx, CamiEylemAlicisi.KILDIM, 7416, mapOf(CamiEylemAlicisi.EK_VAKIT to vakit, CamiEylemAlicisi.EK_TARIH to tarih)))
        }
        b.addAction(0, m.getString(R.string.camigeofence_eylem_modu_kapat), eylem(ctx, CamiEylemAlicisi.MODU_KAPAT, 7410))
        val kart = KartVerisi(
            ust = if (soz != null) "Namazdasın" else m.getString(R.string.camigeofence_mod_kural_adi),
            buyuk = soz?.first ?: baslik,
            cumle = soz?.second.orEmpty(),
            kunye = if (soz != null) sesNotu else aralik,
            gok = if (tur.startsWith("cuma")) "yesil" else KartVerisi.vakitGogu(vakit.orEmpty()),
            sekil = "namazda",
        )
        gonder(ctx, ID_NAMAZDA, b, kart)
    }

    /**
     * Hutbede telefonuyla oynayana (`HutbeTelefonu`). Ekranda görünür ama ses ve titreşim yoktur
     * (safta kimse duymaz); on saniyede kendiliğinden kalkar. Metin JS sözlüğünden gelir.
     */
    fun telefonuBirak(ctx: Context, baslik: String, govde: String, kanalAdi: String) {
        if (baslik.isBlank()) return
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val nm = ctx.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
            nm.kanaliGarantileVeAdlandir(KANAL_HUTBE, kanalAdi, "") {
                NotificationChannel(KANAL_HUTBE, kanalAdi, NotificationManager.IMPORTANCE_HIGH).apply {
                    setSound(null, null)
                    enableVibration(false)
                    setShowBadge(false)
                    // Camideyken telefonu Namaz modu susturmuş olabilir; bu sessiz uyarı yine görünsün.
                    if (nm.isNotificationPolicyAccessGranted) setBypassDnd(true)
                }
            }
        }
        val b = NotificationCompat.Builder(ctx, KANAL_HUTBE)
            .setSmallIcon(R.drawable.ic_namaz_modu)
            .setContentTitle(baslik)
            .setContentText(govde)
            .setPriority(NotificationCompat.PRIORITY_HIGH)
            .setAutoCancel(true)
            .setTimeoutAfter(10_000)
            .setCategory(NotificationCompat.CATEGORY_REMINDER)
        gonder(ctx, ID_HUTBE, b, KartVerisi(ust = kanalAdi, buyuk = baslik, cumle = govde, gok = "yesil", sekil = "cami"))
    }

    private fun turkceMi(ctx: Context): Boolean = ArayuzDili.oku(ctx) == ArayuzDili.VARSAYILAN

    fun kapat(ctx: Context, id: Int) {
        try { NotificationManagerCompat.from(ctx).cancel(id) } catch (_: Exception) { /* yok */ }
    }
}
