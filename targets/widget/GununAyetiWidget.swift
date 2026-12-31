import SwiftUI
import WidgetKit

// iOS GUNUN AYETI WIDGET'I (#380 iOS ikizi). Sozlesme: `docs/ajan/gunun-ayeti.md`.
//
// Native ayet SECMEZ: JS plani (sikliga gore 7-14 gun) App Group'a yazar (`gununAyetiKaydet`), burada
// `GununAyetiKarari` (saf, `WidgetKarari.swift`) "su anki kaydi" ve zaman cizelgesini verir.
// Her plan kaydi kendi `baslangicMs`'inde (imsak; sik degisen ayette gun ici an) girdi olur; WidgetKit ayeti
// uygulama acilmadan cevirir. Plan biterse son kayit kalir.
//
// SIGMA KURALI: meal ASLA "…" ile kesilmez. Her boyut `ViewThatFits` ile adim adim iner
// (Arapca + meal → yalniz meal → kunye + "dokunun" karti). Dynamic Type acik: tum yazilar
// metin stilinden, Arapca `Font.custom(..., relativeTo:)`.
// Arapca (Amiri Quran, OFL) uzantinin Info.plist `UIAppFonts`'u ile yuklenir
// (`plugins/withNamazWidget.js`); kilit ekraninda Arapca CIZILMEZ.
// Metinler (etiket, "dokunun", kunye) yukte etkin dilde gelir; native yalniz galeri adi ve
// "yuk yok" durumu icin kucuk bir tablo tasir (yuk yazilmadan once JS metni yoktur).

enum GununAyetiSabitleri {
    /// Sayfa widget'in icerigiyle acilir; soru gorunduyse cevabiyla.
    static func acilis(_ tur: AyetWidgetTuru) -> URL? {
        URL(string: "namazakisi://gunun-ayeti?icerik=\(tur.rawValue)\(tur == .ayet ? "" : "&cevap=1")")
    }
    /// Amiri Quran'in PostScript adi (dosya `AmiriQuran-Regular.ttf`).
    static let arapcaFont = "AmiriQuran-Regular"
}

/// Yuk yokken (uygulama hic acilmadi) ve galeride gereken metinler. Ingilizce karsiliklar
/// JS sozlugunden (`sozluk/en/gununAyeti.ts > baslik, etiket`).
///
/// Duzen: dil basina bir `static let`, sira tr, en, id, de, fr, bs, ru, ms, ar, ur, es, nl, sq, hi, bn, fa, ps, ckb, ug, az, uz, kk, ky, tg, sw, ha, am, om, so, ff, yo, zh, ta, ml, th, ko, vi, pt, it, sv, uk, ro, hr, sr, el, ku, tk, tt, sd, pl, ja, gu, bg, mk, fil, te, kn, mr, pa, as, ne, si, km, he, ka, lt, mg, lg, rw, rn, ln, dag, mos, aa, mdh, ak, ceb, nqo; cevrilmemis dil
/// Ingilizcenin kopyasidir (`// ÇEVİRİ: <kod>`). `ornek*` alanlari galeri onizlemesindeki
/// 94:6'dir: meal o dilin QuranEnc mealinden BIREBIR (kesilmeden) ve kunyesiyle yazilir
/// (`docs/ajan/coklu-dil.md > Nass kurali`; dilde meal yoksa `ornekMeal` bos → yalniz Arapca).
struct GununAyetiYerelMetinleri {
    let galeriAdi: String
    let galeriAciklama: String
    let etiket: String
    let uygulamayiAcin: String
    let ornekSigmiyor: String
    let ornekAcin: String
    let ornekArapcaKaynagi: String
    let ornekMeal: String
    let ornekKisaKunye: String
    let ornekMealKaynagi: String
    let bilgiAdi: String
    let bilgiAciklama: String
    let bilgiCevap: String
    let bilgiOrnek: String
    let ikisiAdi: String
    let ikisiAciklama: String

    static let tr = GununAyetiYerelMetinleri(
        galeriAdi: "Günün ayeti",
        galeriAciklama: "Her gün imsakta değişen bir ayet ve meali.",
        etiket: "GÜNÜN AYETİ",
        uygulamayiAcin: "Günün ayetini görmek için uygulamayı açın",
        ornekSigmiyor: "Bugünün ayeti bu boyuta sığmıyor. Okumak için dokunun.",
        ornekAcin: "Açın",
        ornekArapcaKaynagi: "Arapça: Tanzil",
        ornekMeal: "Gerçekten güçlükle beraber bir kolaylık vardır.",
        ornekKisaKunye: "İnşirâh 94:6",
        ornekMealKaynagi: "Rowwad Translation Center, QuranEnc 1.0.4",
        bilgiAdi: "Bunu biliyor muydunuz?",
        bilgiAciklama: "Her gün yeni bir soru; cevabı dokununca açılır",
        bilgiCevap: "Cevabı görün",
        bilgiOrnek: "“Allâhü ekber” ne demek?",
        ikisiAdi: "Ayet ve bilgi",
        ikisiAciklama: "Her gün bir ayet, altında kısa bir soru"
    )

    static let en = GununAyetiYerelMetinleri(
        galeriAdi: "Verse of the day",
        galeriAciklama: "A verse and its translation that changes every day at Fajr.",
        etiket: "VERSE OF THE DAY",
        uygulamayiAcin: "Open the app to see the verse of the day",
        ornekSigmiyor: "Today's verse doesn't fit this size. Tap to read it.",
        ornekAcin: "Open",
        ornekArapcaKaynagi: "Arabic: Tanzil",
        ornekMeal: "Indeed, with hardship [will be] ease.",
        ornekKisaKunye: "Quran 94:6",
        ornekMealKaynagi: "Noor International Center, QuranEnc 1.1.2",
        bilgiAdi: "Did you know?",
        bilgiAciklama: "A new question every day; tap to see the answer",
        bilgiCevap: "See the answer",
        bilgiOrnek: "What does “Allahu akbar” mean?",
        ikisiAdi: "Verse and fact",
        ikisiAciklama: "A verse every day with a short question below it"
    )


    // id — Endonezce (beta); JS `sozluk/id/gununAyeti.ts`, meal 94:6 `gununAyetiHavuzu.ts` (indonesian_affairs)
    static let id = GununAyetiYerelMetinleri(
        galeriAdi: "Ayat hari ini",
        galeriAciklama: "Ayat dan terjemahannya yang berganti setiap hari saat Subuh.",
        etiket: "AYAT HARI INI",
        uygulamayiAcin: "Buka aplikasi untuk melihat ayat hari ini",
        ornekSigmiyor: "Ayat hari ini tidak muat di ukuran ini. Ketuk untuk membacanya.",
        ornekAcin: "Buka",
        ornekArapcaKaynagi: "Arab: Tanzil",
        ornekMeal: "sesungguhnya bersama kesulitan ada kemudahan.",
        ornekKisaKunye: "Al-Qur'an 94:6",
        ornekMealKaynagi: "Ministry of Religious Affairs, QuranEnc 1.0.1",
        bilgiAdi: "Tahukah Anda?",
        bilgiAciklama: "Lihat jawaban",
        bilgiCevap: "Lihat jawaban",
        bilgiOrnek: "Apa arti “Allahu akbar”?",
        ikisiAdi: "Ayat · Info",
        ikisiAciklama: "Ayat hari ini · Tahukah Anda?"
    )


    // de — Almanca (beta): JS `sozluk/de/gununAyeti.ts`; meal `gununAyetiHavuzu.ts` 94:6 (BİREBİR), künye `mealler.de`
    static let de = GununAyetiYerelMetinleri(
        galeriAdi: "Vers des Tages",
        galeriAciklama: "Ein Vers mit Übersetzung, der jeden Tag zu Fajr wechselt.",
        etiket: "VERS DES TAGES",
        uygulamayiAcin: "Öffnen Sie die App, um den Vers des Tages zu sehen",
        ornekSigmiyor: "Der heutige Vers passt nicht in diese Größe. Zum Lesen tippen.",
        ornekAcin: "Öffnen",
        ornekArapcaKaynagi: "Arabisch: Tanzil",
        ornekMeal: "gewiß, mit der Erschwernis ist Erleichterung.",
        ornekKisaKunye: "Koran 94:6",
        ornekMealKaynagi: "Frank Bubenheim, QuranEnc 1.1.4",
        bilgiAdi: "Wussten Sie schon?",
        bilgiAciklama: "Antwort anzeigen",
        bilgiCevap: "Antwort anzeigen",
        bilgiOrnek: "Was bedeutet „Allahu akbar“?",
        ikisiAdi: "Vers · Wissen",
        ikisiAciklama: "Vers des Tages · Wussten Sie schon?"
    )


    // fr
    static let fr = GununAyetiYerelMetinleri(
        galeriAdi: "Verset du jour",
        galeriAciklama: "Un verset et sa traduction, renouvelés chaque jour à l’Imsak.",
        etiket: "VERSET DU JOUR",
        uygulamayiAcin: "Ouvrez l’application pour voir le verset du jour",
        ornekSigmiyor: "Le verset du jour ne tient pas dans cette taille. Touchez pour le lire.",
        ornekAcin: "Ouvrir",
        ornekArapcaKaynagi: "Arabe : Tanzil",
        ornekMeal: "Oui, il n’est pas d’épreuve qui ne soit suivie d’une délivrance.",
        ornekKisaKunye: "Coran 94:6",
        ornekMealKaynagi: "Rachid Maach, QuranEnc 1.0.3",
        bilgiAdi: "Le saviez-vous ?",
        bilgiAciklama: "Voir la réponse",
        bilgiCevap: "Voir la réponse",
        bilgiOrnek: "Que signifie « Allahu akbar » ?",
        ikisiAdi: "Verset · Savoir",
        ikisiAciklama: "Verset du jour · Le saviez-vous ?"
    )


    // bs
    static let bs = GununAyetiYerelMetinleri(
        galeriAdi: "Ajet dana",
        galeriAciklama: "Ajet i prijevod njegovog značenja, svaki dan novi u zoru.",
        etiket: "AJET DANA",
        uygulamayiAcin: "Otvorite aplikaciju da vidite ajet dana",
        ornekSigmiyor: "Današnji ajet ne stane u ovu veličinu. Dodirnite da ga pročitate.",
        ornekAcin: "Otvorite",
        ornekArapcaKaynagi: "Arapski: Tanzil",
        ornekMeal: "zaista, s mukom je olakšanje!",
        ornekKisaKunye: "Kur'an 94:6",
        ornekMealKaynagi: "Rowwad Translation Centre, QuranEnc 2.0.4",
        bilgiAdi: "Jeste li znali?",
        bilgiAciklama: "Pogledajte odgovor",
        bilgiCevap: "Pogledajte odgovor",
        bilgiOrnek: "Šta znači „Allahu akbar“?",
        ikisiAdi: "Ajet · Znanje",
        ikisiAciklama: "Ajet dana · Jeste li znali?"
    )


    // ru
    static let ru = GununAyetiYerelMetinleri(
        galeriAdi: "Аят дня",
        galeriAciklama: "Аят и перевод его смыслов; меняется каждый день в имсак.",
        etiket: "АЯТ ДНЯ",
        uygulamayiAcin: "Откройте приложение, чтобы увидеть аят дня",
        ornekSigmiyor: "Сегодняшний аят не помещается в этот размер. Нажмите, чтобы прочитать.",
        ornekAcin: "Открыть",
        ornekArapcaKaynagi: "Арабский: Tanzil",
        ornekMeal: "Воистину, с трудностью — облегчение.",
        ornekKisaKunye: "Коран 94:6",
        ornekMealKaynagi: "Rowwad Translation Center, QuranEnc 1.0.1",
        bilgiAdi: "А вы знали?",
        bilgiAciklama: "Посмотреть ответ",
        bilgiCevap: "Посмотреть ответ",
        bilgiOrnek: "Что значит «Аллаху акбар»?",
        ikisiAdi: "Аят · Факт",
        ikisiAciklama: "Аят дня · А вы знали?"
    )


    // ms
    static let ms = GununAyetiYerelMetinleri(
        galeriAdi: "Ayat hari ini",
        galeriAciklama: "Satu ayat dan terjemahannya yang bertukar setiap hari pada waktu Subuh.",
        etiket: "AYAT HARI INI",
        uygulamayiAcin: "Buka aplikasi untuk melihat ayat hari ini",
        ornekSigmiyor: "Ayat hari ini tidak muat pada saiz ini. Ketik untuk membacanya.",
        ornekAcin: "Buka",
        ornekArapcaKaynagi: "Arab: Tanzil",
        ornekMeal: "(Sekali lagi ditegaskan): bahawa sesungguhnya tiap-tiap kesukaran disertai kemudahan.",
        ornekKisaKunye: "Al-Quran 94:6",
        ornekMealKaynagi: "Abdullah Basumayyah, QuranEnc 1.0.0",
        bilgiAdi: "Tahukah anda?",
        bilgiAciklama: "Lihat jawapan",
        bilgiCevap: "Lihat jawapan",
        bilgiOrnek: "Apakah maksud “Allahu akbar”?",
        ikisiAdi: "Ayat · Info",
        ikisiAciklama: "Ayat hari ini · Tahukah anda?"
    )


    // ar — Arapça (beta): JS `sozluk/ar/gununAyeti.ts`; Arapçada ayet YALNIZ Kur'an metnidir
    // (meal yok, sahip kararı) → `ornekMeal` ve `ornekMealKaynagi` boş, künye `kuran` + ref.
    static let ar = GununAyetiYerelMetinleri(
        galeriAdi: "آية اليوم",
        galeriAciklama: "آية من القرآن الكريم تتجدّد كل يوم عند الفجر.",
        etiket: "آية اليوم",
        uygulamayiAcin: "لعرض آية اليوم: فتح التطبيق",
        ornekSigmiyor: "آية اليوم لا تتسع في هذا الحجم. انقر لقراءتها.",
        ornekAcin: "فتح",
        ornekArapcaKaynagi: "النص القرآني: تنزيل",
        ornekMeal: "",
        ornekKisaKunye: "القرآن الكريم 94:6",
        ornekMealKaynagi: "",
        bilgiAdi: "هل كنت تعلم؟",
        bilgiAciklama: "عرض الجواب",
        bilgiCevap: "عرض الجواب",
        bilgiOrnek: "ما معنى «اَللَّهُ أَكْبَرُ»؟",
        ikisiAdi: "آية · معلومة",
        ikisiAciklama: "آية اليوم · هل كنت تعلم؟"
    )


    // ur — meal 94:6 `gununAyetiHavuzu.ts` (urdu_junagarhi)
    static let ur = GununAyetiYerelMetinleri(
        galeriAdi: "آج کی آیت",
        galeriAciklama: "ایک آیت اور اس کا ترجمہ جو ہر روز فجر کے وقت بدلتا ہے۔",
        etiket: "آج کی آیت",
        uygulamayiAcin: "آج کی آیت دیکھنے کے لیے ایپ کھولیں",
        ornekSigmiyor: "آج کی آیت اس سائز میں نہیں سماتی۔ پڑھنے کے لیے تھپتھپائیں۔",
        ornekAcin: "کھولیں",
        ornekArapcaKaynagi: "عربی: Tanzil",
        ornekMeal: "بیشک مشکل کے ساتھ آسانی ہے.",
        ornekKisaKunye: "قرآن 94:6",
        ornekMealKaynagi: "Muhammad Junagarhi، QuranEnc 1.1.3",
        bilgiAdi: "کیا آپ جانتے تھے؟",
        bilgiAciklama: "جواب دیکھیں",
        bilgiCevap: "جواب دیکھیں",
        bilgiOrnek: "”اَللَّهُ أَكْبَرُ“ کا کیا مطلب ہے؟",
        ikisiAdi: "آیت · معلومات",
        ikisiAciklama: "آج کی آیت · کیا آپ جانتے تھے؟"
    )

    // es — İspanyolca (beta); JS sozluk/es/gununAyeti; meal 94:6 gununAyetiHavuzu.ts'ten birebir (Isa Garcia, QuranEnc 1.0.2)
    static let es = GununAyetiYerelMetinleri(
        galeriAdi: "Aleya del día",
        galeriAciklama: "Una aleya y su traducción, que cambian cada día en Fajr.",
        etiket: "ALEYA DEL DÍA",
        uygulamayiAcin: "Abra la aplicación para ver la aleya del día",
        ornekSigmiyor: "La aleya de hoy no cabe en este tamaño. Toque para leerla.",
        ornekAcin: "Abrir",
        ornekArapcaKaynagi: "Árabe: Tanzil",
        ornekMeal: "Realmente, con toda dificultad viene una facilidad.",
        ornekKisaKunye: "Corán 94:6",
        ornekMealKaynagi: "Isa Garcia, QuranEnc 1.0.2",
        bilgiAdi: "¿Lo sabía?",
        bilgiAciklama: "Ver la respuesta",
        bilgiCevap: "Ver la respuesta",
        bilgiOrnek: "¿Qué significa «Allahu akbar»?",
        ikisiAdi: "Aleya · Dato",
        ikisiAciklama: "Aleya del día · ¿Lo sabía?"
    )

    // nl — meal 94:6 `gununAyetiHavuzu.ts` (dutch_center, Rowwad Translation Center)
    static let nl = GununAyetiYerelMetinleri(
        galeriAdi: "Vers van de dag",
        galeriAciklama: "Een vers met vertaling dat elke dag bij Fajr wisselt.",
        etiket: "VERS VAN DE DAG",
        uygulamayiAcin: "Open de app om het vers van de dag te zien",
        ornekSigmiyor: "Het vers van vandaag past niet in dit formaat. Tik om het te lezen.",
        ornekAcin: "Openen",
        ornekArapcaKaynagi: "Arabisch: Tanzil",
        ornekMeal: "Waarlijk, na ongemak komen er weer betere tijden.",
        ornekKisaKunye: "Koran 94:6",
        ornekMealKaynagi: "Rowwad Translation Center, QuranEnc 2.0.10",
        bilgiAdi: "Wist u dit?",
        bilgiAciklama: "Antwoord bekijken",
        bilgiCevap: "Antwoord bekijken",
        bilgiOrnek: "Wat betekent ‘Allahu akbar’?",
        ikisiAdi: "Vers · Weetje",
        ikisiAciklama: "Vers van de dag · Wist u dit?"
    )

    // sq — JS `sozluk/sq/gununAyeti.ts`; örnek meal `gununAyetiHavuzu.ts` 94:6 (albanian_nahi 1.1.0) birebir
    static let sq = GununAyetiYerelMetinleri(
        galeriAdi: "Ajeti i ditës",
        galeriAciklama: "Një ajet me përkthimin e tij, që ndryshon çdo ditë në sabah.",
        etiket: "AJETI I DITËS",
        uygulamayiAcin: "Hapni aplikacionin për të parë ajetin e ditës",
        ornekSigmiyor: "Ajeti i sotëm nuk nxë në këtë madhësi. Prekni për ta lexuar.",
        ornekAcin: "Hapni",
        ornekArapcaKaynagi: "Arabisht: Tanzil",
        ornekMeal: "Me të vërtetë, pas vështirësisë - vjen lehtësimi!",
        ornekKisaKunye: "Kur'ani 94:6",
        ornekMealKaynagi: "Hassan Nahi, QuranEnc 1.1.0",
        bilgiAdi: "A e dinit këtë?",
        bilgiAciklama: "Shihni përgjigjen",
        bilgiCevap: "Shihni përgjigjen",
        bilgiOrnek: "Çfarë do të thotë „Allahu akbar“?",
        ikisiAdi: "Ajet · Dije",
        ikisiAciklama: "Ajeti i ditës · A e dinit këtë?"
    )

    // hi — Hintçe (beta): JS `sozluk/hi/gununAyeti.ts`. `gununAyetiHavuzu.ts`'te 94:6 için Hintçe
    // (hindi_omari) meal YOK → `ornekMeal` ve `ornekMealKaynagi` boş (uydurma çeviri yok), yalnız Arapça.
    static let hi = GununAyetiYerelMetinleri(
        galeriAdi: "आज की आयत",
        galeriAciklama: "एक आयत और उसका तर्जुमा, जो हर दिन फ़ज्र के वक़्त बदलता है।",
        etiket: "आज की आयत",
        uygulamayiAcin: "आज की आयत देखने के लिए ऐप खोलें",
        ornekSigmiyor: "आज की आयत इस साइज़ में नहीं समाती। पढ़ने के लिए टैप करें।",
        ornekAcin: "खोलें",
        ornekArapcaKaynagi: "अरबी: Tanzil",
        ornekMeal: "",
        ornekKisaKunye: "क़ुरआन 94:6",
        ornekMealKaynagi: "",
        bilgiAdi: "क्या आप जानते थे?",
        bilgiAciklama: "उत्तर देखें",
        bilgiCevap: "उत्तर देखें",
        bilgiOrnek: "“Allahu akbar” का अर्थ क्या है?",
        ikisiAdi: "आयत · जानकारी",
        ikisiAciklama: "आज की आयत · क्या आप जानते थे?"
    )

    // bn — Bengalce (beta); JS `sozluk/bn/gununAyeti.ts`, meal 94:6 `gununAyetiHavuzu.ts` (bengali_zakaria, BİREBİR), künye `mealler.bn`
    static let bn = GununAyetiYerelMetinleri(
        galeriAdi: "দিনের আয়াত",
        galeriAciklama: "প্রতিদিন ফজরে বদলানো একটি আয়াত ও তার অনুবাদ।",
        etiket: "দিনের আয়াত",
        uygulamayiAcin: "দিনের আয়াত দেখতে অ্যাপ খুলুন",
        ornekSigmiyor: "আজকের আয়াত এই আকারে আঁটে না। পড়তে ট্যাপ করুন।",
        ornekAcin: "খুলুন",
        ornekArapcaKaynagi: "আরবি: Tanzil",
        ornekMeal: "নিশ্চয় কষ্টের সাথেই স্বস্তি আছে।",
        ornekKisaKunye: "কুরআন 94:6",
        ornekMealKaynagi: "Abu Bakr Zakaria, QuranEnc 1.1.1",
        bilgiAdi: "আপনি কি জানতেন?",
        bilgiAciklama: "উত্তর দেখুন",
        bilgiCevap: "উত্তর দেখুন",
        bilgiOrnek: "“Allahu akbar” অর্থ কী?",
        ikisiAdi: "আয়াত · তথ্য",
        ikisiAciklama: "দিনের আয়াত · আপনি কি জানতেন?"
    )

    // fa — meal 94:6 `gununAyetiHavuzu.ts` (persian_ih), künye `GUNUN_AYETI_KAYNAKLARI.mealler.fa`
    static let fa = GununAyetiYerelMetinleri(
        galeriAdi: "آیهٔ روز",
        galeriAciklama: "آیه‌ای همراه با ترجمه‌اش که هر روز هنگام صبح عوض می‌شود.",
        etiket: "آیهٔ روز",
        uygulamayiAcin: "برای دیدن آیهٔ روز، برنامه را باز کنید",
        ornekSigmiyor: "آیهٔ امروز در این اندازه جا نمی‌شود. برای خواندن ضربه بزنید.",
        ornekAcin: "باز کردن",
        ornekArapcaKaynagi: "عربی: Tanzil",
        ornekMeal: "[آری؛] مسلماً با [هر] دشواری، آسانی است.",
        ornekKisaKunye: "قرآن 94:6",
        ornekMealKaynagi: "Rowwad Translation Center، QuranEnc 1.1.3",
        bilgiAdi: "آیا می‌دانستید؟",
        bilgiAciklama: "دیدن پاسخ",
        bilgiCevap: "دیدن پاسخ",
        bilgiOrnek: "«اَللَّهُ أَكْبَرُ» یعنی چه؟",
        ikisiAdi: "آیه · دانستنی",
        ikisiAciklama: "آیهٔ روز · آیا می‌دانستید؟"
    )

    // ps — Peştuca (beta): meal QuranEnc `pashto_rwwad` (havuzdaki 94:6 birebir), künye mealler.ps
    static let ps = GununAyetiYerelMetinleri(
        galeriAdi: "د ورځې آیت",
        galeriAciklama: "یو آیت او د هغه ژباړه چې هره ورځ د سهار په وخت بدلېږي.",
        etiket: "د ورځې آیت",
        uygulamayiAcin: "د ورځې د آیت د لیدلو لپاره اپ پرانیزئ",
        ornekSigmiyor: "د نن آیت په دې اندازه کې نه ځایېږي. د لوستلو لپاره یې کېکاږئ.",
        ornekAcin: "پرانیزئ",
        ornekArapcaKaynagi: "عربي: Tanzil",
        ornekMeal: "بېشکه چې له سختۍ سره آساني هم شته.",
        ornekKisaKunye: "قرآن 94:6",
        ornekMealKaynagi: "Rowwad Translation Center، QuranEnc 1.0.1",
        bilgiAdi: "ایا تاسو پوهېدئ؟",
        bilgiAciklama: "ځواب وګورئ",
        bilgiCevap: "ځواب وګورئ",
        bilgiOrnek: "د «اَللَّهُ أَكْبَرُ» معنا څه ده؟",
        ikisiAdi: "آیت · معلومات",
        ikisiAciklama: "د ورځې آیت · ایا تاسو پوهېدئ؟"
    )

    // ckb — meal Muhammad Salih Bamoki (QuranEnc `kurdish_bamoki`), `gununAyetiHavuzu.ts` 94:6 birebir.
    static let ckb = GununAyetiYerelMetinleri(
        galeriAdi: "ئایەتی ڕۆژ",
        galeriAciklama: "ئایەتێک و وەرگێڕانەکەی کە ھەموو ڕۆژێک لە کاتی بەیانیدا دەگۆڕێت.",
        etiket: "ئایەتی ڕۆژ",
        uygulamayiAcin: "بۆ بینینی ئایەتی ڕۆژ ئەپەکە بکەنەوە",
        ornekSigmiyor: "ئایەتی ئەمڕۆ لەم قەبارەیەدا جێی نابێتەوە. بۆ خوێندنەوە دەستی لێ بدەن.",
        ornekAcin: "کردنەوە",
        ornekArapcaKaynagi: "عەرەبی: Tanzil",
        ornekMeal: "بێگومان لەگەڵ ھەموو تەنگانەیەکدا خۆشی وئاسانی دێت",
        ornekKisaKunye: "قورئان 94:6",
        ornekMealKaynagi: "Muhammad Salih Bamoki، QuranEnc 1.1.1",
        bilgiAdi: "ئایا ئەمەت دەزانی؟",
        bilgiAciklama: "بینینی وەڵام",
        bilgiCevap: "بینینی وەڵام",
        bilgiOrnek: "«اَللَّهُ أَكْبَرُ» واتای چییە؟",
        ikisiAdi: "ئایەت · زانیاری",
        ikisiAciklama: "ئایەتی ڕۆژ · ئایا ئەمەت دەزانی؟"
    )

    // ug — Uygurca (beta); meal `gununAyetiHavuzu.ts` 94:6 birebir, künye `mealler.ug` (uyghur_saleh 1.0.2)
    static let ug = GununAyetiYerelMetinleri(
        galeriAdi: "كۈننىڭ ئايىتى",
        galeriAciklama: "ھەر كۈنى بامداتتا ئالمىشىدىغان بىر ئايەت ۋە تەرجىمىسى.",
        etiket: "كۈننىڭ ئايىتى",
        uygulamayiAcin: "كۈننىڭ ئايىتىنى كۆرۈش ئۈچۈن ئەپنى ئېچىڭ",
        ornekSigmiyor: "بۈگۈنكى ئايەت بۇ چوڭلۇققا پاتمايدۇ. ئوقۇش ئۈچۈن چېكىڭ.",
        ornekAcin: "ئېچىڭ",
        ornekArapcaKaynagi: "ئەرەبچە: Tanzil",
        ornekMeal: "ئەلۋەتتە شۇ مۈشكۈللۈك بىلەن يەنە بىر ئاسانلىق بار.",
        ornekKisaKunye: "قۇرئان 94:6",
        ornekMealKaynagi: "Muhammad Saleh، QuranEnc 1.0.2",
        bilgiAdi: "بۇنى بىلەمسىز؟",
        bilgiAciklama: "جاۋابىنى كۆرۈڭ",
        bilgiCevap: "جاۋابىنى كۆرۈڭ",
        bilgiOrnek: "«اَللَّهُ أَكْبَرُ» نېمە دېگەن سۆز؟",
        ikisiAdi: "ئايەت · بىلىم",
        ikisiAciklama: "كۈننىڭ ئايىتى · بۇنى بىلەمسىز؟"
    )

    // az — Azerice (beta); JS `sozluk/az/gununAyeti.ts`, meal 94:6 `gununAyetiHavuzu.ts` (azeri_musayev)
    static let az = GununAyetiYerelMetinleri(
        galeriAdi: "Günün ayəsi",
        galeriAciklama: "Hər gün sübhdə dəyişən bir ayə və onun tərcüməsi.",
        etiket: "GÜNÜN AYƏSİ",
        uygulamayiAcin: "Günün ayəsini görmək üçün tətbiqi açın",
        ornekSigmiyor: "Bu günün ayəsi bu ölçüyə sığmır. Oxumaq üçün toxunun.",
        ornekAcin: "Açın",
        ornekArapcaKaynagi: "Ərəbcə: Tanzil",
        ornekMeal: "Əlbəttə ki, çətinliklə bərabər bir asanlıq vardır.",
        ornekKisaKunye: "Quran 94:6",
        ornekMealKaynagi: "Ali Khan Musayev, QuranEnc 1.0.4",
        bilgiAdi: "Bunu bilirdinizmi?",
        bilgiAciklama: "Cavaba baxın",
        bilgiCevap: "Cavaba baxın",
        bilgiOrnek: "“Allahu akbar” nə deməkdir?",
        ikisiAdi: "Ayə · Bilgi",
        ikisiAciklama: "Günün ayəsi · Bunu bilirdinizmi?"
    )

    // uz — Özbekçe (beta, LATİN); meal `gununAyetiHavuzu.ts` 94:6 (uzbek_rwwad, Kiril) kirildenLatine ile — JS `yaziyaCevir` ikizi
    static let uz = GununAyetiYerelMetinleri(
        galeriAdi: "Kun oyati",
        galeriAciklama: "Har kuni bomdodda almashadigan oyat va uning tarjimasi.",
        etiket: "KUN OYATI",
        uygulamayiAcin: "Kun oyatini koʻrish uchun ilovani oching",
        ornekSigmiyor: "Bugungi oyat bu oʻlchamga sigʻmaydi. Oʻqish uchun bosing.",
        ornekAcin: "Ochish",
        ornekArapcaKaynagi: "Arabcha: Tanzil",
        ornekMeal: "Albatta, bir qiyinchilik bilan bir osonlik bordir.",
        ornekKisaKunye: "Qurʼon 94:6",
        ornekMealKaynagi: "Rowwad Translation Center, QuranEnc 1.0.4",
        bilgiAdi: "Buni bilarmidingiz?",
        bilgiAciklama: "Javobini koʻrish",
        bilgiCevap: "Javobini koʻrish",
        bilgiOrnek: "“Allahu akbar” nima degani?",
        ikisiAdi: "Oyat · Bilim",
        ikisiAciklama: "Kun oyati · Buni bilarmidingiz?"
    )

    // kk — Kazakça (beta, Kiril): meal `gununAyetiHavuzu.ts` 94:6 birebir (kazakh_altai), künye `mealler.kk`
    static let kk = GununAyetiYerelMetinleri(
        galeriAdi: "Күннің аяты",
        galeriAciklama: "Күн сайын таң уақытында ауысатын аят және оның аудармасы.",
        etiket: "КҮННІҢ АЯТЫ",
        uygulamayiAcin: "Күннің аятын көру үшін қолданбаны ашыңыз",
        ornekSigmiyor: "Бүгінгі аят бұл өлшемге сыймайды. Оқу үшін түртіңіз.",
        ornekAcin: "Ашу",
        ornekArapcaKaynagi: "Арабша: Tanzil",
        ornekMeal: "Шын мәнінде қиыншылықпен бірге бір оңайлық бар.",
        ornekKisaKunye: "Құран 94:6",
        ornekMealKaynagi: "Khalifa Altai, QuranEnc 1.0.0",
        bilgiAdi: "Мұны білдіңіз бе?",
        bilgiAciklama: "Жауабын көру",
        bilgiCevap: "Жауабын көру",
        bilgiOrnek: "«Аллаху акбар» деген не?",
        ikisiAdi: "Аят · Білім",
        ikisiAciklama: "Күннің аяты · Мұны білдіңіз бе?"
    )

    // ky
    static let ky = GununAyetiYerelMetinleri(
        galeriAdi: "Күндүн аяты",
        galeriAciklama: "Күн сайын багымдатта алмашып турган аят жана анын котормосу.",
        etiket: "КҮНДҮН АЯТЫ",
        uygulamayiAcin: "Күндүн аятын көрүү үчүн колдонмону ачыңыз",
        ornekSigmiyor: "Бүгүнкү аят бул өлчөмгө батпайт. Окуу үчүн басыңыз.",
        ornekAcin: "Ачуу",
        ornekArapcaKaynagi: "Арабча: Tanzil",
        ornekMeal: "Албетте, кыйынчылык менен бирге жеңилдик бар.",
        ornekKisaKunye: "Куран 94:6",
        ornekMealKaynagi: "Shamsuddin Hakimov, QuranEnc 1.0.2",
        bilgiAdi: "Муну билчү белеңиз?",
        bilgiAciklama: "Жообун көрүү",
        bilgiCevap: "Жообун көрүү",
        bilgiOrnek: "«Аллаху акбар» деген эмне?",
        ikisiAdi: "Аят · Билим",
        ikisiAciklama: "Күндүн аяты · Муну билчү белеңиз?"
    )

    // tg — meal 94:6 `gununAyetiHavuzu.ts` (tajik_arifi), künye `GUNUN_AYETI_KAYNAKLARI.mealler.tg`
    static let tg = GununAyetiYerelMetinleri(
        galeriAdi: "Ояти рӯз",
        galeriAciklama: "Оят бо тарҷумааш, ки ҳар рӯз ҳангоми бомдод иваз мешавад.",
        etiket: "ОЯТИ РӮЗ",
        uygulamayiAcin: "Барои дидани ояти рӯз барномаро кушоед",
        ornekSigmiyor: "Ояти имрӯз ба ин андоза намеғунҷад. Барои хондан пахш кунед.",
        ornekAcin: "Кушодан",
        ornekArapcaKaynagi: "Арабӣ: Tanzil",
        ornekMeal: "[Оре] Мусалламан, бо [ҳар] душворӣ осонӣ аст",
        ornekKisaKunye: "Қуръон 94:6",
        ornekMealKaynagi: "Rowwad Translation Center, QuranEnc 1.0.2",
        bilgiAdi: "Оё шумо медонистед?",
        bilgiAciklama: "Ҷавобро бинед",
        bilgiCevap: "Ҷавобро бинед",
        bilgiOrnek: "«Аллаху акбар» чӣ маъно дорад?",
        ikisiAdi: "Оят · Дониш",
        ikisiAciklama: "Ояти рӯз · Оё шумо медонистед?"
    )

    // sw
    static let sw = GununAyetiYerelMetinleri(
        galeriAdi: "Aya ya siku",
        galeriAciklama: "Aya na tafsiri yake inayobadilika kila siku wakati wa Alfajiri.",
        etiket: "AYA YA SIKU",
        uygulamayiAcin: "Fungua programu ili kuona aya ya siku",
        ornekSigmiyor: "Aya ya leo haitoshei ukubwa huu. Gusa uisome.",
        ornekAcin: "Fungua",
        ornekArapcaKaynagi: "Kiarabu: Tanzil",
        ornekMeal: "Hakika pamoja na uzito upo wepesi.",
        ornekKisaKunye: "Qur’ani 94:6",
        ornekMealKaynagi: "Rowad Translation Center, QuranEnc 1.0.5",
        bilgiAdi: "Je, ulijua hili?",
        bilgiAciklama: "Angalia jibu",
        bilgiCevap: "Angalia jibu",
        bilgiOrnek: "“Allahu akbar” ina maana gani?",
        ikisiAdi: "Aya · Maarifa",
        ikisiAciklama: "Aya ya siku · Je, ulijua hili?"
    )

    // ha — meal 94:6 `gununAyetiHavuzu.ts` (hausa_gummi, birebir), künye `GUNUN_AYETI_KAYNAKLARI.mealler.ha`
    static let ha = GununAyetiYerelMetinleri(
        galeriAdi: "Ayar yau",
        galeriAciklama: "Aya da fassararta da ke canjawa kowace rana a Asuba.",
        etiket: "AYAR YAU",
        uygulamayiAcin: "Buɗe manhaja don ganin ayar yau",
        ornekSigmiyor: "Ayar yau ba ta dace da wannan girma ba. Ku taɓa don karanta ta.",
        ornekAcin: "Buɗe",
        ornekArapcaKaynagi: "Larabci: Tanzil",
        ornekMeal: "Lalle ne tãre da tsananin nan akwai wani sauƙi.",
        ornekKisaKunye: "Alƙurʼani 94:6",
        ornekMealKaynagi: "Abu Bakr Jumi, QuranEnc 1.2.2",
        bilgiAdi: "Kun san wannan?",
        bilgiAciklama: "Duba amsar",
        bilgiCevap: "Duba amsar",
        bilgiOrnek: "Me “Allahu akbar” ke nufi?",
        ikisiAdi: "Aya · Ilimi",
        ikisiAciklama: "Ayar yau · Kun san wannan?"
    )

    // am — Amharca (beta); örnek meal gununAyetiHavuzu.ts 94:6 `am` (amharic_sadiq) BİREBİR
    static let am = GununAyetiYerelMetinleri(
        galeriAdi: "የዕለቱ አንቀጽ",
        galeriAciklama: "በየቀኑ በፈጅር የሚቀየር አንቀጽ እና ትርጉሙ።",
        etiket: "የዕለቱ አንቀጽ",
        uygulamayiAcin: "የዕለቱን አንቀጽ ለማየት መተግበሪያውን ይክፈቱ",
        ornekSigmiyor: "የዛሬው አንቀጽ በዚህ መጠን አይበቃም። ለማንበብ ይንኩ።",
        ornekAcin: "ክፈት",
        ornekArapcaKaynagi: "ዓረብኛ፦ Tanzil",
        ornekMeal: "ከችግር ጋር በእርግጥ ምቾት አልለ፡፡",
        ornekKisaKunye: "ቁርኣን 94:6",
        ornekMealKaynagi: "Muhammad Sadiq፣ QuranEnc 1.1.2",
        bilgiAdi: "ይህን ያውቁ ነበር?",
        bilgiAciklama: "መልሱን ይመልከቱ",
        bilgiCevap: "መልሱን ይመልከቱ",
        bilgiOrnek: "“Allahu akbar” ምን ማለት ነው?",
        ikisiAdi: "አንቀጽ · ዕውቀት",
        ikisiAciklama: "የዕለቱ አንቀጽ · ይህን ያውቁ ነበር?"
    )

    // om — örnek meal `gununAyetiHavuzu.ts` 94:6 `om` birebir; künye `mealler.om`
    static let om = GununAyetiYerelMetinleri(
        galeriAdi: "Aayata guyyaa",
        galeriAciklama: "Aayataafi hiikkaa isaa guyyaa guyyaan Subhiitti jijjiiramu.",
        etiket: "AAYATA GUYYAA",
        uygulamayiAcin: "Aayata guyyaa arguuf appicha banaa",
        ornekSigmiyor: "Aayanni har'aa hanga kanaaf hin gahu. Dubbisuuf tuqaa.",
        ornekAcin: "Banaa",
        ornekArapcaKaynagi: "Arabaa: Tanzil",
        ornekMeal: "Dhugumatti, rakkina wajjin laafinatu jira.",
        ornekKisaKunye: "Qur'aana 94:6",
        ornekMealKaynagi: "Gali Ababor, QuranEnc 1.0.3",
        bilgiAdi: "Kana beektuu?",
        bilgiAciklama: "Deebii ilaali",
        bilgiCevap: "Deebii ilaali",
        bilgiOrnek: "“Allahu akbar” jechuun maal jechuudha?",
        ikisiAdi: "Aayata · Beekumsa",
        ikisiAciklama: "Aayata guyyaa · Kana beektuu?"
    )

    // so
    static let so = GununAyetiYerelMetinleri(
        galeriAdi: "Aayadda maanta",
        galeriAciklama: "Aayad iyo tarjumaaddeeda oo isbeddesha maalin kasta waqtiga Subax.",
        etiket: "AAYADDA MAANTA",
        uygulamayiAcin: "Fur barnaamijka si aad u aragto aayadda maanta",
        ornekSigmiyor: "Aayadda maanta kuma filna cabbirkan. Taabo si aad u akhrido.",
        ornekAcin: "Fur",
        ornekArapcaKaynagi: "Carabiga: Tanzil",
        ornekMeal: "Xaqiiq, waxaa dhibka la socda faraj.",
        ornekKisaKunye: "Qur'aan 94:6",
        ornekMealKaynagi: "Abdullah Hasan Yaqoub, QuranEnc 1.0.26",
        bilgiAdi: "Ma ogayd tan?",
        bilgiAciklama: "Arag jawaabta",
        bilgiCevap: "Arag jawaabta",
        bilgiOrnek: "“Allahu akbar” maxay ka dhigan tahay?",
        ikisiAdi: "Aayad · Aqoon",
        ikisiAciklama: "Aayadda maanta · Ma ogayd tan?"
    )

    // ff
    static let ff = GununAyetiYerelMetinleri(
        galeriAdi: "Aaya ñalawma",
        galeriAciklama: "Aaya e firo mum, waylotooɗo ñalawma kala e subaka.",
        etiket: "AAYA ÑALAWMA",
        uygulamayiAcin: "Udditee jaaɓngal ngal ngam yiyde aaya ñalawma",
        ornekSigmiyor: "Aaya hannde haanaani e ɓetol ngol. Dobee ngam janngude ɗum.",
        ornekAcin: "Udditee",
        ornekArapcaKaynagi: "Aarabeere: Tanzil",
        ornekMeal: "Pellet saɗteende kala na won'di e yaajeende.",
        ornekKisaKunye: "Alqur’aana 94:6",
        ornekMealKaynagi: "Rowwad Translation Center, QuranEnc 1.0.2",
        bilgiAdi: "Aɗa anndunoo ɗum?",
        bilgiAciklama: "Yiy jaabawol",
        bilgiCevap: "Yiy jaabawol",
        bilgiOrnek: "“Allahu akbar” ko ɗum woni maanaa mum?",
        ikisiAdi: "Aaya · Anndal",
        ikisiAciklama: "Aaya ñalawma · Aɗa anndunoo ɗum?"
    )

    // yo
    static let yo = GununAyetiYerelMetinleri(
        galeriAdi: "Āyah ti òní",
        galeriAciklama: "Āyah kan àti ìtumọ̀ rẹ̀ tí ń yí padà lójoojúmọ́ ní Subh.",
        etiket: "ĀYAH TI ÒNÍ",
        uygulamayiAcin: "Ẹ ṣí ìṣàfilọ́lẹ̀ láti rí āyah ti òní",
        ornekSigmiyor: "Āyah ti òní kò bá ìwọ̀n yìí mu. Ẹ tẹ̀ ẹ́ láti kà á.",
        ornekAcin: "Ṣí i",
        ornekArapcaKaynagi: "Lárúbáwá: Tanzil",
        ornekMeal: "Dájúdájú ìdẹ̀kùn wà lẹ́yìn ìnira sẹ́.",
        ornekKisaKunye: "Al-Ƙur’ān 94:6",
        ornekMealKaynagi: "Abu Rahimah Mikael, QuranEnc 1.0.9",
        bilgiAdi: "Ṣé ẹ mọ̀ èyí?",
        bilgiAciklama: "Wo ìdáhùn",
        bilgiCevap: "Wo ìdáhùn",
        bilgiOrnek: "Kí ni ìtumọ̀ “Allahu akbar”?",
        ikisiAdi: "Āyah · Ìmọ̀",
        ikisiAciklama: "Āyah ti òní · Ṣé ẹ mọ̀ èyí?"
    )

    // zh
    static let zh = GununAyetiYerelMetinleri(
        galeriAdi: "每日经文",
        galeriAciklama: "一节经文及其译文，每天晨礼时更换。",
        etiket: "每日经文",
        uygulamayiAcin: "打开应用以查看每日经文",
        ornekSigmiyor: "今天的经文放不下此尺寸。点按即可阅读。",
        ornekAcin: "打开",
        ornekArapcaKaynagi: "阿拉伯语: Tanzil",
        ornekMeal: "与艰难相伴的，确是容易，",
        ornekKisaKunye: "古兰经 94:6",
        ornekMealKaynagi: "Muhammad Suleiman，QuranEnc 1.0.8",
        bilgiAdi: "您知道吗？",
        bilgiAciklama: "查看答案",
        bilgiCevap: "查看答案",
        bilgiOrnek: "“Allahu akbar”是什么意思？",
        ikisiAdi: "经文 · 知识",
        ikisiAciklama: "每日经文 · 您知道吗？"
    )

    // ta (örnek meal gununAyetiHavuzu.ts 94:6 tamil_omar birebir; künye mealler.ta)
    static let ta = GununAyetiYerelMetinleri(
        galeriAdi: "இன்றைய வசனம்",
        galeriAciklama: "தினமும் ஃபஜ்ர் நேரத்தில் மாறும் ஒரு வசனமும் அதன் மொழிபெயர்ப்பும்.",
        etiket: "இன்றைய வசனம்",
        uygulamayiAcin: "இன்றைய வசனத்தைப் பார்க்க ஆப்ஸைத் திறக்கவும்",
        ornekSigmiyor: "இன்றைய வசனம் இந்த அளவில் பொருந்தவில்லை. படிக்கத் தட்டவும்.",
        ornekAcin: "திறக்க",
        ornekArapcaKaynagi: "அரபு: Tanzil",
        ornekMeal: "நிச்சயமாக சிரமத்துடன் இலகு இருக்கிறது.",
        ornekKisaKunye: "குர்ஆன் 94:6",
        ornekMealKaynagi: "Omar Sharif, QuranEnc 1.0.4",
        bilgiAdi: "இது உங்களுக்குத் தெரியுமா?",
        bilgiAciklama: "பதிலைக் காண்க",
        bilgiCevap: "பதிலைக் காண்க",
        bilgiOrnek: "“Allahu akbar” என்பதன் பொருள் என்ன?",
        ikisiAdi: "வசனம் · தகவல்",
        ikisiAciklama: "இன்றைய வசனம் · இது உங்களுக்குத் தெரியுமா?"
    )

    // ml — Malayalamca (beta): JS `sozluk/ml/gununAyeti.ts`. `gununAyetiHavuzu.ts`'te 94:6 için Malayalamca
    // (malayalam_kunhi) meal YOK → `ornekMeal` ve `ornekMealKaynagi` boş (uydurma çeviri yok), yalnız Arapça.
    static let ml = GununAyetiYerelMetinleri(
        galeriAdi: "ഇന്നത്തെ ആയത്ത്",
        galeriAciklama: "എല്ലാ ദിവസവും സുബ്‌ഹിന് മാറുന്ന ഒരു ആയത്തും അതിന്റെ പരിഭാഷയും.",
        etiket: "ഇന്നത്തെ ആയത്ത്",
        uygulamayiAcin: "ഇന്നത്തെ ആയത്ത് കാണാൻ ആപ്പ് തുറക്കുക",
        ornekSigmiyor: "ഇന്നത്തെ ആയത്ത് ഈ വലുപ്പത്തിൽ ഒതുങ്ങുന്നില്ല. വായിക്കാൻ ടാപ്പ് ചെയ്യുക.",
        ornekAcin: "തുറക്കുക",
        ornekArapcaKaynagi: "അറബി: Tanzil",
        ornekMeal: "",
        ornekKisaKunye: "ഖുർആൻ 94:6",
        ornekMealKaynagi: "",
        bilgiAdi: "ഇത് അറിയാമായിരുന്നോ?",
        bilgiAciklama: "ഉത്തരം കാണുക",
        bilgiCevap: "ഉത്തരം കാണുക",
        bilgiOrnek: "“Allahu akbar” എന്നതിന്റെ അർഥം എന്താണ്?",
        ikisiAdi: "ആയത്ത് · അറിവ്",
        ikisiAciklama: "ഇന്നത്തെ ആയത്ത് · ഇത് അറിയാമായിരുന്നോ?"
    )

    // th
    static let th = GununAyetiYerelMetinleri(
        galeriAdi: "อายะฮ์ประจำวัน",
        galeriAciklama: "อายะฮ์และคำแปลที่เปลี่ยนทุกวันตอนซุบฮ์",
        etiket: "อายะฮ์ประจำวัน",
        uygulamayiAcin: "เปิดแอปเพื่อดูอายะฮ์ประจำวัน",
        ornekSigmiyor: "อายะฮ์ของวันนี้ไม่พอดีกับขนาดนี้ แตะเพื่ออ่าน",
        ornekAcin: "เปิด",
        ornekArapcaKaynagi: "ภาษาอาหรับ: Tanzil",
        ornekMeal: "แท้จริงหลังจากหนึ่งความยากลำบากก็จะมีความง่ายหลายอย่าง",
        ornekKisaKunye: "อัลกุรอาน 94:6",
        ornekMealKaynagi: "Rowwad Translation Center, QuranEnc 1.0.1",
        bilgiAdi: "ทราบหรือไม่",
        bilgiAciklama: "ดูคำตอบ",
        bilgiCevap: "ดูคำตอบ",
        bilgiOrnek: "“Allahu akbar” แปลว่าอะไร",
        ikisiAdi: "อายะฮ์ · เกร็ดความรู้",
        ikisiAciklama: "อายะฮ์ประจำวัน · ทราบหรือไม่"
    )

    // ko
    static let ko = GununAyetiYerelMetinleri(
        galeriAdi: "오늘의 구절",
        galeriAciklama: "매일 새벽 예배 시간에 바뀌는 구절과 번역.",
        etiket: "오늘의 구절",
        uygulamayiAcin: "오늘의 구절을 보려면 앱을 여세요",
        ornekSigmiyor: "오늘의 구절이 이 크기에 맞지 않습니다. 탭하여 읽으세요.",
        ornekAcin: "열기",
        ornekArapcaKaynagi: "아랍어: Tanzil",
        ornekMeal: "실로 어려움과 함께 쉬움이 있노라.",
        ornekKisaKunye: "꾸란 94:6",
        ornekMealKaynagi: "Rowwad Translation Center, QuranEnc 1.0.11",
        bilgiAdi: "알고 계셨나요?",
        bilgiAciklama: "답 보기",
        bilgiCevap: "답 보기",
        bilgiOrnek: "“Allahu akbar”의 뜻은 무엇일까요?",
        ikisiAdi: "구절 · 상식",
        ikisiAciklama: "오늘의 구절 · 알고 계셨나요?"
    )

    // vi — meal `gununAyetiHavuzu.ts` 94:6 (vietnamese_rwwad) birebir, künye GUNUN_AYETI_KAYNAKLARI.mealler.vi
    static let vi = GununAyetiYerelMetinleri(
        galeriAdi: "Câu Kinh hôm nay",
        galeriAciklama: "Một câu Kinh kèm bản dịch, thay đổi mỗi ngày vào giờ Fajr.",
        etiket: "CÂU KINH HÔM NAY",
        uygulamayiAcin: "Mở ứng dụng để xem câu Kinh hôm nay",
        ornekSigmiyor: "Câu Kinh hôm nay không vừa kích thước này. Chạm để đọc.",
        ornekAcin: "Mở",
        ornekArapcaKaynagi: "Tiếng Ả Rập: Tanzil",
        ornekMeal: "Quả thật, đi cùng với khó khăn là sự dễ dàng.",
        ornekKisaKunye: "Qur’an 94:6",
        ornekMealKaynagi: "Rowwad Translation Center, QuranEnc 1.0.9",
        bilgiAdi: "Bạn có biết?",
        bilgiAciklama: "Xem câu trả lời",
        bilgiCevap: "Xem câu trả lời",
        bilgiOrnek: "“Allahu akbar” nghĩa là gì?",
        ikisiAdi: "Câu Kinh · Kiến thức",
        ikisiAciklama: "Câu Kinh hôm nay · Bạn có biết?"
    )

    // pt (meal portuguese_nasr birebir, Brezilya normu; değiştirilmez)
    static let pt = GununAyetiYerelMetinleri(
        galeriAdi: "Versículo do dia",
        galeriAciklama: "Um versículo e a sua tradução, que mudam todos os dias no Fajr.",
        etiket: "VERSÍCULO DO DIA",
        uygulamayiAcin: "Abra a aplicação para ver o versículo do dia",
        ornekSigmiyor: "O versículo de hoje não cabe neste tamanho. Toque para o ler.",
        ornekAcin: "Abrir",
        ornekArapcaKaynagi: "Árabe: Tanzil",
        ornekMeal: "Por certo, com a dificuldade, há facilidade!",
        ornekKisaKunye: "Alcorão 94:6",
        ornekMealKaynagi: "Helmi Nasr, QuranEnc 1.4.1",
        bilgiAdi: "Sabia disto?",
        bilgiAciklama: "Ver a resposta",
        bilgiCevap: "Ver a resposta",
        bilgiOrnek: "O que significa «Allahu akbar»?",
        ikisiAdi: "Versículo · Saber",
        ikisiAciklama: "Versículo do dia · Sabia disto?"
    )

    // it — meal 94:6 `gununAyetiHavuzu.ts` (italian_rwwad, Rowwad Translation Center) birebir
    static let it = GununAyetiYerelMetinleri(
        galeriAdi: "Versetto del giorno",
        galeriAciklama: "Un versetto e la sua traduzione, che cambiano ogni giorno al Fajr.",
        etiket: "VERSETTO DEL GIORNO",
        uygulamayiAcin: "Apra l’app per vedere il versetto del giorno",
        ornekSigmiyor: "Il versetto di oggi non entra in questa dimensione. Tocchi per leggerlo.",
        ornekAcin: "Aprire",
        ornekArapcaKaynagi: "Arabo: Tanzil",
        ornekMeal: "In verità, segue all’avversità il sollievo!",
        ornekKisaKunye: "Corano 94:6",
        ornekMealKaynagi: "Rowwad Translation Center, QuranEnc 1.0.2",
        bilgiAdi: "Lo sapeva?",
        bilgiAciklama: "Vedere la risposta",
        bilgiCevap: "Vedere la risposta",
        bilgiOrnek: "Che cosa significa «Allahu akbar»?",
        ikisiAdi: "Versetto · Curiosità",
        ikisiAciklama: "Versetto del giorno · Lo sapeva?"
    )

    // sv
    static let sv = GununAyetiYerelMetinleri(
        galeriAdi: "Dagens vers",
        galeriAciklama: "En vers med översättning som byts varje dag vid Fajr.",
        etiket: "DAGENS VERS",
        uygulamayiAcin: "Öppna appen för att se dagens vers",
        ornekSigmiyor: "Dagens vers får inte plats i den här storleken. Tryck för att läsa den.",
        ornekAcin: "Öppna",
        ornekArapcaKaynagi: "Arabiska: Tanzil",
        ornekMeal: "Ja, i varje svårighet finns lättnad.",
        ornekKisaKunye: "Koranen 94:6",
        ornekMealKaynagi: "Rowad Translation, QuranEnc 1.0.2",
        bilgiAdi: "Visste du detta?",
        bilgiAciklama: "Visa svaret",
        bilgiCevap: "Visa svaret",
        bilgiOrnek: "Vad betyder ”Allahu akbar”?",
        ikisiAdi: "Vers · Fakta",
        ikisiAciklama: "Dagens vers · Visste du detta?"
    )

    // uk
    static let uk = GununAyetiYerelMetinleri(
        galeriAdi: "Аят дня",
        galeriAciklama: "Аят і його переклад; змінюється щодня у час Фаджр.",
        etiket: "АЯТ ДНЯ",
        uygulamayiAcin: "Відкрийте застосунок, щоб побачити аят дня",
        ornekSigmiyor: "Сьогоднішній аят не вміщається в цей розмір. Торкніться, щоб прочитати.",
        ornekAcin: "Відкрити",
        ornekArapcaKaynagi: "Арабською: Tanzil",
        ornekMeal: "Воістину, після труднощів настає полегшення!",
        ornekKisaKunye: "Коран 94:6",
        ornekMealKaynagi: "Mikhailo Yakubovych, QuranEnc 1.0.2",
        bilgiAdi: "А ви знали?",
        bilgiAciklama: "Переглянути відповідь",
        bilgiCevap: "Переглянути відповідь",
        bilgiOrnek: "Що означає «Аллаху акбар»?",
        ikisiAdi: "Аят · Факт",
        ikisiAciklama: "Аят дня · А ви знали?"
    )

    // ro (meal `gununAyetiHavuzu.ts` 94:6 BİREBİR, romanian_project; virgüllü ș)
    static let ro = GununAyetiYerelMetinleri(
        galeriAdi: "Versetul zilei",
        galeriAciklama: "Un verset și traducerea lui, care se schimbă în fiecare zi la Fajr.",
        etiket: "VERSETUL ZILEI",
        uygulamayiAcin: "Deschideți aplicația ca să vedeți versetul zilei",
        ornekSigmiyor: "Versetul de azi nu încape în această dimensiune. Atingeți pentru a-l citi.",
        ornekAcin: "Deschideți",
        ornekArapcaKaynagi: "Araba: Tanzil",
        ornekMeal: "Cu adevărat, alături de greu vine și ușorul!",
        ornekKisaKunye: "Coran 94:6",
        ornekMealKaynagi: "Islam4ro.com, QuranEnc 1.0.4",
        bilgiAdi: "Știați asta?",
        bilgiAciklama: "Vedeți răspunsul",
        bilgiCevap: "Vedeți răspunsul",
        bilgiOrnek: "Ce înseamnă „Allahu akbar”?",
        ikisiAdi: "Verset · Informație",
        ikisiAciklama: "Versetul zilei · Știați asta?"
    )

    // hr
    static let hr = GununAyetiYerelMetinleri(
        galeriAdi: "Ajet dana",
        galeriAciklama: "Ajet i njegov prijevod koji se mijenja svaki dan u vrijeme sabaha.",
        etiket: "AJET DANA",
        uygulamayiAcin: "Otvorite aplikaciju da vidite ajet dana",
        ornekSigmiyor: "Današnji ajet ne stane u ovu veličinu. Dodirnite da ga pročitate.",
        ornekAcin: "Otvorite",
        ornekArapcaKaynagi: "Arapski: Tanzil",
        ornekMeal: "zaista, s mukom je olakšanje!",
        ornekKisaKunye: "Kur'an 94:6",
        ornekMealKaynagi: "Rowwad Translation Center, QuranEnc 1.0.1",
        bilgiAdi: "Jeste li znali?",
        bilgiAciklama: "Pogledajte odgovor",
        bilgiCevap: "Pogledajte odgovor",
        bilgiOrnek: "Što znači „Allahu akbar“?",
        ikisiAdi: "Ajet · Znanje",
        ikisiAciklama: "Ajet dana · Jeste li znali?"
    )

    // sr
    static let sr = GununAyetiYerelMetinleri(
        galeriAdi: "Ајет дана",
        galeriAciklama: "Ајет и превод његовог значења, сваки дан нови у зору.",
        etiket: "АЈЕТ ДАНА",
        uygulamayiAcin: "Отворите апликацију да видите ајет дана",
        ornekSigmiyor: "Данашњи ајет не стаје у ову величину. Додирните да га прочитате.",
        ornekAcin: "Отворите",
        ornekArapcaKaynagi: "Арапски: Tanzil",
        ornekMeal: "заиста, са муком је олакшање!",
        ornekKisaKunye: "Кур'ан 94:6",
        ornekMealKaynagi: "Rowwad Translation Center, QuranEnc 1.0.4",
        bilgiAdi: "Да ли сте знали?",
        bilgiAciklama: "Погледајте одговор",
        bilgiCevap: "Погледајте одговор",
        bilgiOrnek: "Шта значи „Аллаху акбар“?",
        ikisiAdi: "Ајет · Знање",
        ikisiAciklama: "Ајет дана · Да ли сте знали?"
    )

    // el
    static let el = GununAyetiYerelMetinleri(
        galeriAdi: "Εδάφιο της ημέρας",
        galeriAciklama: "Ένα εδάφιο με τη μετάφρασή του, που αλλάζει κάθε μέρα στη Φατζρ.",
        etiket: "ΕΔΑΦΙΟ ΤΗΣ ΗΜΕΡΑΣ",
        uygulamayiAcin: "Ανοίξτε την εφαρμογή για να δείτε το εδάφιο της ημέρας",
        ornekSigmiyor: "Το σημερινό εδάφιο δεν χωράει σε αυτό το μέγεθος. Πατήστε για να το διαβάσετε.",
        ornekAcin: "Άνοιγμα",
        ornekArapcaKaynagi: "Αραβικά: Tanzil",
        ornekMeal: "Πράγματι, μαζί με κάθε δυσκολία έρχεται ανακούφιση.",
        ornekKisaKunye: "Κοράνιο 94:6",
        ornekMealKaynagi: "Rowwad Translation Center, QuranEnc 1.0.2",
        bilgiAdi: "Το γνωρίζατε;",
        bilgiAciklama: "Δείτε την απάντηση",
        bilgiCevap: "Δείτε την απάντηση",
        bilgiOrnek: "Τι σημαίνει «Allahu akbar»;",
        ikisiAdi: "Εδάφιο · Γνώση",
        ikisiAciklama: "Εδάφιο της ημέρας · Το γνωρίζατε;"
    )

    // ku — Kurmancî için Latin meal yok (QuranEnc `kurmanji_ismail` Arap harfli Behdinî; sahip kararı: mealsiz)
    // → `ornekMeal` ve `ornekMealKaynagi` boş (uydurma çeviri yok), yalnız Arapça.
    static let ku = GununAyetiYerelMetinleri(
        galeriAdi: "Ayeta rojê",
        galeriAciklama: "Ayetek bi nivîsa Erebî, her roj di dema Sibê de diguhere.",
        etiket: "AYETA ROJÊ",
        uygulamayiAcin: "Ji bo dîtina ayeta rojê sepanê vekin",
        ornekSigmiyor: "Ayeta îro di vê mezinahiyê de cih nagire. Ji bo xwendinê bitikînin.",
        ornekAcin: "Vekin",
        ornekArapcaKaynagi: "Erebî: Tanzil",
        ornekMeal: "",
        ornekKisaKunye: "Quran 94:6",
        ornekMealKaynagi: "",
        bilgiAdi: "We ev dizanî?",
        bilgiAciklama: "Bersivê bibînin",
        bilgiCevap: "Bersivê bibînin",
        bilgiOrnek: "“Allahu akbar” tê çi wateyê?",
        ikisiAdi: "Ayet · Zanîn",
        ikisiAciklama: "Ayeta rojê · We ev dizanî?"
    )

    // tk — QuranEnc türkmen terjimesi ýok: ornekMeal boş → diňe arapça tekst (ar emsali)
    static let tk = GununAyetiYerelMetinleri(
        galeriAdi: "Günüň aýaty",
        galeriAciklama: "Her gün ertir wagtynda üýtgeýän Kuran aýaty.",
        etiket: "GÜNÜŇ AÝATY",
        uygulamayiAcin: "Günüň aýatyny görmek üçin programmany açyň",
        ornekSigmiyor: "Şu günki aýat bu ölçege sygmaýar. Okamak üçin basyň.",
        ornekAcin: "Açyň",
        ornekArapcaKaynagi: "Arapça: Tanzil",
        ornekMeal: "",
        ornekKisaKunye: "Kuran 94:6",
        ornekMealKaynagi: "",
        bilgiAdi: "Muny bilýärdiňizmi?",
        bilgiAciklama: "Jogabyny görüň",
        bilgiCevap: "Jogabyny görüň",
        bilgiOrnek: "“Allahu akbar” näme diýmek?",
        ikisiAdi: "Aýat · Bilgi",
        ikisiAciklama: "Günüň aýaty · Muny bilýärdiňizmi?"
    )

    // tt — Tatarca (beta): QuranEnc'te Tatarca meal YOK (sahip kararı: mealsiz dil) → `ornekMeal` ve
    // `ornekMealKaynagi` boş (uydurma çeviri yok), yalnız Arapça metin + künye.
    static let tt = GununAyetiYerelMetinleri(
        galeriAdi: "Көннең аяте",
        galeriAciklama: "Көн саен иртәнге вакытта алышына торган аять.",
        etiket: "КӨННЕҢ АЯТЕ",
        uygulamayiAcin: "Көннең аятен күрү өчен кушымтаны ачыгыз",
        ornekSigmiyor: "Бүгенге аять бу зурлыкка сыймый. Уку өчен басыгыз.",
        ornekAcin: "Ачу",
        ornekArapcaKaynagi: "Гарәпчә: Tanzil",
        ornekMeal: "",
        ornekKisaKunye: "Коръән 94:6",
        ornekMealKaynagi: "",
        bilgiAdi: "Моны белә идегезме?",
        bilgiAciklama: "Җавапны карау",
        bilgiCevap: "Җавапны карау",
        bilgiOrnek: "«Аллаху акбар» нәрсә дигән сүз?",
        ikisiAdi: "Аять · Белем",
        ikisiAciklama: "Көннең аяте · Моны белә идегезме?"
    )

    // sd (meal yok, sahip kararı 2026-11-02: yalnız Arapça metin + künye; Arapça emsali)
    static let sd = GununAyetiYerelMetinleri(
        galeriAdi: "ڏينهن جي آيت",
        galeriAciklama: "قرآن جي هڪ آيت، هر روز فجر تي نئين.",
        etiket: "ڏينهن جي آيت",
        uygulamayiAcin: "ڏينهن جي آيت ڏسڻ لاءِ ايپ کوليو",
        ornekSigmiyor: "اڄ جي آيت هن ماپ ۾ نٿي سمائجي. پڙهڻ لاءِ ٽيپ ڪريو.",
        ornekAcin: "کوليو",
        ornekArapcaKaynagi: "عربي: Tanzil",
        ornekMeal: "",
        ornekKisaKunye: "قرآن 94:6",
        ornekMealKaynagi: "",
        bilgiAdi: "ڇا توهان کي خبر هئي؟",
        bilgiAciklama: "جواب ڏسو",
        bilgiCevap: "جواب ڏسو",
        bilgiOrnek: "”اَللَّهُ أَكْبَرُ“ جو مطلب ڇا آهي؟",
        ikisiAdi: "آيت · معلومات",
        ikisiAciklama: "ڏينهن جي آيت · ڇا توهان کي خبر هئي؟"
    )

    // pl (mealsiz: yalnız Arapça metin ve künye)
    static let pl = GununAyetiYerelMetinleri(
        galeriAdi: "Werset dnia",
        galeriAciklama: "Werset Koranu po arabsku, zmieniany codziennie o Fadżr.",
        etiket: "WERSET DNIA",
        uygulamayiAcin: "Otwórz aplikację, aby zobaczyć werset dnia",
        ornekSigmiyor: "Dzisiejszy werset nie mieści się w tym rozmiarze. Dotknij, aby go przeczytać.",
        ornekAcin: "Otwórz",
        ornekArapcaKaynagi: "Tekst arabski: Tanzil",
        ornekMeal: "",
        ornekKisaKunye: "Koran 94:6",
        ornekMealKaynagi: "",
        bilgiAdi: "Czy wiedzą Państwo?",
        bilgiAciklama: "Zobacz odpowiedź",
        bilgiCevap: "Zobacz odpowiedź",
        bilgiOrnek: "Co znaczy „Allahu akbar”?",
        ikisiAdi: "Werset · Ciekawostka",
        ikisiAciklama: "Werset dnia · Czy wiedzą Państwo?"
    )

    // ja
    static let ja = GununAyetiYerelMetinleri(
        galeriAdi: "今日のアーヤ",
        galeriAciklama: "毎日ファジュルに変わる、アーヤとその訳。",
        etiket: "今日のアーヤ",
        uygulamayiAcin: "今日のアーヤを見るにはアプリを開いてください",
        ornekSigmiyor: "今日のアーヤはこのサイズに収まりません。タップして読んでください。",
        ornekAcin: "開く",
        ornekArapcaKaynagi: "アラビア語：Tanzil",
        ornekMeal: "本当に、苦と共にこそ楽あり。",
        ornekKisaKunye: "クルアーン 94:6",
        ornekMealKaynagi: "Saeed Sato、QuranEnc 1.0.13",
        bilgiAdi: "ご存じでしたか？",
        bilgiAciklama: "答えを見る",
        bilgiCevap: "答えを見る",
        bilgiOrnek: "「Allahu akbar」の意味は？",
        ikisiAdi: "アーヤ · 豆知識",
        ikisiAciklama: "今日のアーヤ · ご存じでしたか？"
    )

    // gu — Gucaratça (beta); JS `sozluk/gu/gununAyeti.ts`, meal 94:6 `gununAyetiHavuzu.ts` (gujarati_omari, BİREBİR), künye `mealler.gu`
    static let gu = GununAyetiYerelMetinleri(
        galeriAdi: "આજની આયત",
        galeriAciklama: "એક આયત અને તેનો અનુવાદ, જે દરરોજ ફજરના સમયે બદલાય છે.",
        etiket: "આજની આયત",
        uygulamayiAcin: "આજની આયત જોવા ઍપ ખોલો",
        ornekSigmiyor: "આજની આયત આ કદમાં સમાતી નથી. વાંચવા ટૅપ કરો.",
        ornekAcin: "ખોલો",
        ornekArapcaKaynagi: "અરબી: Tanzil",
        ornekMeal: "ખરેખર દરેક તંગીની સાથે સરળતા છે.",
        ornekKisaKunye: "કુરઆન 94:6",
        ornekMealKaynagi: "Rabella Al-Omari, QuranEnc 1.1.3",
        bilgiAdi: "શું તમે જાણતા હતા?",
        bilgiAciklama: "જવાબ જુઓ",
        bilgiCevap: "જવાબ જુઓ",
        bilgiOrnek: "“Allahu akbar” નો અર્થ શું છે?",
        ikisiAdi: "આયત · જાણકારી",
        ikisiAciklama: "આજની આયત · શું તમે જાણતા હતા?"
    )

    // bg
    static let bg = GununAyetiYerelMetinleri(
        galeriAdi: "Аят на деня",
        galeriAciklama: "Аят и неговият превод, които се сменят всеки ден при Зора.",
        etiket: "АЯТ НА ДЕНЯ",
        uygulamayiAcin: "Отворете приложението, за да видите аята на деня",
        ornekSigmiyor: "Днешният аят не се побира в този размер. Докоснете, за да го прочетете.",
        ornekAcin: "Отворете",
        ornekArapcaKaynagi: "Арабски: Tanzil",
        ornekMeal: "Да, наистина, след всяка трудност настъпва облекчение.",
        ornekKisaKunye: "Коран 94:6",
        ornekMealKaynagi: "Bulgarian Translation, QuranEnc 1.0.0",
        bilgiAdi: "Знаехте ли това?",
        bilgiAciklama: "Вижте отговора",
        bilgiCevap: "Вижте отговора",
        bilgiOrnek: "Какво означава „Аллаху акбар“?",
        ikisiAdi: "Аят · Знание",
        ikisiAciklama: "Аят на деня · Знаехте ли това?"
    )

    // mk
    static let mk = GununAyetiYerelMetinleri(
        galeriAdi: "Ајет на денот",
        galeriAciklama: "Ајет и превод на неговото значење, секој ден нов по сабах.",
        etiket: "АЈЕТ НА ДЕНОТ",
        uygulamayiAcin: "Отворете ја апликацијата за да го видите ајетот на денот",
        ornekSigmiyor: "Денешниот ајет не собира во оваа големина. Допрете за да го прочитате.",
        ornekAcin: "Отворете",
        ornekArapcaKaynagi: "Арапски: Tanzil",
        ornekMeal: "навистина, по секоја тешкотија доаѓа олеснување!",
        ornekKisaKunye: "Куран 94:6",
        ornekMealKaynagi: "a group of Macedonian scholars, QuranEnc 1.0.1",
        bilgiAdi: "Дали знаевте?",
        bilgiAciklama: "Погледнете го одговорот",
        bilgiCevap: "Погледнете го одговорот",
        bilgiOrnek: "Што значи „Аллаху акбар“?",
        ikisiAdi: "Ајет · Знаење",
        ikisiAciklama: "Ајет на денот · Дали знаевте?"
    )

    // fil
    static let fil = GununAyetiYerelMetinleri(
        galeriAdi: "Talata ng araw",
        galeriAciklama: "Isang talata at ang salin nito na nagbabago araw-araw sa Fajr.",
        etiket: "TALATA NG ARAW",
        uygulamayiAcin: "Buksan ang app para makita ang talata ng araw",
        ornekSigmiyor: "Hindi kasya sa laking ito ang talata ngayon. I-tap para basahin.",
        ornekAcin: "Buksan",
        ornekArapcaKaynagi: "Arabe: Tanzil",
        ornekMeal: "Tunay na kasama sa hirap ay ginhawa.",
        ornekKisaKunye: "Qur'an 94:6",
        ornekMealKaynagi: "Rowwad Translation Center, QuranEnc 1.1.4",
        bilgiAdi: "Alam ba ninyo ito?",
        bilgiAciklama: "Tingnan ang sagot",
        bilgiCevap: "Tingnan ang sagot",
        bilgiOrnek: "Ano ang kahulugan ng “Allahu akbar”?",
        ikisiAdi: "Talata · Kaalaman",
        ikisiAciklama: "Talata ng araw · Alam ba ninyo ito?"
    )

    // te — meal QuranEnc telugu_muhammad 1.0.7 (gununAyetiHavuzu.ts, 94:6 birebir)
    static let te = GununAyetiYerelMetinleri(
        galeriAdi: "ఈ రోజు ఆయత్",
        galeriAciklama: "ప్రతిరోజూ ఫజ్ర్‌లో మారే ఒక ఆయత్, దాని అనువాదం.",
        etiket: "ఈ రోజు ఆయత్",
        uygulamayiAcin: "ఈ రోజు ఆయత్‌ను చూడటానికి యాప్‌ను తెరవండి",
        ornekSigmiyor: "ఈ రోజు ఆయత్ ఈ పరిమాణంలో సరిపోదు. చదవడానికి నొక్కండి.",
        ornekAcin: "తెరవండి",
        ornekArapcaKaynagi: "అరబిక్: Tanzil",
        ornekMeal: "నిశ్చయంగా, కష్టంతో పాటు సుఖం కూడా ఉంటుంది.",
        ornekKisaKunye: "ఖుర్ఆన్ 94:6",
        ornekMealKaynagi: "Abdurrahim ibn Muhammad, QuranEnc 1.0.7",
        bilgiAdi: "ఇది మీకు తెలుసా?",
        bilgiAciklama: "జవాబు చూడండి",
        bilgiCevap: "జవాబు చూడండి",
        bilgiOrnek: "“Allahu akbar” అంటే ఏమిటి?",
        ikisiAdi: "ఆయత్ · సమాచారం",
        ikisiAciklama: "ఈ రోజు ఆయత్ · ఇది మీకు తెలుసా?"
    )

    // kn (Kannada'da büyük harf yok: etiket = galeriAdi; meal birebir `gununAyetiHavuzu.ts` 94:6 kn)
    static let kn = GununAyetiYerelMetinleri(
        galeriAdi: "ದಿನದ ವಚನ",
        galeriAciklama: "ಒಂದು ವಚನ ಮತ್ತು ಅದರ ಅರ್ಥಾನುವಾದ, ಪ್ರತಿದಿನ ಫಜ್ರ್ ಸಮಯದಲ್ಲಿ ಬದಲಾಗುತ್ತದೆ.",
        etiket: "ದಿನದ ವಚನ",
        uygulamayiAcin: "ದಿನದ ವಚನ ನೋಡಲು ಆ್ಯಪ್ ತೆರೆಯಿರಿ",
        ornekSigmiyor: "ಇಂದಿನ ವಚನ ಈ ಗಾತ್ರಕ್ಕೆ ಹೊಂದುವುದಿಲ್ಲ. ಓದಲು ಟ್ಯಾಪ್ ಮಾಡಿ.",
        ornekAcin: "ತೆರೆಯಿರಿ",
        ornekArapcaKaynagi: "ಅರೇಬಿಕ್: Tanzil",
        ornekMeal: "ನಿಶ್ಚಯವಾಗಿಯೂ ಕಷ್ಟದೊಂದಿಗೆ ಸುಲಭವಿದೆ.",
        ornekKisaKunye: "ಕುರ್‌ಆನ್ 94:6",
        ornekMealKaynagi: "Hamza Butur, QuranEnc 1.0.3",
        bilgiAdi: "ಇದು ನಿಮಗೆ ತಿಳಿದಿತ್ತೇ?",
        bilgiAciklama: "ಉತ್ತರ ನೋಡಿ",
        bilgiCevap: "ಉತ್ತರ ನೋಡಿ",
        bilgiOrnek: "“Allahu akbar” ಅರ್ಥವೇನು?",
        ikisiAdi: "ಆಯತ್ · ಮಾಹಿತಿ",
        ikisiAciklama: "ದಿನದ ವಚನ · ಇದು ನಿಮಗೆ ತಿಳಿದಿತ್ತೇ?"
    )

    // mr — meal `marathi_ansari` (gununAyetiHavuzu 94:6, birebir)
    static let mr = GununAyetiYerelMetinleri(
        galeriAdi: "आजची आयत",
        galeriAciklama: "दररोज फज्रला बदलणारी एक आयत आणि तिचे भाषांतर.",
        etiket: "आजची आयत",
        uygulamayiAcin: "आजची आयत पाहण्यासाठी ॲप उघडा",
        ornekSigmiyor: "आजची आयत या आकारात मावत नाही. वाचण्यासाठी टॅप करा.",
        ornekAcin: "उघडा",
        ornekArapcaKaynagi: "अरबी: Tanzil",
        ornekMeal: "निःसंशय, कठीणतेसह सहजता आहे.",
        ornekKisaKunye: "कुरआन 94:6",
        ornekMealKaynagi: "Muhammad Shafee‘ Ansari, QuranEnc 1.0.0",
        bilgiAdi: "तुम्हाला हे माहीत होते का?",
        bilgiAciklama: "उत्तर पाहा",
        bilgiCevap: "उत्तर पाहा",
        bilgiOrnek: "“Allahu akbar” चा अर्थ काय?",
        ikisiAdi: "आयत · माहिती",
        ikisiAciklama: "आजची आयत · तुम्हाला हे माहीत होते का?"
    )

    // pa (Şahmuki meal yok: QuranEnc `punjabi_arif` Gurmuki; yalnız Arapça metin + künye, Sindhçe emsali)
    // → `ornekMeal` ve `ornekMealKaynagi` boş (uydurma çeviri yok).
    static let pa = GununAyetiYerelMetinleri(
        galeriAdi: "اج دی آیت",
        galeriAciklama: "قرآن دی اک آیت، ہر روز فجر ویلے نویں۔",
        etiket: "اج دی آیت",
        uygulamayiAcin: "اج دی آیت ویکھن لئی ایپ کھولو",
        ornekSigmiyor: "اج دی آیت ایس سائز وچ نہیں سماندی۔ پڑھن لئی ٹیپ کرو۔",
        ornekAcin: "کھولو",
        ornekArapcaKaynagi: "عربی: Tanzil",
        ornekMeal: "",
        ornekKisaKunye: "قرآن 94:6",
        ornekMealKaynagi: "",
        bilgiAdi: "کیہ تہانوں پتا سی؟",
        bilgiAciklama: "جواب ویکھو",
        bilgiCevap: "جواب ویکھو",
        bilgiOrnek: "”اَللَّهُ أَكْبَرُ“ دا مطلب کیہ اے؟",
        ikisiAdi: "آیت · جانکاری",
        ikisiAciklama: "اج دی آیت · کیہ تہانوں پتا سی؟"
    )

    // as
    static let `as` = GununAyetiYerelMetinleri(
        galeriAdi: "আজিৰ আয়াত",
        galeriAciklama: "প্ৰতিদিনে ফজৰত সলনি হোৱা এটা আয়াত আৰু ইয়াৰ অৰ্থানুবাদ।",
        etiket: "আজিৰ আয়াত",
        uygulamayiAcin: "আজিৰ আয়াত চাবলৈ এপটো খোলক",
        ornekSigmiyor: "আজিৰ আয়াত এই আকাৰত নধৰে। পঢ়িবলৈ টিপক।",
        ornekAcin: "খোলক",
        ornekArapcaKaynagi: "আৰবী: Tanzil",
        ornekMeal: "নিশ্চয় দুখৰ লগতেই আছে সুখ।",
        ornekKisaKunye: "কোৰআন 94:6",
        ornekMealKaynagi: "Rafiqul Islam Habibur-Rahman, QuranEnc 1.0.5",
        bilgiAdi: "আপুনি জানিছিলনে?",
        bilgiAciklama: "উত্তৰ চাওক",
        bilgiCevap: "উত্তৰ চাওক",
        bilgiOrnek: "“Allahu akbar”-ৰ অৰ্থ কি?",
        ikisiAdi: "আয়াত · তথ্য",
        ikisiAciklama: "আজিৰ আয়াত · আপুনি জানিছিলনে?"
    )

    // ne — meal `gununAyetiHavuzu.ts` 94:6 birebir (nepali_central), künye `GUNUN_AYETI_KAYNAKLARI.mealler.ne`.
    static let ne = GununAyetiYerelMetinleri(
        galeriAdi: "आजको आयत",
        galeriAciklama: "हरेक दिन फज्रमा बदलिने एउटा आयत र यसको अनुवाद।",
        etiket: "आजको आयत",
        uygulamayiAcin: "आजको आयत हेर्न एप खोल्नुहोस्",
        ornekSigmiyor: "आजको आयत यो साइजमा अटाउँदैन। पढ्न ट्याप गर्नुहोस्।",
        ornekAcin: "खोल्नुहोस्",
        ornekArapcaKaynagi: "अरबी: Tanzil",
        ornekMeal: "निःसन्देह कष्टको साथ सजिलो (सरलता) छ ।",
        ornekKisaKunye: "कुरआन 94:6",
        ornekMealKaynagi: "Ahlul-Hadith Association, QuranEnc 1.0.3",
        bilgiAdi: "के तपाईंलाई थाहा थियो?",
        bilgiAciklama: "जवाफ हेर्नुहोस्",
        bilgiCevap: "जवाफ हेर्नुहोस्",
        bilgiOrnek: "“Allahu akbar” को अर्थ के हो?",
        ikisiAdi: "आयत · जानकारी",
        ikisiAciklama: "आजको आयत · के तपाईंलाई थाहा थियो?"
    )

    // si — Sinhala (beta); JS `sozluk/si/gununAyeti.ts`, meal 94:6 `gununAyetiHavuzu.ts` (sinhalese_mahir, BİREBİR), künye `mealler.si`
    static let si = GununAyetiYerelMetinleri(
        galeriAdi: "දවසේ ආයතය",
        galeriAciklama: "දිනපතා ෆජ්ර් වේලාවේ වෙනස් වන ආයතයක් සහ එහි පරිවර්තනය.",
        etiket: "දවසේ ආයතය",
        uygulamayiAcin: "දවසේ ආයතය බැලීමට යෙදුම විවෘත කරන්න",
        ornekSigmiyor: "අද ආයතය මෙම ප්‍රමාණයට නොගැළපේ. කියවීමට තට්ටු කරන්න.",
        ornekAcin: "විවෘත කරන්න",
        ornekArapcaKaynagi: "අරාබි: Tanzil",
        ornekMeal: "සැබැවින් ම දුෂ්කාරතාව සමඟ පහසුව ඇත.",
        ornekKisaKunye: "කුර්ආනය 94:6",
        ornekMealKaynagi: "Rowwad Translation Center, QuranEnc 1.0.6",
        bilgiAdi: "ඔබ මෙය දැන සිටියාද?",
        bilgiAciklama: "පිළිතුර බලන්න",
        bilgiCevap: "පිළිතුර බලන්න",
        bilgiOrnek: "“Allahu akbar” යන්නෙහි තේරුම කුමක්ද?",
        ikisiAdi: "ආයතය · දැනුම",
        ikisiAciklama: "දවසේ ආයතය · ඔබ මෙය දැන සිටියාද?"
    )

    // km
    static let km = GununAyetiYerelMetinleri(
        galeriAdi: "អាយ៉ាត់ប្រចាំថ្ងៃ",
        galeriAciklama: "អាយ៉ាត់មួយ និងការបកប្រែរបស់វា ដែលប្ដូររាល់ថ្ងៃនៅពេលស៊ូពុស។",
        etiket: "អាយ៉ាត់ប្រចាំថ្ងៃ",
        uygulamayiAcin: "បើកកម្មវិធីដើម្បីមើលអាយ៉ាត់ប្រចាំថ្ងៃ",
        ornekSigmiyor: "អាយ៉ាត់ថ្ងៃនេះមិនសមនឹងទំហំនេះទេ។ ប៉ះដើម្បីអាន។",
        ornekAcin: "បើក",
        ornekArapcaKaynagi: "អារ៉ាប់៖ Tanzil",
        ornekMeal: "ពិតប្រាកដណាស់ ទន្ទឹមនឹងការលំបាក គឺមានភាពងាយស្រួល។",
        ornekKisaKunye: "គម្ពីរគួរអាន 94:6",
        ornekMealKaynagi: "Rowwad Translation Center, QuranEnc 1.0.4",
        bilgiAdi: "តើអ្នកដឹងទេ?",
        bilgiAciklama: "មើលចម្លើយ",
        bilgiCevap: "មើលចម្លើយ",
        bilgiOrnek: "«Allahu akbar» មានន័យដូចម្ដេច?",
        ikisiAdi: "អាយ៉ាត់ · ចំណេះដឹង",
        ikisiAciklama: "អាយ៉ាត់ប្រចាំថ្ងៃ · តើអ្នកដឹងទេ?"
    )

    // he — JS `sozluk/he/gununAyeti.ts`; meal 94:6 `gununAyetiHavuzu.ts` (hebrew_darussalam, BİREBİR)
    static let he = GununAyetiYerelMetinleri(
        galeriAdi: "פסוק היום",
        galeriAciklama: "פסוק ותרגומו, מתחדש בכל יום בפג'ר.",
        etiket: "פסוק היום",
        uygulamayiAcin: "פתחו את האפליקציה כדי לראות את פסוק היום",
        ornekSigmiyor: "הפסוק של היום לא נכנס בגודל הזה. הקישו כדי לקרוא.",
        ornekAcin: "פתיחה",
        ornekArapcaKaynagi: "ערבית: Tanzil",
        ornekMeal: "אכן, לאחר המצוקה תבוא הרווחה.",
        ornekKisaKunye: "הקוראן 94:6",
        ornekMealKaynagi: "Darussalam Association, QuranEnc 1.0.3",
        bilgiAdi: "הידעתם?",
        bilgiAciklama: "הצגת התשובה",
        bilgiCevap: "הצגת התשובה",
        bilgiOrnek: "מה פירוש „Allahu akbar”?",
        ikisiAdi: "פסוק · ידע",
        ikisiAciklama: "פסוק היום · הידעתם?"
    )

    // ka — Gürcüce (beta); meal QuranEnc georgian_rwwad 1.0.7 (gununAyetiHavuzu ile aynı)
    static let ka = GununAyetiYerelMetinleri(
        galeriAdi: "დღის აიათი",
        galeriAciklama: "აიათი და მისი თარგმანი, რომელიც ყოველდღე ფაჯრის დროს იცვლება.",
        etiket: "დღის აიათი",
        uygulamayiAcin: "დღის აიათის სანახავად გახსენით აპი",
        ornekSigmiyor: "დღევანდელი აიათი ამ ზომაში არ ეტევა. შეეხეთ წასაკითხად.",
        ornekAcin: "გახსნა",
        ornekArapcaKaynagi: "არაბული: Tanzil",
        ornekMeal: "ჭეშმარიტად, სიძნელესთან ერთად მოდის სიმარტივე [შემსუბუქება].",
        ornekKisaKunye: "ყურანი 94:6",
        ornekMealKaynagi: "Georgian Translation, QuranEnc 1.0.7",
        bilgiAdi: "იცოდით ეს?",
        bilgiAciklama: "პასუხის ნახვა",
        bilgiCevap: "პასუხის ნახვა",
        bilgiOrnek: "რას ნიშნავს „Allahu akbar“?",
        ikisiAdi: "აიათი · ცოდნა",
        ikisiAciklama: "დღის აიათი · იცოდით ეს?"
    )

    // lt (meal birebir `gununAyetiHavuzu.ts` 94:6 lt; kaynak `lithuanian_rwwad` 1.0.8)
    static let lt = GununAyetiYerelMetinleri(
        galeriAdi: "Dienos ajatas",
        galeriAciklama: "Ajatas ir jo vertimas, kasdien keičiami Fajr metu.",
        etiket: "DIENOS AJATAS",
        uygulamayiAcin: "Kad pamatytumėte dienos ajatą, atidarykite programą",
        ornekSigmiyor: "Šiandienos ajatas netelpa šiame dydyje. Palieskite, kad perskaitytumėte.",
        ornekAcin: "Atidaryti",
        ornekArapcaKaynagi: "Arabiškai: Tanzil",
        ornekMeal: "Iš tiesų, su sunkumu (bus) lengvumas.",
        ornekKisaKunye: "Koranas 94:6",
        ornekMealKaynagi: "Rowwad Translation Center, QuranEnc 1.0.8",
        bilgiAdi: "Ar žinojote?",
        bilgiAciklama: "Žiūrėti atsakymą",
        bilgiCevap: "Žiūrėti atsakymą",
        bilgiOrnek: "Ką reiškia „Allahu akbar“?",
        ikisiAdi: "Ajatas · Žinios",
        ikisiAciklama: "Dienos ajatas · Ar žinojote?"
    )

    // mg (meal QuranEnc `malagasy_rwwad` 1.0.1, birebir)
    static let mg = GununAyetiYerelMetinleri(
        galeriAdi: "Andininy anio",
        galeriAciklama: "Andininy iray sy ny dikan-teniny, miova isan'andro amin'ny Fajr.",
        etiket: "ANDININY ANIO",
        uygulamayiAcin: "Sokafy ny fampiharana raha hijery ny andininy anio",
        ornekSigmiyor: "Tsy omby amin'ity habe ity ny andininy anio. Kitiho raha hamaky azy.",
        ornekAcin: "Sokafy",
        ornekArapcaKaynagi: "Arabo: Tanzil",
        ornekMeal: "Eny ! Aorian'ny fahasarotana dia ny fahamorana.",
        ornekKisaKunye: "Kor'any 94:6",
        ornekMealKaynagi: "Rowwad Translation Center, QuranEnc 1.0.1",
        bilgiAdi: "Fantatrao ve izany?",
        bilgiAciklama: "Hijery ny valiny",
        bilgiCevap: "Hijery ny valiny",
        bilgiOrnek: "Inona no dikan’ny « Allahu akbar »?",
        ikisiAdi: "Andininy · Fahalalana",
        ikisiAciklama: "Andininy anio · Fantatrao ve izany?"
    )

    static let lg = GununAyetiYerelMetinleri(
        galeriAdi: "Aaya y’olwaleero",
        galeriAciklama: "Aaya n’enkyusa yaayo, ekyuka buli lunaku ku Subuhi.",
        etiket: "AAYA Y’OLWALEERO",
        uygulamayiAcin: "Ggulawo app olabe aaya y’olwaleero",
        ornekSigmiyor: "Aaya y’olwaleero tegya mu bunene buno. Nyiga ogisome.",
        ornekAcin: "Ggulawo",
        ornekArapcaKaynagi: "Oluwarabu: Tanzil",
        ornekMeal: "Mazima ddala buli awabeera obuzibu wabaawo obwangu.",
        ornekKisaKunye: "Kulaani 94:6",
        ornekMealKaynagi: "African Development Foundation, QuranEnc 1.0.2",
        bilgiAdi: "Kino obadde okimanyi?",
        bilgiAciklama: "Laba eky’okuddamu",
        bilgiCevap: "Laba eky’okuddamu",
        bilgiOrnek: "“Allahu akbar” kitegeeza ki?",
        ikisiAdi: "Aaya · Okumanya",
        ikisiAciklama: "Aaya y’olwaleero · Kino obadde okimanyi?"
    )

    // rw
    static let rw = GununAyetiYerelMetinleri(
        galeriAdi: "Umurongo w’umunsi",
        galeriAciklama: "Umurongo wa Qur’an n’ibisobanuro byawo bihinduka buri munsi kuri Fajri.",
        etiket: "UMURONGO W’UMUNSI",
        uygulamayiAcin: "Mufungure porogaramu kugira ngo mubone umurongo w’umunsi",
        ornekSigmiyor: "Umurongo w’uyu munsi ntukwirwa muri iyi ngano. Mukande kugira ngo muwusome.",
        ornekAcin: "Gufungura",
        ornekArapcaKaynagi: "Icyarabu: Tanzil",
        ornekMeal: "Rwose, nyuma y’ingorane haza ibihe byiza.",
        ornekKisaKunye: "Qur’an 94:6",
        ornekMealKaynagi: "Rwanda Muslim Association, QuranEnc 1.0.5",
        bilgiAdi: "Mwari mubizi?",
        bilgiAciklama: "Kureba igisubizo",
        bilgiCevap: "Kureba igisubizo",
        bilgiOrnek: "“Allahu akbar” bisobanura iki?",
        ikisiAdi: "Umurongo · Ubumenyi",
        ikisiAciklama: "Umurongo w’umunsi · Mwari mubizi?"
    )

    // rn
    static let rn = GununAyetiYerelMetinleri(
        galeriAdi: "Umurongo w’umusi",
        galeriAciklama: "Umurongo n’ubusobanuro bwawo bihindurwa buri musi kuri Fajri.",
        etiket: "UMURONGO W’UMUSI",
        uygulamayiAcin: "Mwugurure porogarama kugira mubone umurongo w’umusi",
        ornekSigmiyor: "Umurongo w’uyu musi ntukwiye kuri uru rugero. Mukande kugira muwusome.",
        ornekAcin: "Mwugurure",
        ornekArapcaKaynagi: "Icarabu: Tanzil",
        ornekMeal: "Burya mu vy’ukuri, akaga n’agahengwe biragendana.",
        ornekKisaKunye: "Qor’ani 94:6",
        ornekMealKaynagi: "Yusuf Gahiti, QuranEnc 1.0.4",
        bilgiAdi: "Mwari mubizi?",
        bilgiAciklama: "Raba inyishu",
        bilgiCevap: "Raba inyishu",
        bilgiOrnek: "“Allahu akbar” bisobanura iki?",
        ikisiAdi: "Umurongo · Ubumenyi",
        ikisiAciklama: "Umurongo w’umusi · Mwari mubizi?"
    )

    // ln (meal 94:6 gununAyetiHavuzu.ts'ten birebir; künye GUNUN_AYETI_KAYNAKLARI.mealler.ln)
    static let ln = GununAyetiYerelMetinleri(
        galeriAdi: "Molɔngɔ ya mokɔlɔ",
        galeriAciklama: "Molɔngɔ mɔkɔ mpe libongoli na yango, ebongwanaka mokɔlɔ nyɔnsɔ na Fajr.",
        etiket: "MOLƆNGƆ YA MOKƆLƆ",
        uygulamayiAcin: "Bofungola aplikasiɔ mpɔ na komona molɔngɔ ya mokɔlɔ",
        ornekSigmiyor: "Molɔngɔ ya lɛlɔ ekoki na monene oyo te. Bofina mpɔ na kotanga yango.",
        ornekAcin: "Bofungola",
        ornekArapcaKaynagi: "Arabe: Tanzil",
        ornekMeal: "Ya solo, mpasi ezalaka péne ya esengo.",
        ornekKisaKunye: "Kurani 94:6",
        ornekMealKaynagi: "Mohammed Balangogo, QuranEnc 1.0.2",
        bilgiAdi: "Oyebaki yango?",
        bilgiAciklama: "Kotala eyano",
        bilgiCevap: "Kotala eyano",
        bilgiOrnek: "“Allahu akbar” elimboli nini?",
        ikisiAdi: "Molɔngɔ · Boyebi",
        ikisiAciklama: "Molɔngɔ ya mokɔlɔ · Oyebaki yango?"
    )

    // dag (ornekMeal: gununAyetiHavuzu 94:6 `dag` birebir)
    static let dag = GununAyetiYerelMetinleri(
        galeriAdi: "Dabsili aaya",
        galeriAciklama: "Aaya mini di gbinni din taɣiri dabsili kam Subaahi.",
        etiket: "DABSILI AAYA",
        uygulamayiAcin: "Yoomi ya app maa ka nya dabsili aaya",
        ornekSigmiyor: "Zuŋɔ aaya bi yɛn nya shee ŋɔ ni. Dihimi ya ka karim li.",
        ornekAcin: "Yoomi ya",
        ornekArapcaKaynagi: "Larabanchi: Tanzil",
        ornekMeal: "Achiika! Miisim be mi ni faako.",
        ornekKisaKunye: "Alkur’aani 94:6",
        ornekMealKaynagi: "Muhammad Baba Ghutubo, QuranEnc 1.0.0",
        bilgiAdi: "A daa mi ŋɔ?",
        bilgiAciklama: "Nyamma labisibu",
        bilgiCevap: "Nyamma labisibu",
        bilgiOrnek: "“Allahu akbar” gbunni nyɛla bo?",
        ikisiAdi: "Aaya · Baŋsim",
        ikisiAciklama: "Dabsili aaya · A daa mi ŋɔ?"
    )

    // mos
    static let mos = GununAyetiYerelMetinleri(
        galeriAdi: "Raarã aaya",
        galeriAciklama: "Aaya la a lebgre, sẽn teegd raar fãa Fagir wakatẽ.",
        etiket: "RAARÃ AAYA",
        uygulamayiAcin: "Pak-y aplikaasõ wã n ges raarã aayã",
        ornekSigmiyor: "Rũndã aayã pa sek ne bʋʋd-kãngã ye. Dig-y n karem-a.",
        ornekAcin: "Pak-y",
        ornekArapcaKaynagi: "Arab gʋlsgo: Tanzil",
        ornekMeal: "Ad yol-yol pʋgda keelmã",
        ornekKisaKunye: "Kʋrãana 94:6",
        ornekMealKaynagi: "Rowwad Translation Center, QuranEnc 1.0.2",
        bilgiAdi: "Y ra mii rẽ?",
        bilgiAciklama: "Ges-y leokrã",
        bilgiCevap: "Ges-y leokrã",
        bilgiOrnek: "“Allahu akbar” võor yaa bõe?",
        ikisiAdi: "Aaya · Bãngre",
        ikisiAciklama: "Raarã aaya · Y ra mii rẽ?"
    )

    // aa
    static let aa = GununAyetiYerelMetinleri(
        galeriAdi: "Ayroh aayat",
        galeriAciklama: "Ayro ayro Subcil korsitta aayat kee kay korissa.",
        etiket: "AYROH AAYAT",
        uygulamayiAcin: "Ayroh aayat ublaanamkeh app faka",
        ornekSigmiyor: "Asaakuh aayat ama caddol ma gexxa. Ikriyaanamah xagisa.",
        ornekAcin: "Faka",
        ornekArapcaKaynagi: "Qarab: Tanzil",
        ornekMeal: "Diggah gibdaabinâ luk xabca tan.",
        ornekKisaKunye: "Qhuraan 94:6",
        ornekMealKaynagi: "Mahmoud Abdulqader Hamza, QuranEnc 1.0.1",
        bilgiAdi: "Tah taaxigee?",
        bilgiAciklama: "Gacsa wagit",
        bilgiCevap: "Gacsa wagit",
        bilgiOrnek: "“Allahu akbar” macaay?",
        ikisiAdi: "Aayat · Ixxiga",
        ikisiAciklama: "Ayroh aayat · Tah taaxigee?"
    )

    // mdh
    static let mdh = GununAyetiYerelMetinleri(
        galeriAdi: "Ayat nu gay",
        galeriAciklama: "Isa a ayat endu su salin nin a pedilisan uman gay sa Subuh.",
        etiket: "AYAT NU GAY",
        uygulamayiAcin: "Bukatan su app para mailay su ayat nu gay",
        ornekSigmiyor: "Di masulud su ayat nu gay sa kadakel ini. I-tap para basaen.",
        ornekAcin: "Bukatan",
        ornekArapcaKaynagi: "Arab: Tanzil",
        ornekMeal: "Saben-sabenal na makasaleta kanu malegen su malemu.",
        ornekKisaKunye: "Qur'an 94:6",
        ornekMealKaynagi: "Rowwad Translation Center, QuranEnc 1.0.4",
        bilgiAdi: "Katawan nengka i?",
        bilgiAciklama: "Ilay su sawal",
        bilgiCevap: "Ilay su sawal",
        bilgiOrnek: "Ngin i ma’na nu “Allahu akbar”?",
        ikisiAdi: "Ayat · Katawan",
        ikisiAciklama: "Ayat nu gay · Katawan nengka i?"
    )

    static let ak = GununAyetiYerelMetinleri(
        galeriAdi: "Ɛnnɛ Aaya",
        galeriAciklama: "Aaya ne ne nkyerɛaseɛ a ɛsesa da biara wɔ Fajr.",
        etiket: "ƐNNƐ AAYA",
        uygulamayiAcin: "Bue app no na hwɛ Ɛnnɛ Aaya",
        ornekSigmiyor: "Ɛnnɛ Aaya no mfata saa kɛseɛ yi. Mia so na kenkan.",
        ornekAcin: "Bue",
        ornekArapcaKaynagi: "Arabeke: Tanzil",
        ornekMeal: "Nokorɛ sɛ, ahokyerɛ akyi ahotɔ na ɛwɔ hɔ.",
        ornekKisaKunye: "Qur’aan 94:6",
        ornekMealKaynagi: "Harun Ismail, QuranEnc 1.0.3",
        bilgiAdi: "Na wunim eyi?",
        bilgiAciklama: "Hwɛ mmuaeɛ no",
        bilgiCevap: "Hwɛ mmuaeɛ no",
        bilgiOrnek: "“Allahu akbar” ase ne sɛn?",
        ikisiAdi: "Aaya · Nimdeɛ",
        ikisiAciklama: "Ɛnnɛ Aaya · Na wunim eyi?"
    )

    static let ceb = GununAyetiYerelMetinleri(
        galeriAdi: "Bersikulo sa adlaw",
        galeriAciklama: "Usa ka bersikulo ug ang hubad niini nga mausab matag adlaw sa Fajr.",
        etiket: "BERSIKULO SA ADLAW",
        uygulamayiAcin: "Ablihi ang app aron makita ang bersikulo sa adlaw",
        ornekSigmiyor: "Dili mohaom niining gidak-on ang bersikulo karon. I-tap aron basahon.",
        ornekAcin: "Ablihi",
        ornekArapcaKaynagi: "Arabiko: Tanzil",
        ornekMeal: "Sa pagkatinuod uban sa matag kalisdanan moabut ang kasayon (kaharuhay).",
        ornekKisaKunye: "Qur'an 94:6",
        ornekMealKaynagi: "Rowwad Translation Center, QuranEnc 1.1.3",
        bilgiAdi: "Nahibalo ba ka niini?",
        bilgiAciklama: "Tan-awa ang tubag",
        bilgiCevap: "Tan-awa ang tubag",
        bilgiOrnek: "Unsa ang kahulogan sa “Allahu akbar”?",
        ikisiAdi: "Bersikulo · Kahibalo",
        ikisiAciklama: "Bersikulo sa adlaw · Nahibalo ba ka niini?"
    )

    static let nqo = GununAyetiYerelMetinleri(
        galeriAdi: "ߓߌ߬ ߊߦߊ",
        galeriAciklama: "ߊߦߊ ߣߌ߫ ߊ߬ ߓߊߦߍߟߍߡߊ߲ߠߌ ߡߌ߲߬ ߓߍ߫ ߦߍߟߍߡߊ ߟߏ߲ ߏ߬ ߟߏ߲ ߖߍߡߎߙߍ߲ ߣߊ߬.",
        etiket: "ߓߌ߬ ߊߦߊ",
        uygulamayiAcin: "ߔߏߙߏߜߊߙߊߡߎ ߘߊߦߟߍ߬ ߞߊ߬ ߓߌ߬ ߊߦߊ ߟߊߖߍ",
        ornekSigmiyor: "ߓߌ߬ ߊߦߊ ߕߍ߫ ߛߋ߫ ߣߌ߲߬ ߓߏ߲߬ߧߊ߬ ߟߊ߫. ߊߟߎ߫ ߦߋ߫ ߊ߬ ߘߌߜߌ ߞߊ߬ ߊ߬ ߞߊߟߊ߲.",
        ornekAcin: "ߊ߬ ߘߊߦߟߍ߬",
        ornekArapcaKaynagi: "ߊߙߊߓߎߞߊ߲: Tanzil",
        ornekMeal: "ߣߐ߰ߦߊ ߦߋ߫ ߜߟߍ߬ߦߊ ߟߋ߫ ߝߍ߬ ߝߊ߯ߛߌ߫",
        ornekKisaKunye: "ߞߎ߬ߙߊ߬ߣߊ 94:6",
        ornekMealKaynagi: "Baba Mamadi߸ QuranEnc 1.0.5",
        bilgiAdi: "ߌ ߕߘߍ߬ ߣߌ߲߬ ߟߐ߲߫ ߓߊ߬؟",
        bilgiAciklama: "ߖߋ߬ߓߌ ߦߋ߫",
        bilgiCevap: "ߖߋ߬ߓߌ ߦߋ߫",
        bilgiOrnek: "«Allahu akbar» ߞߘߐ ߦߋ߫ ߡߎ߲߬ ߘߌ߫؟",
        ikisiAdi: "ߊߦߊ · ߟߐ߲ߠߌ߲",
        ikisiAciklama: "ߓߌ߬ ߊߦߊ · ߌ ߕߘߍ߬ ߣߌ߲߬ ߟߐ߲߫ ߓߊ߬؟"
    )

    static let tablo: [String: GununAyetiYerelMetinleri] = [
        "tr": tr, "en": en, "id": id, "de": de, "fr": fr, "bs": bs, "ru": ru, "ms": ms,
        "ar": ar, "ur": ur, "es": es, "nl": nl, "sq": sq, "hi": hi, "bn": bn,
        "fa": fa, "ps": ps, "ckb": ckb, "ug": ug,
        "az": az, "uz": uz, "kk": kk, "ky": ky, "tg": tg,
        "sw": sw, "ha": ha, "am": am, "om": om, "so": so, "ff": ff, "yo": yo,
        "zh": zh, "ta": ta, "ml": ml, "th": th, "ko": ko, "vi": vi,
        "pt": pt, "it": it, "sv": sv, "uk": uk, "ro": ro, "hr": hr, "sr": sr, "el": el,
        "ku": ku, "tk": tk, "tt": tt, "sd": sd, "pl": pl, "ja": ja, "gu": gu, "bg": bg, "mk": mk,
        "fil": fil, "te": te, "kn": kn, "mr": mr, "pa": pa, "as": `as`, "ne": ne, "si": si, "km": km,
        "he": he, "ka": ka, "lt": lt, "mg": mg, "lg": lg, "rw": rw, "rn": rn, "ln": ln, "dag": dag, "mos": mos, "aa": aa, "mdh": mdh, "ak": ak, "ceb": ceb, "nqo": nqo,
    ]

    static var simdiki: GununAyetiYerelMetinleri {
        tablo[WidgetMetin.dil] ?? tr
    }
}

struct AyetWidgetGirdisi: TimelineEntry {
    let date: Date
    let tur: AyetWidgetTuru
    /// nil → JS henuz yuk yazmadi.
    let metin: GununAyetiMetinleri?
    let kayit: GununAyetiKaydi?
    /// Yukun dili (`tr`, `en`…); tarih satiri bu dilde bicimlenir.
    let dil: String

    static func bos(_ tarih: Date, tur: AyetWidgetTuru) -> AyetWidgetGirdisi {
        AyetWidgetGirdisi(date: tarih, tur: tur, metin: nil, kayit: nil, dil: WidgetMetin.dil)
    }

    /// Galeri / yer tutucu: havuzdaki 94:6 (Tanzil + QuranEnc, birebir) ve tekbirin sorusu.
    static func ornek(_ tarih: Date, tur: AyetWidgetTuru) -> AyetWidgetGirdisi {
        let y = GununAyetiYerelMetinleri.simdiki
        let metin = GununAyetiMetinleri(
            etiket: y.etiket,
            sigmiyor: y.ornekSigmiyor,
            acin: y.ornekAcin,
            arapcaKaynagi: y.ornekArapcaKaynagi,
            bilgiEtiketi: y.bilgiAdi,
            bilgiIpucu: y.bilgiCevap
        )
        let kayit = GununAyetiKaydi(
            gun: SiriDeposu.bugunIso(tarih),
            baslangicMs: SiriDeposu.simdiMs(tarih),
            ref: "94:6",
            ar: "إِنَّ مَعَ ٱلْعُسْرِ يُسْرًا",
            meal: y.ornekMeal.isEmpty ? nil : y.ornekMeal,
            kisaKunye: y.ornekKisaKunye,
            mealKaynagi: y.ornekMealKaynagi,
            kutuSoru: y.bilgiOrnek
        )
        return AyetWidgetGirdisi(
            date: tarih, tur: tur, metin: GununAyetiKarari.widgetMetni(tur, metin: metin),
            kayit: GununAyetiKarari.widgetKaydi(kayit, tur: tur, metin: metin), dil: WidgetMetin.dil
        )
    }
}

struct GununAyetiSaglayici: TimelineProvider {
    let tur: AyetWidgetTuru

    func placeholder(in context: Context) -> AyetWidgetGirdisi {
        .ornek(Date(), tur: tur)
    }

    func getSnapshot(in context: Context, completion: @escaping (AyetWidgetGirdisi) -> Void) {
        let gercek = zamanCizelgesi(simdi: Date()).girdiler.first
        // Galeride veri yoksa ornek; varsa kullanicinin bugunku ayeti.
        if context.isPreview, gercek?.kayit == nil {
            completion(.ornek(Date(), tur: tur))
            return
        }
        completion(gercek ?? .bos(Date(), tur: tur))
    }

    /// `.atEnd`: son girdiden (cizelgenin sonu) sonra sistem yeniden ister. Plan bittiyse
    /// (gelecek girdi yok) `.never` — tek girdili `.atEnd` bos yere yeniden yukleme dongusu
    /// kurardi; JS her yazimda bu turu zaten tazeler.
    func getTimeline(in context: Context, completion: @escaping (Timeline<AyetWidgetGirdisi>) -> Void) {
        let sonuc = zamanCizelgesi(simdi: Date())
        completion(Timeline(entries: sonuc.girdiler, policy: sonuc.gelecekVar ? .atEnd : .never))
    }

    func zamanCizelgesi(simdi: Date) -> (girdiler: [AyetWidgetGirdisi], gelecekVar: Bool) {
        guard let yuk = SiriDeposu.varsayilan.gununAyeti() else { return ([.bos(simdi, tur: tur)], false) }
        let liste = GununAyetiKarari.girdiler(yuk.plan, simdiMs: SiriDeposu.simdiMs(simdi))
        guard !liste.isEmpty else { return ([.bos(simdi, tur: tur)], false) }
        let girdiler = liste.map {
            AyetWidgetGirdisi(
                date: VakitSaglayici.tarih($0.ms), tur: tur, metin: GununAyetiKarari.widgetMetni(tur, metin: yuk.metin),
                kayit: GununAyetiKarari.widgetKaydi($0.kayit, tur: tur, metin: yuk.metin), dil: yuk.dil
            )
        }
        return (girdiler, liste.count > 1)
    }
}

private func ayetWidgeti(_ tur: AyetWidgetTuru, ad: String, aciklama: String, aileler: [WidgetFamily]) -> some WidgetConfiguration {
    StaticConfiguration(kind: tur.kind, provider: GununAyetiSaglayici(tur: tur)) { girdi in
        GununAyetiGorunumu(girdi: girdi)
            .nkoVarsayilanYaziTipi()
    }
    .configurationDisplayName(ad)
    .description(aciklama)
    .supportedFamilies(aileler)
}

struct GununAyetiWidget: Widget {
    var body: some WidgetConfiguration {
        let m = GununAyetiYerelMetinleri.simdiki
        return ayetWidgeti(.ayet, ad: m.galeriAdi, aciklama: m.galeriAciklama, aileler: [.systemSmall, .systemMedium, .systemLarge, .accessoryRectangular])
    }
}

/// "Bunu biliyor muydunuz?": yalniz soru; cevap dokununca uygulamada acilir.
struct GununBilgisiWidget: Widget {
    var body: some WidgetConfiguration {
        let m = GununAyetiYerelMetinleri.simdiki
        return ayetWidgeti(.bilgi, ad: m.bilgiAdi, aciklama: m.bilgiAciklama, aileler: [.systemSmall, .systemMedium, .accessoryRectangular])
    }
}

/// Ayet, altinda bilginin sorusu. Kucuk boy ve kilit ekrani yok: ikisi birden sigmaz.
struct AyetVeBilgiWidget: Widget {
    var body: some WidgetConfiguration {
        let m = GununAyetiYerelMetinleri.simdiki
        return ayetWidgeti(.ikisi, ad: m.ikisiAdi, aciklama: m.ikisiAciklama, aileler: [.systemMedium, .systemLarge])
    }
}

struct GununAyetiGorunumu: View {
    let girdi: AyetWidgetGirdisi
    @Environment(\.widgetFamily) private var aile

    var body: some View {
        icerik
            .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
            .widgetURL(GununAyetiSabitleri.acilis(girdi.tur))
            .widgetArkaplani(aile)
    }

    @ViewBuilder private var icerik: some View {
        if let kayit = girdi.kayit, let metin = girdi.metin {
            Group {
                switch aile {
                case .accessoryRectangular: KilitAyetGorunumu(kayit: kayit, metin: metin)
                case .systemLarge: BuyukAyetGorunumu(kayit: kayit, metin: metin, dil: girdi.dil)
                default: AyetGorunumu(kayit: kayit, metin: metin, buyuk: aile == .systemMedium)
                }
            }
            // Ekran okuyucu: tek oge, meal (yoksa Arapca) + tam kunye (Android contentDescription ikizi).
            .accessibilityElement(children: .ignore)
            .accessibilityLabel(AyetErisim.etiket(kayit, metin: metin))
        } else {
            AyetYokGorunumu(aksesuar: aile == .accessoryRectangular, tur: girdi.tur)
        }
    }
}

enum AyetErisim {
    static func etiket(_ kayit: GununAyetiKaydi, metin: GununAyetiMetinleri) -> String {
        let govde = GununAyetiKarari.widgetGovdesi(kayit)
        let kunye = GununAyetiKarari.kunyeSatiri(kayit, metin: metin, arapcaVar: kayit.meal == nil)
        return [govde, kunye, kayit.ek?.soru].compactMap { $0 }.joined(separator: " ")
    }
}

// MARK: - Ortak parcalar

private struct AyetEtiketi: View {
    let metin: String
    var body: some View {
        HStack(spacing: 4) {
            Image(systemName: "book.closed.fill")
            Text(metin)
                .lineLimit(1)
                .minimumScaleFactor(0.7)
        }
        .font(YaziTipi.stil(.caption2).weight(.semibold))
        .foregroundStyle(WidgetSabitleri.yesil)
        .widgetAccentable()
        .accessibilityAddTraits(.isHeader)
    }
}

/// Meal: serif, KESILMEZ (yuksekligi tam; sigmazsa `ViewThatFits` sonraki adayi secer).
private struct MealMetni: View {
    let meal: String
    let stil: Font.TextStyle
    var body: some View {
        // Meal ve kunye secilen rakamla (Arapcada "arab" → Dogu Arap); Arapca ayet (Tanzil)
        // birebir kalir.
        Text(WidgetMetin.rakam(meal))
            // Ge'ez, Tamil, Malayalam, Tay, Korece ve Cince meal sistem tasariminda (serif tasarimda bu yazilar yok).
            .font(YaziTipi.stil(stil, tasarim: GununAyetiKarari.mealSerifMi(meal) ? .serif : .default))
            .foregroundStyle(.primary)
            .fixedSize(horizontal: false, vertical: true)
    }
}

/// Arapca: Tanzil Uthmani, Amiri Quran, sag-sol, ortali. KESILMEZ.
private struct ArapcaMetin: View {
    let ar: String
    let boyut: CGFloat
    var body: some View {
        Text(ar)
            .font(.custom(GununAyetiSabitleri.arapcaFont, size: boyut, relativeTo: .title2))
            .multilineTextAlignment(.center)
            .lineSpacing(4)
            .environment(\.layoutDirection, .rightToLeft)
            .frame(maxWidth: .infinity)
            .fixedSize(horizontal: false, vertical: true)
    }
}

private struct KunyeSatiri: View {
    let metin: String
    var body: some View {
        Text(WidgetMetin.rakam(metin))
            .font(YaziTipi.stil(.caption2))
            .foregroundStyle(.secondary)
            .fixedSize(horizontal: false, vertical: true)
    }
}

/// "Ikisi": ayetin altindaki bilginin sorusu; cevap dokununca acilir. Sigmazsa duser, ayet kalir.
private struct EkSorusu: View {
    let ek: BilgiEki?
    var body: some View {
        if let ek {
            Text(WidgetMetin.rakam(ek.soru))
                .font(YaziTipi.stil(.caption))
                .foregroundStyle(WidgetSabitleri.yesil)
                .fixedSize(horizontal: false, vertical: true)
        }
    }
}

/// Son adim: ayet sigmiyor → kisa kunye + "Okumak için dokunun." (Android "dokunun" karti).
private struct SigmiyorKarti: View {
    let kayit: GununAyetiKaydi
    let metin: GununAyetiMetinleri
    var body: some View {
        VStack(alignment: .leading, spacing: 6) {
            AyetEtiketi(metin: metin.etiket)
            Text(WidgetMetin.rakam(kayit.kisaKunye))
                .font(YaziTipi.stil(.headline, tasarim: GununAyetiKarari.mealSerifMi(kayit.kisaKunye) ? .serif : .default))
                .lineLimit(2)
                .minimumScaleFactor(0.7)
            // Bilgide kunyenin yerinde zaten "Cevabi gorun" yazar.
            if kayit.soru == nil {
                Text(metin.sigmiyor)
                    .font(YaziTipi.stil(.caption))
                    .foregroundStyle(.secondary)
                    .minimumScaleFactor(0.6)
            }
        }
    }
}

/// Bilgi: soru kutunun ortasinda, iri; "Cevabi gorun" altta (Android widget'i gibi). Uzun soru
/// sigmazsa `ViewThatFits` meal duzenine iner.
private struct SoruDuzeni: View {
    let soru: String
    let stil: Font.TextStyle
    let kayit: GununAyetiKaydi
    let metin: GununAyetiMetinleri
    var body: some View {
        VStack(alignment: .leading, spacing: 6) {
            AyetEtiketi(metin: metin.etiket)
            Spacer(minLength: 0)
            MealMetni(meal: soru, stil: stil)
            Spacer(minLength: 0)
            KunyeSatiri(metin: GununAyetiKarari.kunyeSatiri(kayit, metin: metin, arapcaVar: false))
        }
    }
}

// MARK: - Ana ekran kucuk / orta: meal + kunye (Arapca yalniz meal yoksa)

private struct AyetGorunumu: View {
    let kayit: GununAyetiKaydi
    let metin: GununAyetiMetinleri
    /// Orta boy: daha buyuk meal stili.
    let buyuk: Bool

    var body: some View {
        ViewThatFits(in: .vertical) {
            if let meal = kayit.meal {
                if kayit.soru != nil { SoruDuzeni(soru: meal, stil: buyuk ? .title3 : .headline, kayit: kayit, metin: metin) }
                // "Ikisi": soru dusmeden once meal kuculur (kutunun adi iki icerigi de vaat ediyor).
                if kayit.ek != nil {
                    mealli(meal, ek: kayit.ek)
                    mealli(meal, ek: kayit.ek, stil: .subheadline)
                    mealli(meal, ek: kayit.ek, stil: .footnote)
                }
                mealli(meal, ek: nil)
                if !buyuk {
                    // Kucukte etiket yer yerse: etiketsiz meal + kunye.
                    VStack(alignment: .leading, spacing: 4) {
                        MealMetni(meal: meal, stil: .footnote)
                        KunyeSatiri(metin: GununAyetiKarari.kunyeSatiri(kayit, metin: metin, arapcaVar: false))
                    }
                    // Orta uzunlukta ayet "sigmiyor" kartina dusmesin.
                    VStack(alignment: .leading, spacing: 2) {
                        MealMetni(meal: meal, stil: .caption2)
                        KunyeSatiri(metin: GununAyetiKarari.kunyeSatiri(kayit, metin: metin, arapcaVar: false))
                    }
                }
            } else {
                VStack(alignment: .leading, spacing: 6) {
                    AyetEtiketi(metin: metin.etiket)
                    ArapcaMetin(ar: kayit.ar, boyut: buyuk ? 22 : 18)
                    KunyeSatiri(metin: GununAyetiKarari.kunyeSatiri(kayit, metin: metin, arapcaVar: true))
                }
            }
            SigmiyorKarti(kayit: kayit, metin: metin)
        }
    }

    private func mealli(_ meal: String, ek: BilgiEki?, stil: Font.TextStyle? = nil) -> some View {
        VStack(alignment: .leading, spacing: stil == nil ? 6 : 4) {
            AyetEtiketi(metin: metin.etiket)
            MealMetni(meal: meal, stil: stil ?? (buyuk ? .body : .subheadline))
            KunyeSatiri(metin: GununAyetiKarari.kunyeSatiri(kayit, metin: metin, arapcaVar: false))
            EkSorusu(ek: ek)
        }
    }
}

// MARK: - Ana ekran buyuk: tarih + Arapca + meal + kunye

private struct BuyukAyetGorunumu: View {
    let kayit: GununAyetiKaydi
    let metin: GununAyetiMetinleri
    let dil: String

    var body: some View {
        ViewThatFits(in: .vertical) {
            // "Ikisi": once soruyla birlikte sigan duzen, yoksa yalniz ayet.
            if kayit.ek != nil {
                duzen(arapca: true, ek: kayit.ek)
                duzen(arapca: true, ek: kayit.ek, arapcaBoyu: 19)
                if kayit.meal != nil { duzen(arapca: false, ek: kayit.ek) }
            }
            // 1) Tam: Arapca + meal.
            duzen(arapca: true, ek: nil)
            // 2) Arapca sigmiyor: yalniz meal (Android 4x2 kurali).
            if kayit.meal != nil { duzen(arapca: false, ek: nil) }
            // 3) Hicbiri sigmiyor: "dokunun" karti.
            SigmiyorKarti(kayit: kayit, metin: metin)
        }
    }

    private func duzen(arapca: Bool, ek: BilgiEki?, arapcaBoyu: CGFloat = 24) -> some View {
        VStack(alignment: .leading, spacing: 10) {
            baslik
            if arapca { ArapcaMetin(ar: kayit.ar, boyut: arapcaBoyu) }
            if let meal = kayit.meal { MealMetni(meal: meal, stil: .body) }
            KunyeSatiri(metin: GununAyetiKarari.kunyeSatiri(kayit, metin: metin, arapcaVar: arapca))
            EkSorusu(ek: ek)
        }
    }

    private var baslik: some View {
        HStack(alignment: .firstTextBaseline, spacing: 8) {
            AyetEtiketi(metin: metin.etiket)
            Spacer(minLength: 4)
            if let tarih = AyetTarihi.metin(kayit.gun, dil: dil) {
                Text(tarih)
                    .font(YaziTipi.stil(.caption2))
                    .foregroundStyle(.secondary)
                    .lineLimit(1)
                    .minimumScaleFactor(0.7)
            }
        }
    }
}

/// Namaz gununun tarihi ("24 Ekim Cumartesi" / "Saturday, October 24"), yukun dilinde.
enum AyetTarihi {
    static func metin(_ gun: String, dil: String) -> String? {
        let parcalar = gun.split(separator: "-").compactMap { Int($0) }
        guard parcalar.count == 3 else { return nil }
        var takvim = Calendar(identifier: .gregorian)
        takvim.timeZone = .current
        guard let tarih = takvim.date(from: DateComponents(year: parcalar[0], month: parcalar[1], day: parcalar[2], hour: 12)) else {
            return nil
        }
        let f = DateFormatter()
        f.calendar = takvim
        f.timeZone = .current
        // Yukun dili (yalniz native tabloda olan diller degil): ay/gun adlari sistemden.
        // Yerel rakamli dilde (ar, bn) rakam sistemi acikca verilir (ciplak "ar"/"bn" yerel rakam
        // yazar, Bati secen de).
        f.locale = Locale(identifier: RakamSistemi.yerelAyarKimligi(dil: dil, kayitli: WidgetMetin.rakamKaydi)
            ?? (dil.isEmpty ? ArayuzDili.varsayilan : dil))
        f.setLocalizedDateFormatFromTemplate("EEEEdMMMM")
        return f.string(from: tarih)
    }
}

// MARK: - Kilit ekrani dikdortgen: tek renk, Arapca YOK

private struct KilitAyetGorunumu: View {
    let kayit: GununAyetiKaydi
    let metin: GununAyetiMetinleri

    var body: some View {
        ViewThatFits(in: .vertical) {
            if let meal = kayit.meal {
                VStack(alignment: .leading, spacing: 1) {
                    Text(metin.etiket)
                        .font(YaziTipi.stil(.caption2).weight(.semibold))
                        .widgetAccentable()
                    Text(WidgetMetin.rakam(meal))
                        .font(YaziTipi.stil(.footnote))
                        .fixedSize(horizontal: false, vertical: true)
                }
                Text(WidgetMetin.rakam(meal))
                    .font(YaziTipi.stil(.footnote))
                    .fixedSize(horizontal: false, vertical: true)
            }
            // Meal sigmiyor (ya da meal yok): kisa kunye; dokununca sayfa acilir.
            VStack(alignment: .leading, spacing: 1) {
                Text(metin.etiket)
                    .font(YaziTipi.stil(.caption2).weight(.semibold))
                    .lineLimit(1)
                    .minimumScaleFactor(0.7)
                    .widgetAccentable()
                Text(WidgetMetin.rakam(kayit.kisaKunye))
                    .font(YaziTipi.stil(.headline))
                    .lineLimit(1)
                    .minimumScaleFactor(0.7)
            }
        }
    }
}

// MARK: - Yuk yok

private struct AyetYokGorunumu: View {
    let aksesuar: Bool
    let tur: AyetWidgetTuru
    var body: some View {
        let m = GununAyetiYerelMetinleri.simdiki
        let etiket = tur == .bilgi ? m.bilgiAdi : m.etiket
        VStack(alignment: .leading, spacing: aksesuar ? 1 : 6) {
            if aksesuar {
                Text(etiket)
                    .font(YaziTipi.stil(.caption2).weight(.semibold))
                    .widgetAccentable()
            } else {
                AyetEtiketi(metin: etiket)
            }
            // "Gunun ayetini gormek icin acin" bilgide yanlis olur: yalniz "Cevabi gorun".
            Text(tur == .bilgi ? m.bilgiCevap : m.uygulamayiAcin)
                .font(YaziTipi.stil(aksesuar ? .footnote : .caption))
                .foregroundStyle(.secondary)
                .minimumScaleFactor(0.7)
        }
    }
}
