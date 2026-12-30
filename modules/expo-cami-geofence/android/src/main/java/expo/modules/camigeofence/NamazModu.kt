package expo.modules.camigeofence

import android.app.AutomaticZenRule
import android.app.NotificationManager
import android.content.ComponentName
import android.content.Context
import android.net.Uri
import android.os.Build
import android.service.notification.Condition
import android.util.Log
import expo.modules.camigeofence.cekirdek.AyarEkraniKarari
import expo.modules.camigeofence.cekirdek.ModKaynagi
import org.json.JSONObject

/**
 * Uygulamaya ait TEK "Namaz" modu (issue #277).
 *
 * Telefonun namazda NE yapacağını kullanıcı SİSTEM ekranında (Ayarlar → Modlar)
 * seçer; uygulama yalnız NE ZAMAN açılacağını söyler. Muhafız hiçbir zaman
 * susturulmaz — modun sessizliği sistem politikasıdır.
 *
 * Sürüm katmanları:
 *  - API 35+: `AutomaticZenRule.Builder` (TYPE_OTHER, tetik açıklaması, renklenebilir
 *    ikon, elle açılabilir, ayar ekranı). Kullanıcının mod ekranında kendi
 *    özelleştirdiği alanları EZMEYİZ (kural bir kez kurulur, güncellenmez).
 *  - API 29–34: `addAutomaticZenRule` + `setAutomaticZenRuleState`.
 *  - API 24–28: `setInterruptionFilter(PRIORITY)` ve kapanışta eski filtreye dönüş.
 * Hepsi bildirim politikası erişimi ister (`ACCESS_NOTIFICATION_POLICY`); yoksa
 * hiçbir şey çökmez, "erisimYok" döner ve ekran rehber gösterir.
 *
 * KAYNAKLAR: mod birden çok sebeple açık olabilir (camide + cuma hutbesi). Her
 * kaynak kendi "tur" kimliği VE BİTİŞ ANIYLA kaydolur; hepsi kapanınca mod kapanır.
 * SÜRESİZ KAYNAK YOKTUR: üst süre alarmı silinse bile (force-stop, OEM uyku
 * kısıtı) süresi geçen kaynak her değerlendirmede düşer ([suresiGecenleriTemizle],
 * `ModKaynagi`) — mod açık kaldıkça kullanıcı arama kaçırır.
 * KULLANICI ELLE KAPATTIYSA o turda yeniden AÇILMAZ (Fable kararı): API 35+'da
 * `ACTION_AUTOMATIC_ZEN_RULE_STATUS_CHANGED` (DEACTIVATED) ile, daha eskide bir
 * sonraki açma denemesinde "biz açtık ama sistemde kapalı" farkıyla anlaşılır.
 */
object NamazModu {
    private const val DOSYA = "namazakisi_namaz_modu"
    private const val ETIKET = "NamazModu"
    private const val KURAL_ID = "kural_id"
    private const val AYARLAR = "ayarlar"
    private const val KAYNAKLAR = "kaynaklar"
    private const val KAPATILAN = "kullanici_kapatti"
    private const val BIZ_ACTIK = "biz_actik"
    private const val ONCEKI_FILTRE = "onceki_filtre"
    private const val AZAMI_KAPATILAN = 30

    /** Camide açılan mod kendi bildirimiyle anlatılır (`CamiBildirimleri.camidesiniz`). */
    const val CAMI_KAYNAGI = "cami"

    /** Plan dışı kaynağın (saat W3: bilekten açılan mod) KAPANIŞ alarmı — `NamazModuAlicisi`. */
    const val ACTION_SURE = "expo.modules.camigeofence.MOD_SURE"
    private const val SURE_ISTEK_KODU = 7331

    private fun prefs(ctx: Context) = ctx.getSharedPreferences(DOSYA, Context.MODE_PRIVATE)
    private fun nm(ctx: Context) = ctx.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager

    fun kosulUri(ctx: Context): Uri = Uri.Builder().scheme("condition").authority(ctx.packageName).appendPath("namaz").build()

    /** "kural" (29+) | "filtre" (24–28) */
    fun destek(): String = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) "kural" else "filtre"

    fun erisimVarMi(ctx: Context): Boolean = try {
        nm(ctx).isNotificationPolicyAccessGranted
    } catch (_: Exception) {
        false
    }

    // ------------------------------------------------------------------ ayarlar
    data class Ayarlar(val etkin: Boolean, val cuma: Boolean, val vakit: Boolean, val vakitSureDk: Int, val kildimKapat: Boolean)

    fun ayarlarHam(ctx: Context): JSONObject {
        val o = try { prefs(ctx).getString(AYARLAR, null)?.let { JSONObject(it) } } catch (_: Exception) { null } ?: JSONObject()
        return JSONObject()
            .put("etkin", o.optBoolean("etkin", false))
            .put("cuma", o.optBoolean("cuma", true))
            .put("vakit", o.optBoolean("vakit", false))
            .put("vakitSureDk", o.optInt("vakitSureDk", 20).coerceIn(10, 40))
            .put("kildimKapat", o.optBoolean("kildimKapat", true))
    }

    fun ayarlar(ctx: Context): Ayarlar = ayarlarHam(ctx).let {
        Ayarlar(it.getBoolean("etkin"), it.getBoolean("cuma"), it.getBoolean("vakit"), it.getInt("vakitSureDk"), it.getBoolean("kildimKapat"))
    }

    /**
     * Ayarı yazar; etkinleşince kuralı kurar, kapanınca kaldırır.
     * @return "tamam" | "kuralKapali" | "erisimYok" | "hata"
     */
    fun ayarlariYaz(ctx: Context, ham: JSONObject): String {
        val onceki = ayarlar(ctx).etkin
        prefs(ctx).edit().putString(AYARLAR, ham.toString()).apply()
        val yeni = ayarlar(ctx)
        prefs(ctx).edit().putString(AYARLAR, ayarlarHam(ctx).toString()).apply()
        return when {
            yeni.etkin -> kuraliGarantile(ctx)
            onceki -> { kuraliKaldir(ctx); "tamam" }
            else -> "tamam"
        }
    }

    // ------------------------------------------------------------------ kural
    fun kuralId(ctx: Context): String? = prefs(ctx).getString(KURAL_ID, null)

    /**
     * Kural sistemde duruyor ama kullanıcı onu telefonun ayarından devre dışı mı bıraktı?
     * Devre dışı kural telefonu susturmaz; zorla açılmaz (karar kullanıcınındır). Kural yoksa null.
     */
    private fun kuralKapaliMi(ctx: Context, id: String): Boolean? = try {
        nm(ctx).getAutomaticZenRule(id)?.let { !it.isEnabled }
    } catch (_: Exception) {
        null
    }

    /** Kural yoksa kurar. @return "tamam" | "kuralKapali" | "erisimYok" | "hata" */
    fun kuraliGarantile(ctx: Context): String {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.Q) return if (erisimVarMi(ctx)) "tamam" else "erisimYok"
        val mevcut = kuralId(ctx)
        if (mevcut != null) {
            val kapali = kuralKapaliMi(ctx, mevcut)
            if (kapali != null) return if (kapali) "kuralKapali" else "tamam"
        }
        return try {
            // Ad ve tetik açıklaması kural KURULURKEN arayüz dilinde yazılır; kural sonra
            // güncellenmez (kullanıcının mod ekranındaki özelleştirmesi ezilmesin) → dil
            // değişse de mevcut kuralın adı kurulduğu dilde kalır.
            val m = ctx.dildeBaglam()
            val ad = m.getString(R.string.camigeofence_mod_kural_adi)
            val ayarEkrani = ctx.packageManager.getLaunchIntentForPackage(ctx.packageName)?.component
                ?: ComponentName(ctx.packageName, "${ctx.packageName}.MainActivity")
            val kural = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.VANILLA_ICE_CREAM) {
                AutomaticZenRule.Builder(ad, kosulUri(ctx))
                    .setType(AutomaticZenRule.TYPE_OTHER)
                    .setTriggerDescription(m.getString(R.string.camigeofence_mod_tetik_aciklama))
                    .setIconResId(R.drawable.ic_namaz_modu)
                    .setManualInvocationAllowed(true)
                    .setConfigurationActivity(ayarEkrani)
                    .setInterruptionFilter(NotificationManager.INTERRUPTION_FILTER_PRIORITY)
                    .setEnabled(true)
                    .build()
            } else {
                AutomaticZenRule(ad, null, ayarEkrani, kosulUri(ctx), null, NotificationManager.INTERRUPTION_FILTER_PRIORITY, true)
            }
            val id = nm(ctx).addAutomaticZenRule(kural)
            prefs(ctx).edit().putString(KURAL_ID, id).apply()
            "tamam"
        } catch (e: SecurityException) {
            // Erişim VARKEN atılan SecurityException başka sebeptendir (v0.31.0 iç
            // testi, Samsung): "erisimYok" demek kullanıcıyı zaten verdiği erişim
            // ekranına yollardı. Gerçek istisna günlüğe yazılır (kişisel veri yok).
            val erisim = erisimVarMi(ctx)
            Log.w(ETIKET, "Kural kurulamadi (erisim=$erisim): ${e.javaClass.simpleName}: ${e.message}")
            CamiGunluk.ekle(ctx, "modKuralHatasi", mapOf("hata" to e.javaClass.simpleName, "erisim" to erisim))
            AyarEkraniKarari.guvenlikHatasiSonucu(erisim)
        } catch (e: Exception) {
            Log.w(ETIKET, "Kural kurulamadi: ${e.javaClass.simpleName}: ${e.message}")
            CamiGunluk.ekle(ctx, "modKuralHatasi", mapOf("hata" to e.javaClass.simpleName, "erisim" to erisimVarMi(ctx)))
            "hata"
        }
    }

    fun kuraliKaldir(ctx: Context) {
        tumunuKapat(ctx, kullanici = false)
        val id = kuralId(ctx) ?: return
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            try { nm(ctx).removeAutomaticZenRule(id) } catch (_: Exception) { /* zaten yok */ }
        }
        prefs(ctx).edit().remove(KURAL_ID).apply()
    }

    // ------------------------------------------------------------------ kaynaklar
    private fun kaynaklar(ctx: Context): JSONObject =
        try { JSONObject(prefs(ctx).getString(KAYNAKLAR, "{}") ?: "{}") } catch (_: Exception) { JSONObject() }

    private fun kaynaklariYaz(ctx: Context, o: JSONObject) {
        prefs(ctx).edit().putString(KAYNAKLAR, o.toString()).apply()
        if (o.keys().asSequence().none { it != CAMI_KAYNAGI }) CamiBildirimleri.kapat(ctx, CamiBildirimleri.ID_NAMAZDA)
        // Saat W3 (fikir 1/5): bilekteki "Namaz modu" durumu tazelensin.
        SaatDurumYayini.yay(ctx)
    }

    private fun kapatilanlar(ctx: Context): MutableList<String> =
        (prefs(ctx).getString(KAPATILAN, "") ?: "").split('\n').filter { it.isNotEmpty() }.toMutableList()

    private fun kapatilanEkle(ctx: Context, turlar: Collection<String>) {
        val l = kapatilanlar(ctx)
        turlar.forEach { if (it !in l) l.add(it) }
        prefs(ctx).edit().putString(KAPATILAN, l.takeLast(AZAMI_KAPATILAN).joinToString("\n")).apply()
    }

    /** Kaynak kaydının tur kimliği (eski biçim: düz dize). */
    private fun turAl(k: JSONObject, ad: String): String =
        k.optJSONObject(ad)?.optString("tur", "") ?: k.optString(ad, "")

    /** Kaynak kaydının bitiş anı; eski biçimde (düz dize) YOK → geçersiz sayılır. */
    private fun bitisAl(k: JSONObject, ad: String): Long? =
        k.optJSONObject(ad)?.optLong("bitisMs", 0L)?.takeIf { it > 0 }

    private fun turlar(k: JSONObject): List<String> = k.keys().asSequence().map { turAl(k, it) }.toList()

    /**
     * Süresi geçmiş kaynakları düşürür; kaynak kalmadıysa ve modu biz açtıysak
     * sistemde de kapatır. Her okuma/açma yolunun başında, modül oluşturulurken ve
     * 15 dk'lık görevde çağrılır: Rahatsız Etmeyin hiçbir yolda kaynağın üst
     * süresinden uzun açık kalmaz.
     */
    @Synchronized
    fun suresiGecenleriTemizle(ctx: Context) {
        val k = kaynaklar(ctx)
        val simdi = System.currentTimeMillis()
        val bitisler = k.keys().asSequence().toList().associateWith { bitisAl(k, it) }
        val dusen = ModKaynagi.suresiGecenler(simdi, bitisler)
        if (dusen.isNotEmpty()) {
            dusen.forEach { k.remove(it) }
            kaynaklariYaz(ctx, k)
            CamiGunluk.ekle(ctx, "modSuresiDoldu", mapOf("kaynak" to dusen.joinToString(",")))
        }
        // Kaynak yok ama sistemde hâlâ bizim açtığımız mod duruyorsa (önceki kapatma
        // denemesi başarısız olmuş olabilir) yeniden kapatmayı dene.
        if (k.length() == 0 && prefs(ctx).getBoolean(BIZ_ACTIK, false)) sistemeUygula(ctx, false)
    }

    /**
     * Bitişini kendi zamanlaması OLMAYAN bir kaynak (saat W3: bilekten açılan mod) için
     * tek kapanış alarmı (inceleme bulgusu 3). Plan kaynağının kapanışını plan zinciri,
     * caminin üst süresini `CamiDurumu` kurar; saatinkini kimse kurmuyordu → mod bitişte
     * değil ancak bir sonraki yoklamada (15 dk görevi, açılış) kapanıyordu. Alarm
     * `suresiGecenleriTemizle`'yi koşar (son kaynak düşünce sistem modu kapanır). Tek
     * istek kodu: yeniden kurmak öncekinin yerine geçer.
     */
    fun kapanisAlarmiKur(ctx: Context, zamanMs: Long) =
        PlanliAlarm.kur(ctx, zamanMs, PlanliAlarm.pendingIntent(ctx, NamazModuAlicisi::class.java, ACTION_SURE, SURE_ISTEK_KODU))

    @Synchronized
    fun aktifMi(ctx: Context): Boolean {
        suresiGecenleriTemizle(ctx)
        return kaynaklar(ctx).length() > 0
    }

    /** Etkin kaynakların tur kimlikleri (JS "kıldım" kontrolü için). */
    @Synchronized
    fun aktifTurlar(ctx: Context): List<String> {
        suresiGecenleriTemizle(ctx)
        return turlar(kaynaklar(ctx))
    }

    /**
     * Etkin kaynakların EN GEÇ bitişi (ms) ya da null — saat yalnız gösterir
     * ("Namaz modu 13:40'a kadar"; saat W3). Süresi geçenler önce düşer.
     */
    @Synchronized
    fun aktifBitisMs(ctx: Context): Long? {
        suresiGecenleriTemizle(ctx)
        val k = kaynaklar(ctx)
        return k.keys().asSequence().mapNotNull { bitisAl(k, it) }.maxOrNull()
    }

    /**
     * [kaynak] ("cami" | "plan" | "saat") [tur] için modu [bitisMs]'ye kadar açar
     * (`ModKaynagi.AZAMI_SURE_MS` tavanıyla). Bitişi geçmiş istek modu açmaz.
     * [kullaniciIstegi]: kişi modu AÇIKÇA istedi (saatteki düğme, saat W3) → bu turda daha
     * önce elle kapatmış olsa bile açılır ("elle kapattı → yeniden açma" kuralı OTOMATİK
     * açılışlar içindir; kişinin yeni isteğini yutmaz).
     * @return "acildi" | "kapali" | "kullaniciKapatti" | "kuralKapali" | "erisimYok" | "hata"
     */
    @Synchronized
    fun ac(ctx: Context, kaynak: String, tur: String, bitisMs: Long, kullaniciIstegi: Boolean = false): String {
        suresiGecenleriTemizle(ctx)
        if (!ayarlar(ctx).etkin) return "kapali"
        val simdi = System.currentTimeMillis()
        val bitis = ModKaynagi.bitisHesapla(simdi, bitisMs)
        if (!ModKaynagi.gecerliMi(simdi, bitis)) return "kapali"
        kullaniciKapatmasiniYakala(ctx)
        if (!kullaniciIstegi && tur in kapatilanlar(ctx)) return "kullaniciKapatti"
        val kural = kuraliGarantile(ctx)
        if (kural != "tamam") return kural
        val yeni = turAl(kaynaklar(ctx), kaynak) != tur
        val k = kaynaklar(ctx).put(kaynak, JSONObject().put("tur", tur).put("bitisMs", bitis))
        kaynaklariYaz(ctx, k)
        if (!sistemeUygula(ctx, true)) return "hata"
        // Aynı tur yeniden uygulanırken (açılış, plan yazımı) kapatılan bildirim geri getirilmez.
        if (yeni && kaynak != CAMI_KAYNAGI) CamiBildirimleri.namazdasiniz(ctx, tur, bitis)
        return "acildi"
    }

    @Synchronized
    fun kapat(ctx: Context, kaynak: String) {
        val k = kaynaklar(ctx)
        if (!k.has(kaynak)) return
        k.remove(kaynak)
        kaynaklariYaz(ctx, k)
        if (k.length() == 0) sistemeUygula(ctx, false)
    }

    /** Tüm kaynakları kapatır. [kullanici] true ise turlar "elle kapatıldı" sayılır. */
    @Synchronized
    fun tumunuKapat(ctx: Context, kullanici: Boolean) {
        val k = kaynaklar(ctx)
        if (kullanici) kapatilanEkle(ctx, turlar(k))
        kaynaklariYaz(ctx, JSONObject())
        if (prefs(ctx).getBoolean(BIZ_ACTIK, false)) sistemeUygula(ctx, false)
    }

    /**
     * Kullanıcı modu sistemden kapattı (API 35+ yayını ya da elle). Kuralın
     * durumunu sistemde de "kapalı"ya çekeriz: sistem elle kapatmayı diske
     * yazmaz, son "açık" durumunu yazar → yoksa telefon yeniden açılınca mod
     * kendiliğinden geri açılıyordu.
     */
    @Synchronized
    fun kullaniciKapatti(ctx: Context) {
        kapatilanEkle(ctx, turlar(kaynaklar(ctx)))
        kaynaklariYaz(ctx, JSONObject())
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) sistemeUygula(ctx, false)
        prefs(ctx).edit().putBoolean(BIZ_ACTIK, false).apply()
        CamiGunluk.ekle(ctx, "modElleKapatildi")
    }

    /**
     * Açılış/güncelleme eşitlemesi (`CamiYenidenKurucu`): süresi geçenler düşer;
     * kaynak kalmadıysa kural sistemde "kapalı"ya çekilir — `BIZ_ACTIK`'e bakmadan,
     * çünkü eski sürümlerde elle kapatılan mod sistemde "açık" kalmış olabilir.
     * Kullanıcının modu ELLE açması bundan etkilenmez (sistem onu ancak biz "açık"
     * dedikten sonra bırakır).
     */
    @Synchronized
    fun acilistaEsitle(ctx: Context) {
        suresiGecenleriTemizle(ctx)
        if (ModKaynagi.acilistaKapatilmali(kaynaklar(ctx).length(), kuralId(ctx) != null, Build.VERSION.SDK_INT)) {
            sistemeUygula(ctx, false)
        }
    }

    /** Kural kullanıcı tarafından silindi: özelliği kapat (yeniden zorla kurma). */
    fun kuralSilindi(ctx: Context) {
        prefs(ctx).edit().remove(KURAL_ID).putBoolean(BIZ_ACTIK, false).apply()
        kaynaklariYaz(ctx, JSONObject())
        prefs(ctx).edit().putString(AYARLAR, ayarlarHam(ctx).put("etkin", false).toString()).apply()
    }

    /**
     * API 35 öncesinde kapatma yayını yok: "biz açık bıraktık ama sistemde
     * kapalı" ise kullanıcı kapatmıştır.
     */
    private fun kullaniciKapatmasiniYakala(ctx: Context) {
        if (!prefs(ctx).getBoolean(BIZ_ACTIK, false)) return
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.VANILLA_ICE_CREAM) return
        val sistemdeAcik = try { nm(ctx).currentInterruptionFilter != NotificationManager.INTERRUPTION_FILTER_ALL } catch (_: Exception) { true }
        if (!sistemdeAcik) kullaniciKapatti(ctx)
    }

    private fun sistemeUygula(ctx: Context, acik: Boolean): Boolean {
        return try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                val id = kuralId(ctx) ?: return false
                val durum = if (acik) Condition.STATE_TRUE else Condition.STATE_FALSE
                // Koşul özeti sistem arayüzünde görünür → arayüz dilinde (kimlik `kosulUri`'dir).
                val ozet = ctx.dildeBaglam().getString(R.string.camigeofence_mod_kural_adi)
                val kosul = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.VANILLA_ICE_CREAM) {
                    Condition(kosulUri(ctx), ozet, durum, Condition.SOURCE_CONTEXT)
                } else {
                    Condition(kosulUri(ctx), ozet, durum)
                }
                nm(ctx).setAutomaticZenRuleState(id, kosul)
            } else {
                val n = nm(ctx)
                if (!n.isNotificationPolicyAccessGranted) return false
                if (acik) {
                    if (!prefs(ctx).getBoolean(BIZ_ACTIK, false)) {
                        prefs(ctx).edit().putInt(ONCEKI_FILTRE, n.currentInterruptionFilter).apply()
                    }
                    n.setInterruptionFilter(NotificationManager.INTERRUPTION_FILTER_PRIORITY)
                } else if (n.currentInterruptionFilter == NotificationManager.INTERRUPTION_FILTER_PRIORITY) {
                    // Yalnız bizim kurduğumuz hâl duruyorsa geri al; kullanıcı başka
                    // bir şey seçtiyse ona dokunma.
                    n.setInterruptionFilter(prefs(ctx).getInt(ONCEKI_FILTRE, NotificationManager.INTERRUPTION_FILTER_ALL))
                }
            }
            prefs(ctx).edit().putBoolean(BIZ_ACTIK, acik).apply()
            true
        } catch (e: Exception) {
            Log.w(ETIKET, "Mod durumu uygulanamadi: ${e.message}")
            false
        }
    }

    fun durumJson(ctx: Context): JSONObject = JSONObject()
        .put("destek", destek())
        .put("erisim", erisimVarMi(ctx))
        .put("kuralVar", kuralId(ctx) != null)
        .put("kuralKapali", Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q && kuralId(ctx)?.let { kuralKapaliMi(ctx, it) } == true)
        .put("aktif", aktifMi(ctx))
        .put("ayarlar", ayarlarHam(ctx))
}
