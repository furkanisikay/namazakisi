/**
 * iPhone'un Kestirmeler uygulamasındaki düğme ve işlem adları, TELEFONUN dilinde.
 *
 * Kaynak: iOS 26.5'in kendi sözlükleri (WorkflowKit, WorkflowUI, ActionKit). Çeviri DEĞİLDİR, elle
 * güzelleştirilmez: kullanıcı ekranda tam bu yazıyı arar. Kestirmeler uygulamanın değil telefonun
 * dilinde açıldığı için sözlükte (`core/dil/sozluk`) durmaz; iOS'ta olmayan dilde İngilizce verilir.
 */
/**
 * Yeni kişisel otomasyon listesini doğrudan açar. Apple belgelerinde geçmez; iOS 26.5'te denendi.
 * Tanımayan sürümde de `shortcuts:` şeması Kestirmeler'i açar, sıradaki yol ekranda yazılı durur.
 */
export const KESTIRME_OTOMASYON_ADRESI = 'shortcuts://create-automation';

export interface KestirmeAdlari {
  /** Tetikleyici: "Günün belirli bir saati". */
  saat: string;
  hemen: string;
  sonraki: string;
  yeni: string;
  duvar: string;
  kilitli: string;
  onizleme: string;
  ana: string;
}

type Satir = readonly [saat: string, hemen: string, sonraki: string, yeni: string, duvar: string, kilitli: string, onizleme: string, ana: string];

const ADLAR: Record<string, Satir> = {
  ar: ['الوقت خلال اليوم', 'تشغيل مباشرة', 'التالي', 'إنشاء اختصار جديد', 'تعيين صورة خلفية الشاشة', 'شاشة القفل', 'إظهار المعاينة', 'الشاشة الرئيسية'],
  bg: ['Час през деня', 'Изпълни веднага', 'Напред', 'Създай нова бърза команда', 'Задаване на снимка за тапет', 'Заключен екран', 'Покажи Преглед', 'Начален екран'],
  bn: ['দিনের সময়', 'অবিলম্বে চালান', 'পরবর্তী', 'নতুন শর্টকাট তৈরি করুন', 'ওয়ালপেপার ছবি সেট করুন', 'লক স্ক্রিন', 'প্রিভিউ দেখুন', 'হোম স্ক্রিন'],
  ca: ['Moment del dia', 'Executa al moment', 'Següent', 'Crea una drecera nova', 'Defineix la foto del fons', 'Pantalla bloquejada', 'Mostra la previsualització', 'Pantalla d’inici'],
  cs: ['Denní doba', 'Spustit okamžitě', 'Další', 'Vytvořit novou zkratku', 'Nastavit fotku na tapetě', 'Uzamčená obrazovka', 'Zobrazit náhled', 'Plocha'],
  da: ['Tid på døgnet', 'Start med det samme', 'Næste', 'Opret ny genvej', 'Indstil foto på baggrund', 'Låseskærm', 'Vis eksempel', 'Hjemmeskærm'],
  de: ['Tageszeit', 'Sofort ausführen', 'Weiter', 'Neuen Kurzbefehl erstellen', 'Hintergrundbild festlegen', 'Sperrbildschirm', 'Vorschau einblenden', 'Home-Bildschirm'],
  el: ['Ώρα ημέρας', 'Εκτέλεση αμέσως', 'Επόμενο', 'Δημιουργία νέας συντόμευσης', 'Καθορισμός φωτογραφίας ταπετσαρίας', 'Οθόνη κλειδώματος', 'Εμφάνιση προεπισκόπησης', 'Οθόνη Αφετηρίας'],
  en: ['Time of Day', 'Run Immediately', 'Next', 'Create New Shortcut', 'Set Wallpaper Photo', 'Lock Screen', 'Show Preview', 'Home Screen'],
  es: ['Momento del día', 'Ejecutar inmediatamente', 'Siguiente', 'Crear nuevo atajo', 'Establecer foto como fondo de pantalla', 'Pantalla de bloqueo', 'Mostrar previsualización', 'Pantalla de inicio'],
  'es-419': ['Hora del día', 'Ejecutar de inmediato', 'Siguiente', 'Crear nuevo atajo', 'Establecer foto como fondo de pantalla', 'Pantalla bloqueada', 'Mostrar vista previa', 'Pantalla de inicio'],
  fi: ['Kellonaika', 'Suorita välittömästi', 'Seuraava', 'Luo uusi pikakomento', 'Aseta kuva taustakuvaksi', 'Lukitse näyttö', 'Näytä esikatselu', 'Koti-valikko'],
  fr: ['Heure de la journée', 'Exécuter immédiatement', 'Suivant', 'Créer un raccourci', 'Définir la photo du fond d’écran', 'Écran verrouillé', 'Afficher l’aperçu', 'Écran d’accueil'],
  gu: ['દિવસનો સમય', 'તરત રન કરો', 'આગળ', 'નવું શૉર્ટકટ બનાવો', 'વૉલપેપર ફોટો સેટ કરો', 'લૉક સ્ક્રીન', 'પ્રિવ્યૂ બતાવો', 'હોમ સ્ક્રીન'],
  he: ['שעה', 'הפעלה מיידית', 'הבא', 'יצירת קיצור חדש', 'הגדרת תמונה לתמונת הרקע', 'מסך הנעילה', 'הצגת תצוגה מקדימה', 'מסך הבית'],
  hi: ['दिन का समय', 'तत्काल चलाएँ', 'अगला', 'नया शॉर्टकट बनाएँ', 'वॉलपेपर तस्वीर सेट करें', 'लॉक स्क्रीन', 'प्रीव्यू दिखाएँ', 'होम स्क्रीन'],
  hr: ['Doba dana', 'Pokreni odmah', 'Sljedeće', 'Izradi novi prečac', 'Podesi sliku pozadine', 'Zaključani zaslon', 'Prikaži pregled', 'Početni zaslon'],
  hu: ['Időpont', 'Futtatás azonnal', 'Következő', 'Új parancs létrehozása', 'Háttérképfotó beállítása', 'Zárolási képernyő', 'Előnézet megjelenítése', 'Főképernyő'],
  id: ['Waktu Kejadian', 'Segera Jalankan', 'Berikutnya', 'Buat Pintasan Baru', 'Atur Foto Wallpaper', 'Layar Terkunci', 'Tampilkan Pratinjau', 'Layar Utama'],
  it: ['Ora del giorno', 'Esegui immediatamente', 'Avanti', 'Crea un nuovo comando rapido', 'Imposta foto sfondo', 'Schermata di blocco', 'Mostra anteprima', 'Schermata Home'],
  ja: ['時刻', 'すぐに実行', '次へ', '新規ショートカットを作成', '壁紙に写真を設定', 'ロック画面', 'プレビューを表示', 'ホーム画面'],
  kk: ['Тәулік уақыты', 'Дереу іске қосу', 'Келесі', 'Жаңа жылдам пәрменді жасау', 'Фотоны тұсқағаз ретінде орнату', 'Экранды құлыптау', 'Алдын ала қарау көрінісін көрсету', 'Басты экран'],
  kn: ['ದಿನದ ಸಮಯ', 'ತಕ್ಷಣವೇ ರನ್ ಮಾಡಿ', 'ಮುಂದಿನದು', 'ಹೊಸ ಶಾರ್ಟ್‌ಕಟ್ ಅನ್ನು ರಚಿಸಿ', 'ವಾಲ್‌ಪೇಪರ್ ಫೋಟೋ ಸೆಟ್ ಮಾಡಿ', 'ಲಾಕ್ ಸ್ಕ್ರೀನ್', 'ಪ್ರಿವ್ಯೂ ತೋರಿಸಿ', 'ಹೋಮ್ ಸ್ಕ್ರೀನ್'],
  ko: ['특정 시간', '즉시 실행', '다음', '새로운 단축어 생성', '배경화면 사진 설정', '잠금 화면', '미리보기', '홈 화면'],
  lt: ['Dienos laikas', 'Paleisti iškart', 'Toliau', 'Kurti naują sparčiąją komandą', 'Nustatyti fono nuotrauką', 'Užrakintas ekranas', 'Rodyti peržiūrą', 'Pradžios ekranas'],
  ml: ['ദിവസത്തിലെ ഒരു സമയം', 'ഉടൻ റൺ ചെയ്യൂ', 'അടുത്തത്', 'പുതിയ ഷോർട്ട്കട്ട് സൃഷ്ടിക്കൂ', 'വാൾപേപ്പർ ഫോട്ടോ ക്രമീകരിക്കൂ', 'ലോക്ക് സ്ക്രീൻ', 'പ്രിവ്യൂ കാണിക്കൂ', 'ഹോം സ്ക്രീൻ'],
  mr: ['दिवसाची वेळ', 'तात्काळ रन करा', 'पुढील', 'नवीन शॉर्टकट तयार करा', 'वॉलपेपर छायाचित्र सेट करा', 'लॉक स्क्रीन', 'प्रिव्ह्यू दाखवा', 'होम स्क्रीन'],
  ms: ['Masa dalam Hari', 'Jalankan Serta-merta', 'Seterusnya', 'Cipta Pintasan Baharu', 'Setkan Foto Hias Latar', 'Skrin Kunci', 'Tunjukkan Pratonton', 'Skrin Utama'],
  nl: ['Tijdstip', 'Voer onmiddellijk uit', 'Volgende', 'Maak nieuwe opdracht aan', 'Stel achtergrondfoto in', 'Toegangsscherm', 'Toon voorvertoning', 'Beginscherm'],
  nb: ['Tid på døgnet', 'Utfør umiddelbart', 'Neste', 'Opprett ny snarvei', 'Angi bakgrunnsbilde', 'Låst skjerm', 'Vis forhåndsvisning', 'Hjem-skjerm'],
  or: ['ଦିନର ସମୟ', 'ତୁରନ୍ତ ଚଲାନ୍ତୁ', 'ପରବର୍ତ୍ତୀ', 'ନୂଆ ଶର୍ଟ୍‌କଟ୍ ତିଆରି କରନ୍ତୁ', 'ୱାଲ୍‌ପେପର୍ ଫଟୋ ସେଟ୍ କରନ୍ତୁ', 'ଲକ୍ ସ୍କ୍ରୀନ୍', 'ପ୍ରୀଭ୍ୟୂ ଦେଖାନ୍ତୁ', 'ହୋମ୍ ସ୍କ୍ରୀନ୍'],
  pa: ['ਦਿਨ ਦਾ ਸਮਾਂ', 'ਤੁਰੰਤ ਚਲਾਓ', 'ਅਗਲਾ', 'ਨਵਾਂ ਸ਼ੌਰਟਕੱਟ ਬਣਾਓ', 'ਵਾਲਪੇਪਰ ਤਸਵੀਰ ਸੈੱਟ ਕਰੋ', 'ਲੌਕ ਸਕਰੀਨ', 'ਪੂਰਵ-ਝਲਕ ਦਿਖਾਓ', 'ਹੋਮ ਸਕਰੀਨ'],
  pl: ['Pora dnia', 'Uruchom od razu', 'Dalej', 'Utwórz nowy skrót', 'Ustaw zdjęcie na tapecie', 'Ekran blokady', 'Pokaż podgląd', 'Ekran główny'],
  pt: ['Hora do Dia', 'Executar Imediatamente', 'Seguinte', 'Criar Novo Atalho', 'Definir Foto da Imagem de Fundo', 'Tela Bloqueada', 'Mostrar Pré-visualização', 'Tela de Início'],
  'pt-PT': ['Hora do dia', 'Executar imediatamente', 'Seguinte', 'Criar novo atalho', 'Definir fotografia do papel de parede', 'Ecrã bloqueado', 'Mostrar pré‑visualização', 'Ecrã principal'],
  ro: ['Ora din zi', 'Executare imediată', 'Înainte', 'Creați o scurtătură nouă', 'Fixare poză fundal', 'Ecran de blocare', 'Afișați previzualizarea', 'Ecran principal'],
  ru: ['Время суток', 'Немедленный запуск', 'Далее', 'Создать новую быструю команду', 'Установить фото как обои', 'Экран блокировки', 'Показать окно просмотра', 'Экран «Домой»'],
  sk: ['Denná doba', 'Spustiť okamžite', 'Ďalej', 'Vytvoriť novú skratku', 'Nastaviť fotku na pozadí', 'Zamknutá obrazovka', 'Zobraziť náhľad', 'Plocha'],
  sl: ['Čas dneva', 'Zaženi takoj', 'Naprej', 'Ustvari novo bližnjico', 'Nastavi fotografijo ozadja', 'Zaklenjeni zaslon', 'Prikaži predogled', 'Domači zaslon'],
  sv: ['Tid på dagen', 'Kör direkt', 'Nästa', 'Skapa ny genväg', 'Ställ in bakgrundsbild', 'Låsskärm', 'Visa förhandsvisning', 'Hemskärmen'],
  ta: ['நேரம்', 'உடனே இயக்கு', 'அடுத்து', 'புதிய சுருக்கவழியை உருவாக்கு', 'வால்பேப்பர் புகைப்படத்தை அமை', 'பூட்டுத் திரை', 'முன்னோட்டத்தைக் காட்டு', 'முகப்புத் திரை'],
  te: ['రోజులోని సమయం', 'వెంటనే రన్ చేయండి', 'తదుపరి', 'కొత్త షార్ట్‌కట్ సృష్టించండి', 'వాల్‌పేపర్ ఫోటోను సెట్ చేయండి', 'లాక్ స్క్రీన్', 'ప్రివ్యూను చూపండి', 'హోమ్ స్క్రీన్'],
  th: ['เวลาของวัน', 'สั่งทำงานทันที', 'ถัดไป', 'สร้างคำสั่งลัดใหม่', 'ตั้งค่ารูปภาพสำหรับภาพพื้นหลัง', 'ล็อคหน้าจอ', 'แสดงตัวอย่าง', 'หน้าจอโฮม'],
  tr: ['Günün belirli bir saati', 'Hemen Çalıştır', 'Sonraki', 'Yeni Kestirme Yarat', 'Duvar Kâğıdı Fotoğrafını Ayarla', 'Kilitli Ekran', 'Önizlemeyi Göster', 'Ana Ekran'],
  uk: ['Час доби', 'Запускати негайно', 'Далі', 'Створити швидку команду', 'Задати як фото для шпалери', 'Замкненого екрана', 'Показати передогляд', 'Початкового екрана'],
  ur: ['دن کا وقت', 'فوراً چلائیں', 'اگلا', 'نیا شارٹ کٹ بنائیں', 'وال پیپر تصویر سیٹ کریں', 'لاک اسکرین', 'پری ویو دکھائیں', 'ہوم اسکرین'],
  vi: ['Thời gian trong ngày', 'Chạy ngay lập tức', 'Tiếp', 'Tạo phím tắt mới', 'Đặt ảnh hình nền', 'Màn hình khóa', 'Hiển thị bản xem trước', 'Màn hình chính'],
  zh: ['特定时间', '立即运行', '下一步', '创建新快捷指令', '设定墙纸照片', '锁定屏幕', '显示预览', '主屏幕'],
  'zh-Hant': ['特定時間', '立即執行', '下一步', '新增捷徑', '設定背景圖片的照片', '鎖定畫面', '顯示預覽', '主畫面'],
};

/** `yerel`: cihazın dil kimliği ("tr-TR", "zh-Hant-TW", "pt_BR"). */
export function kestirmeAdlari(yerel: string | null | undefined): KestirmeAdlari {
  const [dil = 'en', ...ekler] = (yerel ?? 'en').split(/[-_]/);
  let anahtar = dil;
  if (dil === 'zh' && ekler.some((e) => ['Hant', 'TW', 'HK', 'MO'].includes(e))) anahtar = 'zh-Hant';
  else if (dil === 'pt' && ekler.length > 0 && !ekler.includes('BR')) anahtar = 'pt-PT';
  else if (dil === 'es' && ekler.length > 0 && !ekler.includes('ES')) anahtar = 'es-419';
  else if (dil === 'no' || dil === 'nn') anahtar = 'nb';
  const [saat, hemen, sonraki, yeni, duvar, kilitli, onizleme, ana] = ADLAR[anahtar] ?? ADLAR.en;
  return { saat, hemen, sonraki, yeni, duvar, kilitli, onizleme, ana };
}
