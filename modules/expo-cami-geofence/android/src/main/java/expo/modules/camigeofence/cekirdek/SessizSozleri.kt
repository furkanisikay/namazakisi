package expo.modules.camigeofence.cekirdek

/**
 * Telefon Namaz modundayken görünen sözler ("başlık | cümle"). Yalnız Türkçe; öbür dillerde
 * bildirim `camigeofence_govde_*` dizgeleriyle gider. Yazım kuralları `src/core/data/davetSozleri.ts` ile aynıdır.
 */
object SessizSozleri {
    val CAMIDE = listOf(
        "Telefonun sessizde | Gönlün rahat olsun. Camiden çıkınca ses geri gelir.",
        "Hoş geldin | Telefonunu susturduk, burada kimse bölmez.",
        "Dünya kapının dışında | Sen namazına bak, telefon susuyor.",
        "Burada acele yok | Telefonun sessiz, çıkınca kendisi açılır.",
        "Şimdi yalnız sen ve namazın | Gelen her şey çıkışta seni bekler.",
        "İyi ki geldin | Telefonun sustu, gönlün konuşsun.",
        "Ayakkabıyla birlikte telaşı da bırak | Telefonun çıkışa kadar sessiz.",
        "Safta yerin hazır | Telefonun ses çıkarmaz.",
        "Birazdan çıkarsın | Şimdi yalnız burada ol.",
        "Allah’ın evindesin | Telefon sustu, rahatça otur.",
        "Bir köşe bul, soluklan | Sesi biz kıstık.",
        "Halı yumuşak, ortam sakin | Telefonun da sakin.",
        "Buraya kadar yürüdün ya | Gerisi huzur. Telefon sessizde.",
        "Mesajlar kapıda bekler | Çıkarken hepsini alırsın.",
        "Omzundakini yere koy | Telefonun da susuyor.",
        "Tanıdık bir yüz var mı? | Selam ver, sonra safa geç.",
        "Bir dua da burada et | Telefon araya girmez.",
        "Kandiller yandı | Sen de içini aydınlat. Telefon sessizde.",
        "Şehrin en sakin yeri | Telefonun da uydu buraya.",
        "Vaktin varsa biraz otur | Ses çıkınca kendiliğinden açılır.",
    )

    val NAMAZDA = listOf(
        "Dünya biraz beklesin | Mesajlar da beklesin.",
        "Şimdi Rabbinin huzurundasın | Telefonun susuyor.",
        "Acele etme | Rükûna, secdene vakit ver.",
        "Sesler dışarıda kaldı | Burada kimse bölmez.",
        "Arayan bekler | Namazını sakince bitir.",
        "Bu dakikalar senin | Telefon araya girmez.",
        "Bildirimler sırada | Sen huzurdasın.",
        "Hiçbir mesaj bundan önemli değil | Hepsi sonra yerinde olur.",
        "Sakin ol, yetişecek yer yok | Telefonu biz susturduk.",
        "Kapıyı kapattık | İçeride yalnız sen ve namazın.",
        "Duayı uzat istersen | Seni bölen olmaz.",
        "Telefon sustu | Şimdi kalbini duyarsın.",
        "Her rekâtın tadını çıkar | Sıradaki iş bekler.",
        "Selamı verince hemen kalkma | Biraz otur, tesbihini çek.",
        "Dışarısı hareketli, burası sakin | Telefon da sakin.",
        "Güzelce dur namaza | Gerisini sonra düşünürsün.",
    )

    /** Aynı [anahtar] (tur kimliği) hep aynı sözü verir: bildirim yeniden çizilince söz değişmez. */
    fun sec(havuz: List<String>, anahtar: String): Pair<String, String> {
        val (baslik, cumle) = havuz[Math.floorMod(anahtar.hashCode(), havuz.size)].split(" | ")
        return baslik to cumle
    }
}
