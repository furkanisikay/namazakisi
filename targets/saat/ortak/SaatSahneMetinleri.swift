import Foundation

/**
 * SAHNE METINLERI (Apple Watch) — SAF (yalniz Foundation).
 *
 * Wear OS'taki ceviriler BIREBIR (`strings.xml > tesbihat_geri_al, tile_sonra,
 * komplikasyon_kerahat, gurub_namaza_dur, ilerleme_komplikasyon_adi` ve `SaatDili.giriseUzun`): iki
 * saatte ayni cumle okunur. Biri degisirse digeri de degisir.
 */
public struct SaatSahneMetinleri: Equatable {
    public let geriAl: String
    /// "{sure} sonra"
    public let sonra: String
    public let kerahat: String
    public let gurubNamaza: String
    /// "Akşama" — `SaatSabitleri.vakitler` sirasiyla
    let girise: [String]
    /// Kadran yuvasinin secicideki adi
    public let ilerleme: String

    init(_ geriAl: String, _ sonra: String, _ kerahat: String, _ gurubNamaza: String, _ girise: [String], _ ilerleme: String) {
        self.geriAl = geriAl
        self.sonra = sonra
        self.kerahat = kerahat
        self.gurubNamaza = gurubNamaza
        self.girise = girise
        self.ilerleme = ilerleme
    }

    /// - Parameter vakit: KAYIT kodu (`imsak`...)
    public func girise(_ vakit: String) -> String {
        guard let i = SaatSabitleri.vakitler.firstIndex(of: vakit), i < girise.count else { return "" }
        return girise[i]
    }

    public static func dil(_ kod: String?) -> SaatSahneMetinleri {
        tablo[ArayuzDili.coz(kod)] ?? tablo[ArayuzDili.varsayilan]!
    }

    static let tablo: [String: SaatSahneMetinleri] = [
        "tr": .init("Geri al", "{sure} sonra", "Kerahat", "Güneş batmadan namaza dur", ["Sabaha", "Güneşe", "Öğleye", "İkindiye", "Akşama", "Yatsıya"], "Günlük ilerleme"),
        "en": .init("Undo", "in {sure}", "Makruh", "Pray before the sun sets", ["Fajr in", "Sunrise in", "Dhuhr in", "Asr in", "Maghrib in", "Isha in"], "Daily progress"),
        "id": .init("Batalkan", "dalam {sure}", "Makruh", "Tunaikan salat sebelum matahari terbenam", ["Subuh dalam", "Terbit dalam", "Dzuhur dalam", "Ashar dalam", "Maghrib dalam", "Isya dalam"], "Kemajuan harian"),
        "de": .init("Rückgängig", "in {sure}", "Makruh", "Beten Sie, bevor die Sonne untergeht", ["Fajr in", "Sonnenaufgang in", "Dhuhr in", "Asr in", "Maghrib in", "Isha in"], "Tagesfortschritt"),
        "fr": .init("Annuler", "dans {sure}", "Makrouh", "Priez avant le coucher du soleil", ["Fajr dans", "Lever du soleil dans", "Dhuhr dans", "Asr dans", "Maghrib dans", "Isha dans"], "Progression du jour"),
        "bs": .init("Poništite", "za {sure}", "Mekruh", "Stanite na namaz prije zalaska sunca", ["Sabah za", "Izlazak sunca za", "Podne za", "Ikindija za", "Akšam za", "Jacija za"], "Dnevni napredak"),
        "ru": .init("Отменить", "через {sure}", "Макрух", "Встаньте на намаз до заката", ["Фаджр через", "Восход через", "Зухр через", "Аср через", "Магриб через", "Иша через"], "Прогресс дня"),
        "ms": .init("Batalkan", "dalam {sure}", "Makruh", "Dirikan solat sebelum matahari terbenam", ["Subuh dalam", "Syuruk dalam", "Zohor dalam", "Asar dalam", "Maghrib dalam", "Isyak dalam"], "Kemajuan harian"),
        "ar": .init("تراجع", "بعد {sure}", "كراهة", "القيام إلى الصلاة قبل غروب الشمس", ["الفجر بعد", "الشروق بعد", "الظهر بعد", "العصر بعد", "المغرب بعد", "العشاء بعد"], "تقدّم اليوم"),
        "ur": .init("واپس لیں", "{sure} میں", "مکروہ", "سورج ڈوبنے سے پہلے نماز کے لیے کھڑے ہو جائیں", ["فجر تک", "طلوعِ آفتاب تک", "ظہر تک", "عصر تک", "مغرب تک", "عشاء تک"], "روزانہ کی پیش رفت"),
        "es": .init("Deshacer", "en {sure}", "Makruh", "Rece antes de la puesta del sol", ["Fajr en", "Salida del sol en", "Dhuhr en", "Asr en", "Maghrib en", "Isha en"], "Progreso del día"),
        "nl": .init("Ongedaan maken", "over {sure}", "Makruh", "Bid voordat de zon ondergaat", ["Fajr over", "Zonsopkomst over", "Dhuhr over", "Asr over", "Maghrib over", "Isha over"], "Dagvoortgang"),
        "sq": .init("Zhbëje", "pas {sure}", "Mekruh", "Ngrihuni për namaz para se të perëndojë dielli", ["Sabahu hyn pas", "Lindja e Diellit hyn pas", "Dreka hyn pas", "Ikindia hyn pas", "Akshami hyn pas", "Jacia hyn pas"], "Përparimi i ditës"),
        "hi": .init("वापस लें", "{sure} में", "मकरूह", "सूरज डूबने से पहले नमाज़ के लिए खड़े हो जाएं", ["फ़ज्र तक", "सूर्योदय तक", "ज़ुहर तक", "अस्र तक", "मग़रिब तक", "इशा तक"], "रोज़ाना की प्रगति"),
        "bn": .init("ফিরিয়ে নিন", "{sure} পর", "মাকরূহ", "সূর্য ডোবার আগে নামাজে দাঁড়ান", ["ফজর পর্যন্ত", "সূর্যোদয় পর্যন্ত", "যোহর পর্যন্ত", "আসর পর্যন্ত", "মাগরিব পর্যন্ত", "ইশা পর্যন্ত"], "দৈনিক অগ্রগতি"),
        "fa": .init("لغو", "{sure} دیگر", "مکروه", "پیش از غروب آفتاب به نماز بایست", ["تا صبح", "تا طلوع آفتاب", "تا ظهر", "تا عصر", "تا مغرب", "تا عشا"], "پیشرفت روزانه"),
        "ps": .init("بېرته یې واخلئ", "{sure} وروسته", "مکروه", "د لمر له لوېدو مخکې لمانځه ته ودرېږه", ["سهار ته", "لمر ختل ته", "ماسپښین ته", "مازدیګر ته", "ماښام ته", "ماسخوتن ته"], "ورځنی پرمختګ"),
        "ckb": .init("گەڕاندنەوە", "دوای {sure}", "مەکروھ", "پێش ئاوابوونی خۆر ھەستە بۆ نوێژ", ["ماوە بۆ بەیانی", "ماوە بۆ خۆرھەڵاتن", "ماوە بۆ نیوەڕۆ", "ماوە بۆ عەسر", "ماوە بۆ ئێوارە", "ماوە بۆ خەوتنان"], "پێشکەوتنی ڕۆژانە"),
        "ug": .init("ئەسلىگە قايتۇرۇش", "{sure} دىن كېيىن", "مەكرۇھ", "قۇياش پېتىشتىن بۇرۇن نامازغا تۇر", ["بامدات ۋاقتىغا", "قۇياش چىقىش ۋاقتىغا", "پېشىن ۋاقتىغا", "ئەسىر ۋاقتىغا", "شام ۋاقتىغا", "خۇپتەن ۋاقتىغا"], "كۈندىلىك ئىلگىرىلەش"),
        "az": .init("Geri al", "{sure} sonra", "Məkruh", "Günəş batmadan namaza dur", ["Sübhə", "Günəşə", "Zöhrə", "Əsrə", "Məğribə", "İşaya"], "Gündəlik irəliləyiş"),
        "uz": .init("Bekor qilish", "{sure} keyin", "Makruh", "Қуёш ботмасдан намозга тур", ["Bomdodgacha", "Quyoshgacha", "Peshingacha", "Asrgacha", "Shomgacha", "Xuftongacha"], "Kunlik rivojlanish"),
        "kk": .init("Кері қайтару", "{sure} кейін", "Мәкрүһ", "Күн батпай тұрып намазға тұр", ["Таңға", "Күн шығуына", "Бесінге", "Екінтіге", "Ақшамға", "Құптанға"], "Күндік барыс"),
        "ky": .init("Кайтаруу", "{sure} кийин", "Макрух", "Күн батканча намазга тур", ["Багымдат убактысына", "Күн чыгыш убактысына", "Бешим убактысына", "Аср убактысына", "Шам убактысына", "Куптан убактысына"], "Күнүмдүк жетишкендик"),
        "tg": .init("Бекор кардан", "баъд аз {sure}", "Макрӯҳ", "Пеш аз ғуруби офтоб ба намоз биист", ["то Бомдод", "то Тулӯъ", "то Пешин", "то Аср", "то Шом", "то Хуфтан"], "Пешрафти рӯз"),
        "sw": .init("Tendua", "baada ya {sure}", "Makruhu", "Simamisha Swala kabla jua halijazama", ["Hadi Alfajiri", "Hadi Macheo", "Hadi Adhuhuri", "Hadi Alasiri", "Hadi Magharibi", "Hadi Isha"], "Maendeleo ya siku"),
        "ha": .init("Mayar", "cikin {sure}", "Makaruhi", "Ka tsayar da salla kafin rana ta faɗi", ["Zuwa Asuba", "Zuwa Fitowar Rana", "Zuwa Azahar", "Zuwa Laʼasar", "Zuwa Magariba", "Zuwa Isha"], "Ci gaban yau"),
        "am": .init("ቀልብስ", "ከ{sure} በኋላ", "ክልከላ", "ፀሐይ ከመግባቷ በፊት ለሶላት ቁም", ["ፈጅር እስኪገባ", "ፀሐይ መውጣት እስኪገባ", "ዙህር እስኪገባ", "አስር እስኪገባ", "መግሪብ እስኪገባ", "ኢሻ እስኪገባ"], "ዕለታዊ እድገት"),
        "om": .init("Deebisaa", "{sure} booda", "Jibbamaa", "Osoo aduun hin lixin salaataaf dhaabadhu", ["Hanga Subhiitti", "Hanga Baha aduutti", "Hanga Zuhriitti", "Hanga Asriitti", "Hanga Maghribatti", "Hanga Ishaa'iitti"], "Guddina guyyaa"),
        "so": .init("Ka noqo", "{sure} kadib", "Makruuh", "Salaadda oog intaan qorraxdu dhicin", ["Subax wuxuu galayaa", "Qorrax soo bax wuxuu galayaa", "Duhur wuxuu galayaa", "Casar wuxuu galayaa", "Maghrib wuxuu galayaa", "Cishe wuxuu galayaa"], "Horumarka maalinlaha ah"),
        "ff": .init("Firtee", "caggal {sure}", "Makruuhu", "Ñiiɓu juulde hade naange mutude", ["Haa Subaka", "Haa Puɗal naange", "Haa Fanaa", "Haa Alansaraa", "Haa Futuroo", "Haa Geeƴe"], "Ɓeydoral ñalawma"),
        "yo": .init("Dá a padà", "lẹ́yìn {sure}", "Makrūh", "Dúró kírun kí òòrùn tó wọ̀", ["Subh lẹ́yìn", "Yíyọ òòrùn lẹ́yìn", "Ṭḥuhr lẹ́yìn", "‘Asr lẹ́yìn", "Mọgrib lẹ́yìn", "‘Iṣā’ lẹ́yìn"], "Ìtẹ̀síwájú ojoojúmọ́"),
        "zh": .init("撤销", "{sure}后", "禁拜时间", "日落前起身礼拜", ["距晨礼", "距日出", "距晌礼", "距晡礼", "距昏礼", "距宵礼"], "每日进度"),
        "ta": .init("செயல்தவிர்", "{sure} கழித்து", "மக்ரூஹ்", "சூரியன் மறையும் முன் தொழுகைக்கு நில்லுங்கள்", ["ஃபஜ்ர் வரை", "சூரிய உதயம் வரை", "லுஹர் வரை", "அஸர் வரை", "மஃரிப் வரை", "இஷா வரை"], "தினசரி முன்னேற்றம்"),
        "ml": .init("പഴയപടിയാക്കുക", "{sure} കഴിഞ്ഞ്", "കറാഹത്ത്", "സൂര്യൻ അസ്തമിക്കും മുമ്പ് നമസ്കരിക്കുക", ["സുബ്‌ഹ് വരെ", "സൂര്യോദയം വരെ", "ളുഹർ വരെ", "അസ്ർ വരെ", "മഗ്‌രിബ് വരെ", "ഇശാ വരെ"], "ദൈനംദിന പുരോഗതി"),
        "th": .init("เลิกทำ", "ในอีก {sure}", "มักรูฮ์", "จงละหมาดก่อนดวงอาทิตย์ตก", ["ซุบฮ์ในอีก", "ซูรูกในอีก", "ดุฮ์ริในอีก", "อัสร์ในอีก", "มักริบในอีก", "อีซาในอีก"], "ความก้าวหน้ารายวัน"),
        "ko": .init("실행 취소", "{sure} 후", "삼가는 시간", "해가 지기 전에 예배하러 일어서세요", ["새벽 예배까지", "일출 예배까지", "정오 예배까지", "오후 예배까지", "저녁 예배까지", "밤 예배까지"], "하루 진행 상황"),
        "vi": .init("Hoàn tác", "sau {sure}", "Giờ cấm", "Hãy hành lễ trước khi mặt trời lặn", ["Đến Fajr", "Đến Mặt trời mọc", "Đến Zhuhr", "Đến ‘Asr", "Đến Maghrib", "Đến ‘Isha’"], "Tiến độ trong ngày"),
        "pt": .init("Anular", "dentro de {sure}", "Proibido", "Reze antes do pôr do sol", ["Fajr em", "Nascer do Sol em", "Zuhr em", "Assr em", "Magrib em", "Ishá em"], "Progresso do dia"),
        "it": .init("Annullare", "tra {sure}", "Makruh", "Si alzi per la preghiera prima del tramonto", ["Fajr tra", "Sorgere del sole tra", "Zuhr tra", "Asr tra", "Maghrib tra", "Isha tra"], "Progressi del giorno"),
        "sv": .init("Ångra", "om {sure}", "Makruh", "Förrätta bönen innan solen går ner", ["Fajr om", "Soluppgång om", "Dhuhr om", "Asr om", "Maghrib om", "Isha om"], "Dagens framsteg"),
        "uk": .init("Скасувати", "через {sure}", "Небажано", "Станьте до молитви до заходу сонця", ["Фаджр через", "Схід сонця через", "Зугр через", "Аср через", "Магріб через", "Іша через"], "Прогрес дня"),
        "ro": .init("Anulați", "în {sure}", "Makruh", "Rugați-vă înainte de apusul soarelui", ["Până la Fajr", "Până la Răsărit", "Până la Dhuhr", "Până la Asr", "Până la Maghrib", "Până la Ișa"], "Progres zilnic"),
        "hr": .init("Poništi", "za {sure}", "Mekruh", "Ustanite na namaz prije zalaska Sunca", ["Sabah za", "Izlazak Sunca za", "Podne za", "Ikindija za", "Akšam za", "Jacija za"], "Dnevni napredak"),
        "sr": .init("Поништи", "за {sure}", "Мекрух", "Станите на намаз пре заласка сунца", ["Сабах за", "Излазак сунца за", "Подне за", "Икиндија за", "Акшам за", "Јација за"], "Дневни напредак"),
        "el": .init("Αναίρεση", "σε {sure}", "Αποδοκ.", "Προσευχηθείτε πριν δύσει ο ήλιος", ["Φατζρ σε", "Ανατολή ηλίου σε", "Δουχρ σε", "‘Ασρ σε", "Μάγριμπ σε", "‘Ισά’ σε"], "Ημερήσια πρόοδος"),
        "ku": .init("Vegerînin", "piştî {sure}", "Mekrûh", "Berî rojavabûnê rabe nimêjê", ["Heta Sibe", "Heta Rojhilat", "Heta Nîvro", "Heta Esir", "Heta Êvar", "Heta Eşa"], "Pêşketina rojane"),
        "tk": .init("Yzyna al", "{sure} soň", "Mekruh", "Gün ýaşmanka namaza dur", ["Ertire", "Gün dogşuna", "Öýlä", "Ikindä", "Agşama", "Ýassa"], "Gündelik ösüş"),
        "tt": .init("Кире кайтару", "{sure} соң", "Мәкруһ", "Кояш батканчы намазга бас", ["Иртәнгегә", "Кояш чыгуга", "Өйләгә", "Икендегә", "Ахшамга", "Ястүгә"], "Көнлек алгарыш"),
        "sd": .init("واپس ڪريو", "{sure} ۾", "مڪروه", "سج لهڻ کان اڳ نماز لاءِ بيهو", ["فجر تائين", "سج اڀرڻ تائين", "ظهر تائين", "عصر تائين", "مغرب تائين", "عشاء تائين"], "روزاني ترقي"),
        "pl": .init("Cofnij", "za {sure}", "Niezalecany", "Stań do modlitwy przed zachodem słońca", ["Fadżr za", "Wschód słońca za", "Zuhr za", "Asr za", "Maghrib za", "Isza za"], "Postęp dnia"),
        "ja": .init("元に戻す", "{sure}後", "禁じられた時間", "日没前に礼拝に立ってください", ["ファジュルまで", "日の出まで", "ズフルまで", "アスルまで", "マグリブまで", "イシャーまで"], "今日の進捗"),
        "gu": .init("પાછું લો", "{sure} પછી", "મકરૂહ", "સૂર્ય આથમે તે પહેલાં નમાઝ માટે ઊભા થાઓ", ["ફજર સુધી", "સૂર્યોદય સુધી", "ઝોહર સુધી", "અસર સુધી", "મગરિબ સુધી", "ઈશા સુધી"], "રોજની પ્રગતિ"),
        "bg": .init("Отмяна", "след {sure}", "Нежелано", "Застанете за намаз преди залеза", ["Зора след", "Изгрев след", "Обяд след", "Следобяд след", "Залез след", "Нощ след"], "Дневен напредък"),
        "mk": .init("Поништете", "за {sure}", "Мекрух", "Станете на намаз пред зајдисонце", ["Сабах за", "Изгрејсонце за", "Пладне за", "Икиндија за", "Акшам за", "Јација за"], "Дневен напредок"),
        "fil": .init("I-undo", "sa loob ng {sure}", "Makruh", "Magdasal bago lumubog ang araw", ["Fajr sa loob ng", "Pagsikat ng araw sa loob ng", "Dhuhr sa loob ng", "Asr sa loob ng", "Maghrib sa loob ng", "Isha sa loob ng"], "Pang-araw-araw na pag-unlad"),
        "te": .init("రద్దు చేయండి", "{sure} తర్వాత", "మక్రూహ్", "సూర్యుడు అస్తమించే ముందు నమాజ్‌కు నిలబడండి", ["ఫజ్ర్ వరకు", "సూర్యోదయం వరకు", "జుహ్ర్ వరకు", "అస్ర్ వరకు", "మగ్రిబ్ వరకు", "ఇషా వరకు"], "రోజువారీ పురోగతి"),
        "kn": .init("ರದ್ದುಗೊಳಿಸಿ", "{sure} ನಂತರ", "ಮಕ್ರೂಹ್", "ಸೂರ್ಯ ಮುಳುಗುವ ಮೊದಲು ನಮಾಝಿಗೆ ನಿಲ್ಲಿರಿ", ["ಫಜ್ರ್ ವರೆಗೆ", "ಸೂರ್ಯೋದಯ ವರೆಗೆ", "ಝುಹರ್ ವರೆಗೆ", "ಅಸರ್ ವರೆಗೆ", "ಮಗ್ರಿಬ್ ವರೆಗೆ", "ಇಶಾ ವರೆಗೆ"], "ದೈನಂದಿನ ಪ್ರಗತಿ"),
        "mr": .init("पूर्ववत करा", "{sure} नंतर", "मकरूह", "सूर्य मावळण्यापूर्वी नमाजसाठी उभे राहा", ["फज्र पर्यंत", "सूर्योदय पर्यंत", "जोहर पर्यंत", "असर पर्यंत", "मगरिब पर्यंत", "इशा पर्यंत"], "दैनंदिन प्रगती"),
        "pa": .init("واپس لوو", "{sure} وچ", "مکروہ", "سورج ڈُبن توں پہلاں نماز لئی کھڑے ہو جاؤ", ["فجر تک", "طلوعِ آفتاب تک", "ظہر تک", "عصر تک", "مغرب تک", "عشاء تک"], "روزانہ پیش رفت"),
        "as": .init("আনডু কৰক", "{sure} পিছত", "মাকৰূহ", "সূৰ্য ডুব যোৱাৰ আগতে নামাজত থিয় হওক", ["ফজৰলৈ", "সূৰ্যোদয়লৈ", "জোহৰলৈ", "আছৰলৈ", "মাগৰিবলৈ", "ঈশ্বালৈ"], "দৈনিক অগ্ৰগতি"),
        "ne": .init("अन्डू", "{sure} पछि", "मकरुह", "सूर्यास्त हुनुअघि नमाजमा उभिनुहोस्", ["फज्रसम्म", "सूर्योदयसम्म", "जुहरसम्म", "अस्रसम्म", "मगरिबसम्म", "इशासम्म"], "दैनिक प्रगति"),
        "si": .init("අහෝසි කරන්න", "තව {sure}", "තහනම්", "හිරු බැසීමට පෙර සලාතය සඳහා නැගිටින්න", ["ෆජ්ර් දක්වා", "හිරු උදාව දක්වා", "ලුහර් දක්වා", "අසර් දක්වා", "මග්රිබ් දක්වා", "ඉෂා දක්වා"], "දෛනික ප්‍රගතිය"),
        "km": .init("មិនធ្វើវិញ", "ក្នុងរយៈ {sure}", "ហាម", "ក្រោកសឡាតមុនថ្ងៃលិច", ["ដល់ស៊ូពុស", "ដល់ថ្ងៃរះ", "ដល់ហ្ស៊ូហូរ", "ដល់អាសើរ", "ដល់ម៉ាហ្គ្រិប", "ដល់អ៊ីស្ហា"], "វឌ្ឍនភាពប្រចាំថ្ងៃ"),
        "he": .init("ביטול", "בעוד {sure}", "מכרוה", "עמדו לתפילה לפני השקיעה", ["פג'ר בעוד", "זריחה בעוד", "זוהר בעוד", "עצר בעוד", "מגרב בעוד", "עשאא בעוד"], "התקדמות יומית"),
        "ka": .init("დაბრუნება", "{sure}-ში", "აკრძალ.", "აღასრულეთ ლოცვა მზის ჩასვლამდე", ["ფაჯრი: დადგომამდე", "მზის ამოსვლა: დადგომამდე", "ზუჰრი: დადგომამდე", "ასრი: დადგომამდე", "მაღრიბი: დადგომამდე", "იშა: დადგომამდე"], "დღის პროგრესი"),
        "lt": .init("Atšaukti", "po {sure}", "Makruh", "Stokite maldai iki saulėlydžio", ["Fajr po", "Saulėtekis po", "Dhuhr po", "Asr po", "Maghrib po", "Isha po"], "Dienos pažanga"),
        "mg": .init("Foano", "afaka {sure}", "Tsy mety", "Mitsangàna hivavaka alohan'ny filentehan'ny masoandro", ["Fajr afaka", "Masoandro afaka", "Zohr afaka", "Asr afaka", "Maghrib afaka", "Isha afaka"], "Fandrosoana isan'andro"),
        "lg": .init("Komyawo", "mu {sure}", "Kikyayibwa", "Yimirira osaale ng’enjuba tennagwa", ["Subuhi etandika mu", "Enjuba okuvaayo etandika mu", "Dhuhur etandika mu", "Aswiri etandika mu", "Magaribi etandika mu", "Ishai etandika mu"], "Enkulaakulana ya leero"),
        "rw": .init("Kwisubiraho", "mu {sure}", "Kidakwiye", "Hagurukira iswala mbere y’uko izuba rirenga", ["Fajri itangira mu", "Izuba rirashe itangira mu", "Adhuhuri itangira mu", "Asr itangira mu", "Maghrib itangira mu", "Isha itangira mu"], "Iterambere ry’umunsi"),
        "rn": .init("Musubize inyuma", "haciye {sure}", "Makruhu", "Muhagarare musenge imbere y’uko izuba rirenga", ["Fajri haciye", "Izuba rirashe haciye", "Adhuhuri haciye", "Asr haciye", "Maghrib haciye", "Isha haciye"], "Iterambere ry’umusi"),
        "ln": .init("Bozongisa", "na {sure}", "Makruh", "Botelema mpɔ na losambo liboso moi elala", ["Tii Fajr", "Tii Kobima ya moi", "Tii Dhuhr", "Tii Asr", "Tii Maghrib", "Tii Isha"], "Bokoli ya mokɔlɔ"),
        "dag": .init("Labimi ya", "{sure} puuni", "Makruhi", "Zanimi puhi jiŋli pɔi ka wuntaŋ lu", ["Pɔi ka Subaahi paai", "Pɔi ka Wuntaŋ puhibu paai", "Pɔi ka Azafari paai", "Pɔi ka Lahisari paai", "Pɔi ka Magarbi paai", "Pɔi ka Isha’i paai"], "Dabsili tooni chaŋbu"),
        "mos": .init("Lebs-y", "{sure} poorẽ", "Gɩdg", "Yik-y n pʋʋs tɩ wĩntoog nan ka lʋɩ ye", ["N tãag Fagir", "N tãag Wĩntoog pukri", "N tãag Zafar", "N tãag Laansar", "N tãag Magrib", "N tãag Sãanfo"], "Raarã taoor-kẽnde"),
        "aa": .init("Gacisa", "{sure} lakal", "Karaaha", "Ayro korteh naharal salaatah sool", ["Subci fanah", "Ayro mawqa fanah", "Dohori fanah", "Qasri fanah", "Magrib fanah", "Qisha fanah"], "Ayroh ossiyya"),
        "mdh": .init("Ibatal", "sa {sure}", "Makruh", "Tindeg kanu sa sambayang sa da pan kasedep su senang", ["Makawma su Subuh sa", "Makawma su Kasebang nu senang sa", "Makawma su Dhuhur sa", "Makawma su Asr sa", "Makawma su Maghrib sa", "Makawma su Isha sa"], "Kauswag sa gay"),
        "ak": .init("San dane", "{sure} mu", "Makruh", "Hyɛ Nyamefrɛ ase ansa na awia akɔtɔ", ["Kosi Fajr", "Kosi Awia apue", "Kosi Dhuhr", "Kosi Asr", "Kosi Maghrib", "Kosi Isha"], "Da no nkɔsoɔ"),
        "ceb": .init("I-undo", "sulod sa {sure}", "Makruh", "Pag-ampo na sa dili pa mosalop ang adlaw", ["Hangtod sa Fajr", "Hangtod sa Pagsubang sa adlaw", "Hangtod sa Dhuhr", "Hangtod sa Asr", "Hangtod sa Maghrib", "Hangtod sa Isha"], "Adlaw-adlaw nga pag-uswag"),
        "nqo": .init("ߊ߬ ߟߊߛߋߜߌ߲", "{sure} ߞߐߝߍ߬", "ߡߊߞߎߙߎ", "ߊߟߎ߫ ߦߋ߫ ߛߊߟߌ ߟߐ߬ ߕߟߋߓߌ߲ ߢߍ߫", ["ߖߍߡߎߙߍ߲ ߡߊ߬", "ߕߟߋ߬ߓߐ ߡߊ߬", "ߖ߭ߎߤߎߙߌ ߡߊ߬", "ߟߊ߲ߛߊߙߊ ߡߊ߬", "ߝߌߕߌߙߌ ߡߊ߬", "ߛߊߝߏ߫ ߡߊ߬"], "ߟߏ߲ ߢߍߕߊ"),
    ]
}
