package expo.modules.camigeofence

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.util.Log
import org.json.JSONObject

/**
 * Camideyim bildirim düğmeleri: "Modu kapat", "Burası cami değil", "Kıldım" ve
 * (Faz 2) "Camide misiniz?" sorusunun "Namaz modunu aç" / "Hayır" cevapları.
 * Hepsi JS'siz çalışır; yalnız "Kıldım" kaydı JS'e kuyrukla devredilir.
 */
class CamiEylemAlicisi : BroadcastReceiver() {
    companion object {
        const val MODU_KAPAT = "expo.modules.camigeofence.MODU_KAPAT"
        const val CAMI_DEGIL = "expo.modules.camigeofence.CAMI_DEGIL"
        const val KILDIM = "expo.modules.camigeofence.KILDIM"
        const val SORU_EVET = "expo.modules.camigeofence.SORU_EVET"
        const val SORU_HAYIR = "expo.modules.camigeofence.SORU_HAYIR"
        const val HASSAS_TANIT = "expo.modules.camigeofence.HASSAS_TANIT"
        const val EK_YER = "yerId"
        const val EK_AD = "ad"
        const val EK_VAKIT = "vakit"
        const val EK_TARIH = "tarih"
    }

    override fun onReceive(context: Context, intent: Intent) {
        val ctx = context.applicationContext
        try {
            when (intent.action) {
                MODU_KAPAT -> {
                    // Elle kapatma: bu turda yeniden açılmaz. Camide hâli sürer
                    // (muhafız sessiz kalır), yalnız mod kapanır.
                    NamazModu.tumunuKapat(ctx, kullanici = true)
                    CamiGunluk.ekle(ctx, "modElleKapatildi")
                    CamiDepo.camide(ctx)?.let { c ->
                        val y = c.copy(modAcildi = false)
                        CamiDepo.camideYaz(ctx, y, CamiDepo.ayarlar(ctx).sessiz)
                        CamiBildirimleri.camidesiniz(ctx, y, CamiDepo.ayarlar(ctx).sessiz)
                    }
                    CamiOlaylari.yay("namazModu")
                }
                CAMI_DEGIL -> {
                    val yerId = intent.getStringExtra(EK_YER) ?: return
                    if (HassasIzleyici.hassasMi(CamiDepo.ayarlar(ctx), yerId)) {
                        HassasIzleyici.degilDendi(ctx, yerId)
                        return
                    }
                    val ad = intent.getStringExtra(EK_AD)
                    CamiDepo.yerGuncelle(ctx, yerId) { mevcut ->
                        JSONObject(mevcut.toString()).put("durum", "haric").apply { if (ad != null && !has("ad")) put("ad", ad) }
                    }
                    CamiGunluk.ekle(ctx, "haricTutuldu", mapOf("yer" to ad))
                    // Aynı yer için bekleyen "Camide misiniz?" sorusu da düşer.
                    if (CamiDepo.soru(ctx)?.yer?.id == yerId) CamiDurumu.soruyuKapat(ctx)
                    CamiDurumu.bitir(ctx, "haric")
                    val sonuc = goAsync()
                    CamiIzleyici.sonMerkezeGoreKur(ctx) {
                        try { sonuc.finish() } catch (_: Exception) { /* yok */ }
                    }
                }
                HASSAS_TANIT -> {
                    val yerId = intent.getStringExtra(EK_YER) ?: return
                    val ad = intent.getStringExtra(EK_AD).orEmpty()
                    CamiBildirimleri.kapat(ctx, CamiBildirimleri.ID_HASSAS)
                    val sonuc = goAsync()
                    HassasIzleyici.tanit(ctx, yerId, bildirimden = true) {
                        if (it == "tamam" || it == "wifiYok") CamiBildirimleri.hassasSonuc(ctx, ad, it)
                        CamiOlaylari.yay("hassas")
                        try { sonuc.finish() } catch (_: Exception) { /* yok */ }
                    }
                }
                SORU_EVET -> {
                    if (!CamiDurumu.soruyuKabulEt(ctx)) CamiGunluk.ekle(ctx, "soruGecersiz")
                }
                SORU_HAYIR -> CamiDurumu.soruyuReddet(ctx)
                KILDIM -> {
                    val tarih = intent.getStringExtra(EK_TARIH)
                    val vakit = intent.getStringExtra(EK_VAKIT)
                    CamiBildirimleri.kapat(ctx, CamiBildirimleri.ID_SORU)
                    CamiBildirimleri.kapat(ctx, CamiBildirimleri.ID_NAMAZDA)
                    // Kılındı → bu turun işi bitti; aynı pencerede plan yeniden açmasın.
                    if (NamazModu.ayarlar(ctx).kildimKapat) NamazModu.tumunuKapat(ctx, kullanici = true)
                    if (tarih != null && vakit != null && CamiKildimKuyrugu.ekle(ctx, tarih, vakit)) {
                        CamiGunluk.ekle(ctx, "kildim", mapOf("vakit" to vakit))
                        jsUyandir(ctx)
                    }
                }
            }
        } catch (e: Exception) {
            Log.e("CamiEylem", "Eylem islenemedi: ${e.message}")
        }
    }

    private fun jsUyandir(ctx: Context) {
        if (CamiOlaylari.dinleyici != null) {
            CamiOlaylari.yay("kildim")
            return
        }
        try {
            // Bildirim eylemi geçici izin listesine alınır; yine de reddedilirse
            // kuyruk korunur (ön plana geliş / 15 dk görevi boşaltır).
            ctx.startService(Intent(ctx, CamiKildimGorevServisi::class.java))
        } catch (e: Exception) {
            Log.i("CamiEylem", "Headless gorev baslatilamadi, kuyrukta bekleyecek")
        }
    }
}
