package com.furkanisikay.namazakisi.cekirdek

/** @param gunler Uyarılabilecek namaz günleri (JS: ayar açık, hatırlatma bu cihazda, özel gün değil). */
data class SabahAlarmiYuku(val gunler: Set<String>, val baslik: String, val uyari: String, val kur: String)

/**
 * @param tarih Kaçacak sabah namazının günü.
 * @param onerilenMs Düğmenin kuracağı alarm.
 * @param aksam Yatsı henüz girmedi: yalnız kullanıcı alarmı şimdi değiştirdiyse söylenir.
 */
data class SabahAlarmiUyari(val tarih: String, val alarmMs: Long, val gunesMs: Long, val onerilenMs: Long, val aksam: Boolean)

/** Telefonun sıradaki alarmı güneşten sonraya mı kalıyor? SAF (JVM testi: SabahAlarmiKarariTest). */
object SabahAlarmiKarari {
    private const val DK = 60_000L
    private const val GUNESTEN_ONCE = 40 * DK

    /** İmsaka bu kadar kala uyanık olan kişi zaten kalkmıştır (teheccüd alarmı az önce çalmış olabilir). */
    private const val IMSAKA_KALA = 120 * DK

    fun karar(vakitler: List<VakitAni>, simdiMs: Long, alarmMs: Long?, gunler: Set<String>): SabahAlarmiUyari? {
        if (alarmMs == null) return null
        val sirali = vakitler.sortedBy { it.ms }
        val i = sirali.indexOfLast { it.ms <= simdiMs }
        val son = sirali.getOrNull(i)?.takeIf { it.kod == VakitKodlari.AKSAM || it.kod == VakitKodlari.YATSI } ?: return null
        val sonrasi = sirali.drop(i + 1)
        val imsak = sonrasi.firstOrNull { it.kod == VakitKodlari.SABAH }?.takeIf { it.tarih in gunler } ?: return null
        val gunes = sonrasi.firstOrNull { it.kod == VakitKodlari.GUNES && it.tarih == imsak.tarih } ?: return null
        val ogle = sonrasi.firstOrNull { it.kod == VakitKodlari.OGLE && it.tarih == imsak.tarih } ?: return null
        // Öğleden sonraki alarm sabah için kurulmamıştır.
        if (simdiMs > imsak.ms - IMSAKA_KALA || alarmMs < gunes.ms || alarmMs >= ogle.ms) return null
        val oneri = maxOf((gunes.ms - GUNESTEN_ONCE) / (5 * DK) * (5 * DK), (imsak.ms + DK - 1) / DK * DK)
        return SabahAlarmiUyari(imsak.tarih, alarmMs, gunes.ms, oneri, son.kod == VakitKodlari.AKSAM)
    }

    /**
     * Uyarıdan sonra o sabaha yetişen bir alarm kuruldu mu? Kişi sabahı bu alarmla kılar; alarm tek
     * seferliktir, ertesi akşam yeniden söylenmelidir ("kılmış, demek kalkabiliyor" sayılmaz).
     */
    fun duzeltildi(vakitler: List<VakitAni>, simdiMs: Long, alarmMs: Long?, uyariTarihi: String): Boolean {
        val gunes = vakitler.firstOrNull { it.kod == VakitKodlari.GUNES && it.tarih == uyariTarihi } ?: return false
        return alarmMs != null && simdiMs < gunes.ms && alarmMs < gunes.ms
    }
}
