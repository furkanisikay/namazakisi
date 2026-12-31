package com.furkanisikay.namazakisi.cekirdek

/**
 * "Kıldım" kuyruğunun SAF kuralları (issue #269 → #275/#276 genelleştirmesi).
 *
 * Kuyruğa dört kaynak yazar: Wear OS saati, ana ekran widget'ı, hızlı ayarlar
 * kutusu ve "Şu anki vakti kıldım" kısayolu. JS hepsini AYNI gövdeden işler
 * (`BildirimServisi.kildimAksiyonunuIsle`). Kalıcılık (SharedPreferences + JSON)
 * `kildim/KildimKuyrugu` içindedir; burada yalnız liste kuralları vardır.
 *
 * - Kimlik "<tarih>_<vakit>": aynı vakit farklı kaynaklardan gelse de TEK öğe
 *   kalır (saatten ve widget'tan aynı anda basılması çift işlem üretmez).
 * - "Geri al" ayrı kimlik taşır ([geriKimligi]); aynı vaktin "Kıldım"ı ile birlikte durmaz, son
 *   basılan kalır. Kimlik ayrı olduğu için widget ve alarm onu "kılındı bekliyor" sanmaz.
 * - Zehirli öğe: [MAKS_DENEME] başarısız denemede düşer, kuyruğu kilitlemez.
 */
data class KuyrukOgesi(
    val id: String,
    val tarih: String,
    val vakit: String,
    val kaynak: String,
    val deneme: Int,
    /** Basış anı (epoch ms); 0 = bilinmiyor (güncelleme öncesi öğe). */
    val ms: Long = 0,
    /** Namazın gerçek başlangıcı (epoch ms); yalnız rekât sayan kaynak bilir, 0 = bilinmiyor. */
    val baslangic: Long = 0,
    /** Saatten "Geri al": JS işareti kaldırır. */
    val geri: Boolean = false,
)

object KildimKuyruguKurallari {
    const val MAKS_DENEME = 5

    const val KAYNAK_WEAR = "wear"
    const val KAYNAK_WIDGET = "widget"
    const val KAYNAK_KUTU = "qs"
    const val KAYNAK_KISAYOL = "kisayol"
    /** Öne çıkarılmış (Android 16 Live Update) vakit sayacındaki "Kıldım" (issue #282). */
    const val KAYNAK_SAYAC = "sayac"
    /**
     * Muhafız bildirimindeki "Kıldım" (issue #299): `KopruEtiketliBildirimServisi` eylemi
     * JS'i beklemeden kuyruğa yazar; expo'nun yanıt yolu (görev/dinleyici) o eylem için
     * HİÇ çalışmaz → tek işleme yolu budur.
     */
    const val KAYNAK_BILDIRIM = "bildirim"
    /**
     * Tasker / MacroDroid / Automate eklentisinin "Kıldım" eylemi (issue #278,
     * `otomasyon/OtomasyonEylemAlici`). Belirteç + güven listesi doğrulamasından sonra yazılır.
     */
    const val KAYNAK_OTOMASYON = "otomasyon"
    /**
     * Sistem asistanının (Gemini vb.) AppFunctions çağrısı (issue #94,
     * `asistan/NamazAsistanFonksiyonlari`). Çağıran `EXECUTE_APP_FUNCTIONS` iznini
     * tutan ayrıcalıklı ajandır; işaretleme yalnız kullanıcının asistanda verdiği
     * onaydan sonra (onay kimliği eşleşince) yazılır.
     */
    const val KAYNAK_ASISTAN = "asistan"
    /**
     * Eşleşik başka cihazdan (tablet ↔ telefon, cihaz ağı) gelen "Kıldım" olayı. Şifreli kanal
     * (üye anahtarı) çözüldükten SONRA JS yazar (`WearSenkronModulu.cihazdanKildimEkle`).
     */
    const val KAYNAK_CIHAZ = "cihaz"
    /** Gerçek alarm ekranındaki "Kıldım" (`alarm/MuhafizAlarmEylemleri`); iPhone aynı adı yazar. */
    const val KAYNAK_ALARM = "alarm"
    /** Rekât sayımı farzı tamamladı (cepteki telefon / bilekteki saat). */
    const val KAYNAK_REKAT_TELEFON = "rekat-telefon"
    const val KAYNAK_REKAT_SAAT = "rekat-saat"
    /** Liste üç dilde ikizdir: JS `core/kildim/kildimKaynaklari.ts`, Swift `SiriDeposu.kaynaklar`;
     *  ortak fikstür `src/test/resources/kildim-kaynaklari.json`. */
    val KAYNAKLAR = setOf(
        KAYNAK_WEAR, KAYNAK_WIDGET, KAYNAK_KUTU, KAYNAK_KISAYOL, KAYNAK_SAYAC, KAYNAK_BILDIRIM,
        KAYNAK_OTOMASYON, KAYNAK_ASISTAN, KAYNAK_CIHAZ, KAYNAK_ALARM,
        KAYNAK_REKAT_TELEFON, KAYNAK_REKAT_SAAT,
    )

    private val GECERLI_VAKITLER = setOf("imsak", "ogle", "ikindi", "aksam", "yatsi")
    private val TARIH_DESENI = Regex("""^\d{4}-\d{2}-\d{2}$""")

    fun gecerliMi(tarih: String?, vakit: String?): Boolean =
        tarih != null && vakit != null && TARIH_DESENI.matches(tarih) && vakit in GECERLI_VAKITLER

    /**
     * Öğe ekler. Geçersizse `null`; aynı kimlik zaten varsa liste AYNEN döner
     * (ilk kaynak korunur, deneme sayacı sıfırlanmaz). Bilinmeyen kaynak
     * `wear`'a düşmez, reddedilir: kaynağı uydurmak tanıyı yanıltırdı.
     */
    fun ekle(liste: List<KuyrukOgesi>, tarih: String?, vakit: String?, kaynak: String, simdiMs: Long = 0, baslangic: Long = 0): List<KuyrukOgesi>? {
        if (!gecerliMi(tarih, vakit) || kaynak !in KAYNAKLAR) return null
        val id = kildimKimligi(tarih!!, vakit!!)
        if (liste.any { it.id == id }) return liste
        return liste.filter { it.id != geriKimligi(tarih, vakit) } + KuyrukOgesi(id, tarih, vakit, kaynak, 0, simdiMs, baslangic)
    }

    fun geriKimligi(tarih: String, vakit: String): String = "geri_${kildimKimligi(tarih, vakit)}"

    /** [ekle]'nin karşıtı: bekleyen "Kıldım" düşer, geri alma kuyruğa girer (işaret telefona işlenmiş olabilir). */
    fun geriEkle(liste: List<KuyrukOgesi>, tarih: String?, vakit: String?, kaynak: String, simdiMs: Long = 0): List<KuyrukOgesi>? {
        if (!gecerliMi(tarih, vakit) || kaynak !in KAYNAKLAR) return null
        val id = geriKimligi(tarih!!, vakit!!)
        return liste.filter { it.id != id && it.id != kildimKimligi(tarih, vakit) } +
            KuyrukOgesi(id, tarih, vakit, kaynak, 0, simdiMs, geri = true)
    }

    fun tamamlandi(liste: List<KuyrukOgesi>, id: String): List<KuyrukOgesi> = liste.filter { it.id != id }

    fun basarisiz(liste: List<KuyrukOgesi>, id: String): List<KuyrukOgesi> =
        liste.mapNotNull { o ->
            if (o.id != id) o
            else {
                val deneme = o.deneme + 1
                if (deneme >= MAKS_DENEME) null else o.copy(deneme = deneme)
            }
        }

    fun bekleyenKimlikler(liste: List<KuyrukOgesi>): Set<String> = liste.map { it.id }.toSet()
}
