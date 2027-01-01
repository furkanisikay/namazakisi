/**
 * iPhone'un Kestirmeler uygulamasındaki düğme ve işlem adları, TELEFONUN dilinde.
 *
 * Kaynak: iOS 26.5 ve 27.2'nin kendi sözlükleri (WorkflowKit, WorkflowUI). Çeviri DEĞİLDİR, elle
 * güzelleştirilmez: kullanıcı ekranda tam bu yazıyı arar. Kestirmeler uygulamanın değil telefonun
 * dilinde açıldığı için sözlükte (`core/dil/sozluk`) durmaz; iOS'ta olmayan dilde İngilizce verilir.
 */
/**
 * Yeni kişisel otomasyon listesini doğrudan açar. Apple belgelerinde geçmez; iOS 26.5'te denendi.
 * iOS 27'de boş bir kestirme açar: orada otomasyon kestirmenin içindedir, liste adresi kullanılır.
 * Tanımayan sürümde de `shortcuts:` şeması Kestirmeler'i açar.
 */
export const KESTIRME_OTOMASYON_ADRESI = 'shortcuts://create-automation';
/** Otomasyon listesi (açma anahtarı satırın kendisindedir); iOS 27.2'de denendi. */
export const KESTIRME_OTOMASYON_LISTESI = 'shortcuts://automations';

export interface KestirmeAdlari {
  /** Tetikleyici: "Günün belirli bir saati". */
  saat: string;
  hemen: string;
  sonraki: string;
  /** Kestirmeler uygulamasının adı. */
  uygulama: string;
}

type Satir = readonly [saat: string, hemen: string, sonraki: string, uygulama: string];

const ADLAR: Record<string, Satir> = {
  ar: ['الوقت خلال اليوم', 'تشغيل مباشرة', 'التالي', 'الاختصارات'],
  bg: ['Час през деня', 'Изпълни веднага', 'Напред', 'Команди'],
  bn: ['দিনের সময়', 'অবিলম্বে চালান', 'পরবর্তী', 'শর্টকাট'],
  ca: ['Moment del dia', 'Executa al moment', 'Següent', 'Dreceres'],
  cs: ['Denní doba', 'Spustit okamžitě', 'Další', 'Zkratky'],
  da: ['Tid på døgnet', 'Start med det samme', 'Næste', 'Genveje'],
  de: ['Tageszeit', 'Sofort ausführen', 'Weiter', 'Kurzbefehle'],
  el: ['Ώρα ημέρας', 'Εκτέλεση αμέσως', 'Επόμενο', 'Συντομεύσεις'],
  en: ['Time of Day', 'Run Immediately', 'Next', 'Shortcuts'],
  es: ['Momento del día', 'Ejecutar inmediatamente', 'Siguiente', 'Atajos'],
  'es-419': ['Hora del día', 'Ejecutar de inmediato', 'Siguiente', 'Atajos'],
  fi: ['Kellonaika', 'Suorita välittömästi', 'Seuraava', 'Pikakomennot'],
  fr: ['Heure de la journée', 'Exécuter immédiatement', 'Suivant', 'Raccourcis'],
  gu: ['દિવસનો સમય', 'તરત રન કરો', 'આગળ', 'શૉર્ટકટ'],
  he: ['שעה', 'הפעלה מיידית', 'הבא', 'קיצורים'],
  hi: ['दिन का समय', 'तत्काल चलाएँ', 'अगला', 'शॉर्टकट'],
  hr: ['Doba dana', 'Pokreni odmah', 'Sljedeće', 'Prečaci'],
  hu: ['Időpont', 'Futtatás azonnal', 'Következő', 'Parancsok'],
  id: ['Waktu Kejadian', 'Segera Jalankan', 'Berikutnya', 'Pintasan'],
  it: ['Ora del giorno', 'Esegui immediatamente', 'Avanti', 'Comandi Rapidi'],
  ja: ['時刻', 'すぐに実行', '次へ', 'ショートカット'],
  kk: ['Тәулік уақыты', 'Дереу іске қосу', 'Келесі', 'Пәрмендер'],
  kn: ['ದಿನದ ಸಮಯ', 'ತಕ್ಷಣವೇ ರನ್ ಮಾಡಿ', 'ಮುಂದಿನದು', 'ಶಾರ್ಟ್‌ಕಟ್'],
  ko: ['특정 시간', '즉시 실행', '다음', '단축어'],
  lt: ['Dienos laikas', 'Paleisti iškart', 'Toliau', 'Sparčiosios komandos'],
  ml: ['ദിവസത്തിലെ ഒരു സമയം', 'ഉടൻ റൺ ചെയ്യൂ', 'അടുത്തത്', 'ഷോർട്ട്കട്ട്സ്'],
  mr: ['दिवसाची वेळ', 'तात्काळ रन करा', 'पुढील', 'शॉर्टकट'],
  ms: ['Masa dalam Hari', 'Jalankan Serta-merta', 'Seterusnya', 'Pintasan'],
  nl: ['Tijdstip', 'Voer onmiddellijk uit', 'Volgende', 'Opdrachten'],
  nb: ['Tid på døgnet', 'Utfør umiddelbart', 'Neste', 'Snarveier'],
  or: ['ଦିନର ସମୟ', 'ତୁରନ୍ତ ଚଲାନ୍ତୁ', 'ପରବର୍ତ୍ତୀ', 'ଶର୍ଟ୍‌କଟ୍'],
  pa: ['ਦਿਨ ਦਾ ਸਮਾਂ', 'ਤੁਰੰਤ ਚਲਾਓ', 'ਅਗਲਾ', 'ਸ਼ੌਰਟਕੱਟ'],
  pl: ['Pora dnia', 'Uruchom od razu', 'Dalej', 'Skróty'],
  pt: ['Hora do Dia', 'Executar Imediatamente', 'Seguinte', 'Atalhos'],
  'pt-PT': ['Hora do dia', 'Executar imediatamente', 'Seguinte', 'Atalhos'],
  ro: ['Ora din zi', 'Executare imediată', 'Înainte', 'Scurtături'],
  ru: ['Время суток', 'Немедленный запуск', 'Далее', 'Быстрые команды'],
  sk: ['Denná doba', 'Spustiť okamžite', 'Ďalej', 'Skratky'],
  sl: ['Čas dneva', 'Zaženi takoj', 'Naprej', 'Bližnjice'],
  sv: ['Tid på dagen', 'Kör direkt', 'Nästa', 'Genvägar'],
  ta: ['நேரம்', 'உடனே இயக்கு', 'அடுத்து', 'சுருக்கவழிகள்'],
  te: ['రోజులోని సమయం', 'వెంటనే రన్ చేయండి', 'తదుపరి', 'షార్ట్‌కట్స్'],
  th: ['เวลาของวัน', 'สั่งทำงานทันที', 'ถัดไป', 'คำสั่งลัด'],
  tr: ['Günün belirli bir saati', 'Hemen Çalıştır', 'Sonraki', 'Kestirmeler'],
  uk: ['Час доби', 'Запускати негайно', 'Далі', 'Швидкі команди'],
  ur: ['دن کا وقت', 'فوراً چلائیں', 'اگلا', 'شارٹ کٹ'],
  vi: ['Thời gian trong ngày', 'Chạy ngay lập tức', 'Tiếp', 'Phím tắt'],
  zh: ['特定时间', '立即运行', '下一步', '快捷指令'],
  'zh-Hant': ['特定時間', '立即執行', '下一步', '捷徑'],
};

/** `yerel`: cihazın dil kimliği ("tr-TR", "zh-Hant-TW", "pt_BR"). */
export function kestirmeAdlari(yerel: string | null | undefined): KestirmeAdlari {
  const [dil = 'en', ...ekler] = (yerel ?? 'en').split(/[-_]/);
  let anahtar = dil;
  if (dil === 'zh' && ekler.some((e) => ['Hant', 'TW', 'HK', 'MO'].includes(e))) anahtar = 'zh-Hant';
  else if (dil === 'pt' && ekler.length > 0 && !ekler.includes('BR')) anahtar = 'pt-PT';
  else if (dil === 'es' && ekler.length > 0 && !ekler.includes('ES')) anahtar = 'es-419';
  else if (dil === 'no' || dil === 'nn') anahtar = 'nb';
  const [saat, hemen, sonraki, uygulama] = ADLAR[anahtar] ?? ADLAR.en;
  return { saat, hemen, sonraki, uygulama };
}
