package com.furkanisikay.namazakisi.tasima

import android.app.backup.BackupAgent
import android.app.backup.BackupDataInput
import android.app.backup.BackupDataOutput
import android.database.sqlite.SQLiteDatabase
import android.os.ParcelFileDescriptor
import android.util.Log

/**
 * Yeni telefona geçiş: kayıtlar (RKStorage) eski telefondan gelince yalnız ESKİ telefonda
 * anlamı olan anahtarları siler. Ne taşınacağı `res/xml/veri_tasima_kurallari.xml`'dedir.
 * Süreç kısıtlı kiptedir (MainApplication kurulmaz) → AsyncStorage'a değil veritabanına gidilir.
 *
 * Liste `DEPOLAMA_ANAHTARLARI` ile eşlenir; nöbetçi `androidVeriTasima.test.ts`.
 */
class VeriTasimaAjani : BackupAgent() {

    // Anahtar/değer yedeği kullanılmaz (`android:fullBackupOnly`).
    override fun onBackup(eski: ParcelFileDescriptor?, veri: BackupDataOutput?, yeni: ParcelFileDescriptor?) = Unit
    override fun onRestore(veri: BackupDataInput?, surum: Int, yeni: ParcelFileDescriptor?) = Unit

    override fun onRestoreFinished() {
        val dosya = getDatabasePath("RKStorage")
        if (!dosya.exists()) return
        try {
            SQLiteDatabase.openDatabase(dosya.path, null, SQLiteDatabase.OPEN_READWRITE).use { db ->
                var silinen = 0
                CIHAZA_OZGU.forEach { silinen += db.delete(TABLO, "key = ?", arrayOf(it)) }
                // GLOB: `_` joker sayılmaz (LIKE'ta sayılırdı).
                CIHAZA_OZGU_ONEKLER.forEach { silinen += db.delete(TABLO, "key GLOB ?", arrayOf("$it*")) }
                Log.i("VeriTasimaAjani", "Kayitlar tasindi, cihaza ozgu $silinen anahtar silindi")
            }
        } catch (e: Exception) {
            // Kayıtlar durur; eski izler yalnız fazladan bir yeniden planlama demektir.
            Log.w("VeriTasimaAjani", "Cihaza ozgu anahtarlar silinemedi", e)
        }
    }

    private companion object {
        const val TABLO = "catalystLocalStorage"

        val CIHAZA_OZGU_ONEKLER = listOf(
            "@namaz_akisi/hatirlatma_plan_kaydi",
            "@namaz_akisi/widget_son_yazim",
            "cihazAgi_",
        )

        val CIHAZA_OZGU = listOf(
            "@namaz_akisi/muhafiz_plan_kaydi",
            "@namaz_akisi/ios_anons_klip_kullanimi",
            "@namaz_akisi/vakit_bildirim_sesleri",
            "@namaz_akisi/canli_sayac_kaynaklari",
            "@namaz_akisi/canli_saat_verisi",
            "@namaz_akisi/wear_saat_goruldu",
            "@namaz_akisi/wear_son_yuk_ozeti",
            "@namaz_akisi/canli_yedek_yeni_deneme",
            "@namaz_akisi/islenmis_bildirim_yaniti",
            "@namaz_akisi/cihaz_kimligi",
            "@namaz_akisi/yon_denemesi",
            "@namaz_akisi/yerel_ag_anlatildi",
            "@namaz_akisi/uygulama_dili_izi",
            "@namaz_akisi/kare_turu",
            "gunun_ayeti_duvar",
            "@namaz_akisi/gunun_ayeti_saat_kaynagi",
            "@namaz_akisi/ios_sessiz_kurulum",
            "@namaz_akisi/ios_cami_bildirimi",
            "@namaz_akisi/ios_cami_durumu",
            "@namaz_akisi/ios_cami_yerleri",
            "@namaz_akisi/ev_ekrani_ayari",
            "@namaz_akisi/cihaz_rolu",
            "@namaz_akisi/cihaz_agi_golgesi",
            "@namaz_akisi/kible_kapanisi",
            "@namaz_akisi/kurulum_onarim_erteleme",
            "@namaz_akisi/saat_ayarlari",
            "@namaz_akisi/takvim_ayarlari",
            "@namaz_akisi/takvim_son_aktarim",
            "@namaz_akisi/cokme_defteri",
            "@namaz_akisi/son_disa_aktarma",
            "@namaz_akisi/guncelleme_durumu",
            "@namaz_akisi/esitleme_durumu",
            "@namaz_akisi/esitleme_tercihleri",
            "@namazakisi:logs",
        )
    }
}
