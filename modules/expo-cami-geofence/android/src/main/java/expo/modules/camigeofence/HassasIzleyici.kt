package expo.modules.camigeofence

import android.content.Context
import android.util.Log
import expo.modules.camigeofence.cekirdek.BasincOrnegi
import expo.modules.camigeofence.cekirdek.CamiKarar
import expo.modules.camigeofence.cekirdek.CamiKarari
import expo.modules.camigeofence.cekirdek.CamiSabitleri
import expo.modules.camigeofence.cekirdek.Geometri
import expo.modules.camigeofence.cekirdek.HassasBilgi
import expo.modules.camigeofence.cekirdek.HassasEylem
import expo.modules.camigeofence.cekirdek.HassasGirdi
import expo.modules.camigeofence.cekirdek.HassasKarar
import expo.modules.camigeofence.cekirdek.HassasPencere
import expo.modules.camigeofence.cekirdek.HassasSecimi
import expo.modules.camigeofence.cekirdek.IzlenenYer
import org.json.JSONObject
import java.util.concurrent.CountDownLatch
import java.util.concurrent.Executors
import java.util.concurrent.TimeUnit

/**
 * Hassas algılama: kişinin eklediği yerde katı ve odayı ayırt eder. Ön plan servisi YOK.
 *
 * Yerin çevresine girilince (geofence DWELL) mod açılmaz, yalnız "çevrede" yazılır. Vakit
 * penceresinde birkaç dakikada bir TEK alarmla yoklanır: basınç okunur, kat değiştiyse wifi
 * ağlarına bakılır, aday bulunursa kişi yerleşti mi diye kısa süre sonra yeniden ölçülür.
 * Karar [HassasKarar]'da. Pencere yoksa, vakit kılındıysa ya da "Hayır" dendiyse alarm bir
 * sonraki pencereye kurulur. Camideyken aynı zincir çıkışı arar.
 */
object HassasIzleyici {
    const val ACTION_YOKLA = "expo.modules.camigeofence.HASSAS_YOKLA"
    private const val ISTEK_KODU = 7323
    private const val ETIKET = "HassasIzleyici"
    /** Yoklama 20 saniyeyi bulabilir; geofence ve üst süre olaylarını bekletmesin. */
    private val isci = Executors.newSingleThreadExecutor()

    private class Yer(val yer: IzlenenYer, val secim: HassasSecimi, val bilgi: HassasBilgi)

    private fun niyet(ctx: Context) = PlanliAlarm.pendingIntent(ctx, CamiGeofenceAlicisi::class.java, ACTION_YOKLA, ISTEK_KODU)

    fun hassasMi(ayarlar: CamiDepo.Ayarlar, yerId: String): Boolean =
        ayarlar.yerler[yerId]?.let { it.hassas != null && it.durum != "haric" } == true

    private fun yer(ayarlar: CamiDepo.Ayarlar, id: String): IzlenenYer? {
        val k = ayarlar.yerler[id] ?: return null
        return IzlenenYer(id, k.ad ?: "", k.lat ?: return null, k.lng ?: return null, 0.0, null, k.alanM, "kendi", k.durum == "favori")
    }

    /** Çevresinde olunan ve bir işi olan (tanıtılmış ya da hatırlatılacak) hassas yerler. */
    private fun yerler(ctx: Context, ayarlar: CamiDepo.Ayarlar): List<Yer> {
        if (!ayarlar.aktif) return emptyList()
        return HassasDepo.icerideler(ctx).filter { hassasMi(ayarlar, it) }.mapNotNull { id ->
            val b = HassasDepo.bilgi(ctx, id)
            val y = yer(ayarlar, id)
            if (y == null || !(b.tanitildi || b.hatirlat)) null else Yer(y, ayarlar.yerler.getValue(id).hassas!!, b)
        }
    }

    private fun tur(ctx: Context, p: HassasPencere, yerId: String) = CamiDurumu.tur(p.kapi.tarih, p.kapi.vakit, yerId, System.currentTimeMillis())

    /** Bu pencerede bu yer için yapılacak iş kaldı mı? */
    private fun acikMi(ctx: Context, y: Yer, p: HassasPencere, ayarlar: CamiDepo.Ayarlar, basincVar: Boolean): Boolean {
        if (CamiKarar.kilindiMi(CamiDepo.kilinanlarHam(ctx), p.kapi.tarih, p.kapi.vakit)) return false
        val tur = tur(ctx, p, y.yer.id)
        if (CamiDepo.reddedildiMi(ctx, tur, y.yer.id)) return false
        val soruldu = y.bilgi.sorulanTur == tur
        return if (y.bilgi.tanitildi) !HassasKarar.vakitBittiMi(soruldu, y.secim, basincVar, y.bilgi, ayarlar.acilisBicimi) else !soruldu
    }

    /** Sıradaki yoklamayı kurar ya da gerek yoksa kaldırır. İdempotent. */
    @Synchronized
    fun kur(ctx: Context) {
        val simdi = System.currentTimeMillis()
        val yeni = try { siradaki(ctx, simdi) } catch (e: Exception) {
            Log.w(ETIKET, "Siradaki yoklama bulunamadi: ${e.message}")
            null
        }
        val eski = HassasDepo.sirada(ctx)
        val zaman = if (yeni != null && eski > simdi && eski < yeni) eski else yeni
        HassasDepo.siradaYaz(ctx, zaman ?: 0)
        if (zaman == null) PlanliAlarm.iptal(ctx, niyet(ctx)) else PlanliAlarm.kur(ctx, zaman, niyet(ctx))
    }

    private fun siradaki(ctx: Context, simdi: Long): Long? {
        val ayarlar = CamiDepo.ayarlar(ctx)
        val camide = CamiDepo.camide(ctx)
        if (camide != null) {
            if (!ayarlar.aktif || !hassasMi(ayarlar, camide.yerId) || !HassasDepo.bilgi(ctx, camide.yerId).tanitildi) return null
            // Cumada hutbe yoklaması da sürer; ikisi birlikte sistemin alarm hakkını tüketmesin.
            return simdi + if (camide.cuma) HassasKarar.YOKLAMA_CUMA_MS else HassasKarar.YOKLAMA_SIK_MS
        }
        val yerler = yerler(ctx, ayarlar)
        if (yerler.isEmpty()) return null
        if (HassasDepo.aday(ctx) != null) return simdi + HassasKarar.DOGRULAMA_MS
        val basincVar = HassasOlcer.basincVarMi(ctx)
        for (p in HassasKarar.pencereler(CamiDepo.pencereler(ctx))) {
            if (p.son <= simdi) continue
            val acik = yerler.filter { acikMi(ctx, it, p, ayarlar, basincVar) }
            if (acik.isEmpty()) continue
            // Yalnız hatırlatma bekleniyorsa vaktin girişine kadar uyanmaya gerek yok.
            val bas = if (acik.any { it.bilgi.tanitildi }) p.kapi.bas else p.girisMs
            return if (simdi < bas) bas else simdi + HassasKarar.aralikMs(simdi, p)
        }
        return null
    }

    fun cevreyeGirdi(ctx: Context, idler: List<String>) {
        HassasDepo.iceriYaz(ctx, idler, true)
        kur(ctx)
    }

    fun cevredenCikti(ctx: Context, idler: List<String>) {
        // "Şu an içindeyim" uzakta basılırsa başka bir yer mescit diye öğrenilirdi.
        if (HassasDepo.icerideler(ctx).any { it in idler }) CamiBildirimleri.kapat(ctx, CamiBildirimleri.ID_HASSAS)
        HassasDepo.iceriYaz(ctx, idler, false)
        kur(ctx)
    }

    /** Ayar değişti: silinen ya da kapatılan yerin izi kalmaz, zincir yenilenir. */
    fun ayarDegisti(ctx: Context) {
        val ayarlar = CamiDepo.ayarlar(ctx)
        val idler = ayarlar.yerler.keys.filter { hassasMi(ayarlar, it) }.toSet()
        HassasDepo.buda(ctx, idler)
        // İzleme kapalıysa çıkış olayı gelmez: "çevrede" bilgisi de geçersizdir.
        HassasDepo.iceriYaz(ctx, HassasDepo.icerideler(ctx).filter { !ayarlar.aktif || it !in idler }, false)
        // Silinen yerin çıkış olayı gelmez: açık kalan mod üst süreyi beklemesin.
        CamiDepo.camide(ctx)?.let { if (it.yerId.startsWith("kendi:") && it.yerId !in ayarlar.yerler) CamiDurumu.bitir(ctx, "kapatildi") }
        kur(ctx)
    }

    /** Alarm geldi. [bitti] tam bir kez çağrılır. */
    fun yokla(ctx: Context, bitti: () -> Unit) = isci.execute {
        try {
            // Ölçüm yayın penceresini aşıp süreç durdurulursa zincir kopmasın; sonda gerçek zamanı yazılır.
            PlanliAlarm.kur(ctx, System.currentTimeMillis() + HassasKarar.YOKLAMA_SIK_MS, niyet(ctx))
            val camide = CamiDepo.camide(ctx)
            if (camide != null) cikisYokla(ctx, camide) else girisYokla(ctx)
        } catch (e: Exception) {
            Log.e(ETIKET, "Yoklama yapilamadi: ${e.message}")
        } finally {
            HassasDepo.siradaYaz(ctx, 0)
            kur(ctx)
            bitti()
        }
    }

    private fun girisYokla(ctx: Context) {
        val ayarlar = CamiDepo.ayarlar(ctx)
        val simdi = System.currentTimeMillis()
        val p = HassasKarar.simdikiPencere(simdi, HassasKarar.pencereler(CamiDepo.pencereler(ctx)))
        val basincVar = HassasOlcer.basincVarMi(ctx)
        val hepsi = if (p == null || CamiDepo.soru(ctx) != null) emptyList() else yerler(ctx, ayarlar).filter { acikMi(ctx, it, p, ayarlar, basincVar) }
        val aday = HassasDepo.aday(ctx)
        HassasDepo.adayYaz(ctx, null)
        if (p == null || hepsi.isEmpty()) return
        // Hatırlatma yalnız kişi gerçekten oradayken: kaçan bir çıkış olayı evde hatırlatmasın.
        val acik = hepsi.filter { it.bilgi.tanitildi || simdi < p.girisMs || cevredeMi(ctx, it.yer) }

        acik.filter { !it.bilgi.tanitildi && simdi >= p.girisMs }.forEach { y ->
            HassasDepo.bilgiYaz(ctx, y.yer.id, y.bilgi.copy(sorulanTur = tur(ctx, p, y.yer.id)))
            CamiGunluk.ekle(ctx, "hassasHatirlatildi", mapOf("yer" to y.yer.ad))
            CamiBildirimleri.hassasTanit(ctx, y.yer, p.son - simdi)
        }
        val adaylar = acik.filter { it.bilgi.tanitildi }
        if (adaylar.isEmpty()) return

        val hPa = if (basincVar && adaylar.any { it.secim.kat }) HassasOlcer.basinc(ctx) else null
        val halka = HassasDepo.halka(ctx)
        if (hPa != null) HassasDepo.halkayaEkle(ctx, BasincOrnegi(simdi, hPa))

        val dogrulanan = aday?.let { a -> adaylar.firstOrNull { it.yer.id == a.yerId } }
        if (aday != null && dogrulanan != null && HassasKarar.yerlestiMi(aday.hPa, hPa)) {
            if (cevredeMi(ctx, dogrulanan.yer) && gecerliMi(ctx, dogrulanan)) giris(ctx, dogrulanan, aday, p)
            return
        }

        var tarama = if (adaylar.any { it.secim.wifi }) HassasOlcer.aglar(ctx) else null
        var tarandi = false
        for (y in adaylar) {
            fun karar() = HassasKarar.karar(
                HassasGirdi(
                    simdi, y.secim.wifi, hPa.takeIf { y.secim.kat }, halka,
                    tarama?.let { HassasKarar.enIyiBenzerlik(y.bilgi.izler, it) },
                    tarama?.let { HassasKarar.enIyiBenzerlik(y.bilgi.digerIzler, it) } ?: 0.0, tarandi,
                    simdi >= p.girisMs, y.bilgi.sorulanTur == tur(ctx, p, y.yer.id), y.bilgi, ayarlar.acilisBicimi,
                ),
            )
            var s = karar()
            if (s.eylem == HassasEylem.TARA) {
                // Arka planda kendi taramamız yarım saatte birdir. Konum isteği sistemin taramasını
                // tetikler ve sonucu bize de açar; hak yalnız o da boş dönerse harcanır.
                // Tek sapmış konum günün algılamasını bitirmesin: yalnız bu yoklama atlanır.
                if (!cevredeMi(ctx, y.yer)) continue
                tarama = HassasOlcer.aglar(ctx) ?: HassasOlcer.tara(ctx)
                tarandi = true
                s = karar()
            }
            if (s.eylem == HassasEylem.SOR || s.eylem == HassasEylem.AC) {
                HassasDepo.adayYaz(ctx, HassasDepo.Aday(y.yer.id, hPa, s.katFarki, s.eylem.name))
                CamiGunluk.ekle(ctx, "hassasAday", mapOf("yer" to y.yer.ad, "kat" to (s.katFarki != null), "wifi" to (tarama != null)))
                return
            }
        }
    }

    private fun giris(ctx: Context, y: Yer, aday: HassasDepo.Aday, p: HassasPencere) {
        val karar = CamiKarari("camide", y.yer.id, p.kapi.vakit, p.kapi.tarih, p.kapi.cuma)
        HassasDepo.bilgiYaz(ctx, y.yer.id, y.bilgi.copy(sorulanTur = tur(ctx, p, y.yer.id)))
        if (aday.eylem == HassasEylem.AC.name) CamiDurumu.giris(ctx, y.yer, karar)
        else CamiDurumu.sor(ctx, y.yer, karar, p.son, aday.katFarki)
    }

    private fun cikisYokla(ctx: Context, camide: CamiDepo.Camide) {
        val ayarlar = CamiDepo.ayarlar(ctx)
        val secim = ayarlar.yerler[camide.yerId]?.hassas ?: return
        val b = HassasDepo.bilgi(ctx, camide.yerId)
        val simdi = System.currentTimeMillis()
        val hPa = if (secim.kat) HassasOlcer.basinc(ctx) else null
        val halka = HassasDepo.halka(ctx)
        if (hPa != null) HassasDepo.halkayaEkle(ctx, BasincOrnegi(simdi, hPa))
        var l = HassasDepo.benzerlikler(ctx)
        if (secim.wifi && b.izler.isNotEmpty()) {
            (HassasOlcer.aglar(ctx) ?: HassasOlcer.tara(ctx))?.let { l = (l + HassasKarar.enIyiBenzerlik(b.izler, it)).takeLast(2) }
            HassasDepo.benzerlikleriYaz(ctx, l)
        }
        if (HassasKarar.ciktiMi(simdi, camide.girisMs, hPa, halka, b.katFarki, l)) CamiDurumu.bitir(ctx, "cikis")
    }

    /** Ölçüm sürerken yer silinmiş, kapatılmış ya da unutulmuş olabilir. */
    private fun gecerliMi(ctx: Context, y: Yer): Boolean =
        CamiDepo.ayarlar(ctx).let { it.aktif && hassasMi(it, y.yer.id) } && HassasDepo.bilgi(ctx, y.yer.id).tanitildiMs == y.bilgi.tanitildiMs

    /** Kişi yerin çevresinde mi (konum + doğruluğu)? Konum alınamazsa, kaydı ayaktaysa geofence'e güvenilir. */
    private fun cevredeMi(ctx: Context, yer: IzlenenYer): Boolean {
        val kilit = CountDownLatch(1)
        var icinde = CamiKonumOlcer.izinVarMi(ctx) && CamiDepo.kayitBasarili(ctx)
        CamiKonumOlcer.olc(ctx, OlcumAmaci.CEVRE) { k ->
            if (k != null) {
                val pay = if (k.hasAccuracy()) k.accuracy.toDouble() else 0.0
                icinde = Geometri.mesafeM(k.latitude, k.longitude, yer.lat, yer.lng) <= CamiKarar.geofenceYaricapiM(yer) + pay
            }
            kilit.countDown()
        }
        kilit.await(CamiSabitleri.OLCUM_ZAMAN_ASIMI_MS + 2_000, TimeUnit.MILLISECONDS)
        return icinde
    }

    /** Mescitteki tek dokunuş: odayı öğrenir. [bitti] "tamam" | "wifiYok" | "uzak" (yalnız [bildirimden]) | "hata". */
    fun tanit(ctx: Context, yerId: String, bildirimden: Boolean = false, bitti: (String) -> Unit) = isci.execute {
        val sonuc = try { tanitSimdi(ctx, yerId, bildirimden) } catch (e: Exception) {
            Log.e(ETIKET, "Yer tanitilamadi: ${e.message}")
            "hata"
        }
        bitti(sonuc)
    }

    private fun tanitSimdi(ctx: Context, yerId: String, bildirimden: Boolean): String {
        val ayarlar = CamiDepo.ayarlar(ctx)
        if (!hassasMi(ayarlar, yerId)) return "hata"
        val secim = ayarlar.yerler.getValue(yerId).hassas!!
        val y = yer(ayarlar, yerId) ?: return "hata"
        // Ekrandaki düğme uzakta zaten çizilmez; bildirim ise saatler sonra basılabilir.
        if (bildirimden && !cevredeMi(ctx, y)) {
            CamiBildirimleri.hassasTanit(ctx, y, CamiSabitleri.SORU_AZAMI_DK * CamiSabitleri.DAKIKA_MS)
            return "uzak"
        }
        val iz = if (secim.wifi) HassasOlcer.tara(ctx) ?: HassasOlcer.aglar(ctx) ?: return "wifiYok" else null
        val simdi = System.currentTimeMillis()
        if (secim.kat) HassasOlcer.basinc(ctx)?.let { HassasDepo.halkayaEkle(ctx, BasincOrnegi(simdi, it)) }
        // Ölçüm sürerken yer silindiyse iz yazılmaz.
        if (!hassasMi(CamiDepo.ayarlar(ctx), yerId)) return "hata"
        val p = HassasKarar.simdikiPencere(simdi, HassasKarar.pencereler(CamiDepo.pencereler(ctx)))
        HassasDepo.bilgiYaz(ctx, yerId, HassasBilgi(simdi, listOfNotNull(iz), sorulanTur = p?.let { tur(ctx, it, yerId) }))
        HassasDepo.iceriYaz(ctx, listOf(yerId), true)
        CamiBildirimleri.kapat(ctx, CamiBildirimleri.ID_HASSAS)
        CamiGunluk.ekle(ctx, "hassasTanitildi", mapOf("yer" to y.ad))
        // Vakit içindeyse kişi zaten namaza gelmiştir: durum hemen açılır.
        if (p != null && ayarlar.aktif && CamiDepo.camide(ctx) == null && !CamiKarar.kilindiMi(CamiDepo.kilinanlarHam(ctx), p.kapi.tarih, p.kapi.vakit)) {
            CamiDurumu.giris(ctx, y, CamiKarari("camide", yerId, p.kapi.vakit, p.kapi.tarih, p.kapi.cuma))
        }
        kur(ctx)
        return "tamam"
    }

    /** "İçinde değildim": iz silinir, yer yeniden tanıtılmayı bekler. */
    fun unut(ctx: Context, yerId: String) {
        HassasDepo.bilgiYaz(ctx, yerId, null)
        if (CamiDepo.camide(ctx)?.yerId == yerId) CamiDurumu.bitir(ctx, "yanlis")
        kur(ctx)
    }

    fun hatirlat(ctx: Context, yerId: String, acik: Boolean) {
        HassasDepo.bilgiYaz(ctx, yerId, HassasDepo.bilgi(ctx, yerId).copy(hatirlat = acik))
        if (!acik) CamiBildirimleri.kapat(ctx, CamiBildirimleri.ID_HASSAS)
        kur(ctx)
    }

    /** Soru "Evet" ile cevaplandı: kat farkı ve yeni iz öğrenilir. */
    fun evetDendi(ctx: Context, yerId: String, katFarki: Double?) {
        val secim = CamiDepo.ayarlar(ctx).yerler[yerId]?.hassas ?: return
        val b = HassasDepo.bilgi(ctx, yerId)
        if (!b.tanitildi) return
        HassasDepo.bilgiYaz(ctx, yerId, HassasKarar.evet(b, katFarki, if (secim.wifi) HassasOlcer.aglar(ctx) else null))
    }

    /** Soruya "Hayır": bulunulan yer "burası değil" diye öğrenilir (o vakti `soruyuReddet` susturur). */
    fun hayirDendi(ctx: Context, yerId: String) {
        val secim = CamiDepo.ayarlar(ctx).yerler[yerId]?.hassas ?: return
        val b = HassasDepo.bilgi(ctx, yerId)
        if (b.tanitildi) HassasDepo.bilgiYaz(ctx, yerId, HassasKarar.hayir(b, if (secim.wifi) HassasOlcer.aglar(ctx) else null))
    }

    /** "Mescitte değilim": bu vakitte bir daha açılmaz ve güven yeniden kazanılır. */
    fun degilDendi(ctx: Context, yerId: String) {
        CamiDepo.camide(ctx)?.takeIf { it.yerId == yerId }?.let {
            CamiDepo.reddedilenEkle(ctx, CamiDurumu.tur(it.tarih, it.vakit, yerId, System.currentTimeMillis()), yerId)
        }
        hayirDendi(ctx, yerId)
        CamiDurumu.bitir(ctx, "yanlis")
        kur(ctx)
    }

    fun durumJson(ctx: Context): JSONObject {
        val ayarlar = CamiDepo.ayarlar(ctx)
        val iceride = HassasDepo.icerideler(ctx)
        val yerler = JSONObject()
        ayarlar.yerler.keys.filter { hassasMi(ayarlar, it) }.forEach { id ->
            val b = HassasDepo.bilgi(ctx, id)
            // Wi-Fi sonradan açıldıysa oda henüz bilinmiyor: ekran yeniden tanıtmayı ister.
            val oda = !ayarlar.yerler.getValue(id).hassas!!.wifi || b.izler.isNotEmpty()
            yerler.put(id, JSONObject().put("tanitildi", b.tanitildi && oda).put("girisSayisi", b.girisSayisi).put("hatirlat", b.hatirlat).put("cevrede", id in iceride))
        }
        return JSONObject().put("basincVar", HassasOlcer.basincVarMi(ctx)).put("yerler", yerler)
    }
}
