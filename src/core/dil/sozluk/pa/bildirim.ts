import { cogul } from '../../tipler';
import type { Sozluk } from '../tr';

export const bildirim: Sozluk['bildirim'] = {
  eylem: { kildim: '✅ نماز پڑھ لئی', kazayaEkle: 'قضا وچ پاؤ', inceleyin: 'جائزہ لوو' },
  kanal: {
    genel: 'عام اطلاعاں',
    muhafiz: 'نماز محافظ',
    muhafizAciklama: 'نماز دے وقتاں دیاں یاد دہانیاں',
    acil: 'فوری نماز یاد دہانی',
    acilAciklama: 'نماز دا وقت مکن والا اے - فوری یاد دہانیاں',
    vakit: 'نماز دے وقت',
    vakitAciklama: 'نماز دا وقت شروع ہون تے گھلیاں جان والیاں یاد دہانیاں',
    muhafizSes: 'نماز محافظ · {ses}',
    acilSes: 'فوری یاد دہانی · {ses}',
    acilSesAciklama: 'نماز دا وقت مکن والا اے — فوری یاد دہانیاں',
    titresimli: '{kanal} · تھرتھراہٹ نال',
    alarm: 'نماز الارم',
    alarmSes: 'نماز الارم · {ses}',
    uygulamaSesi: 'ایپ دی آواز',
    seciliSes: 'تہاڈی چُنی ہوئی آواز',
  },
  cuma: {
    baslik: 'جمعہ · {sure} باقی · نماز نیڑے اے',
    govdeIlk: 'ظہر دے وقت وچ {sure} باقی نیں۔ تیاری کرو تے مسجد ول ٹر پوو۔',
    govde: 'ظہر دے وقت وچ {sure} باقی نیں۔ مسجد ول ٹر پوو۔',
  },
  camiye: {
    hazirlanBaslik: '{ad} · اذان وچ {dk} منٹ · مسجد دی تیاری کرو',
    hazirlanGovde: '{ad} دی نماز مسجد وچ پاؤن لئی تیاری کرو، {sonra} منٹ بعد ٹر پوو — اذان وچ {dk} منٹ۔',
    yolaCikBaslik: '{ad} · اذان وچ {dk} منٹ · مسجد ول ٹر پوو',
    yolaCikGovde: '{ad} دی نماز مسجد وچ پاؤن لئی ٹر پوو — اذان وچ {dk} منٹ۔',
  },
  takvim: {
    etkinlikTek: '“{ad}”',
    etkinlikCoklu: cogul({ one: 'تہاڈے کیلنڈر دی {n} مصروفیت', other: 'تہاڈے کیلنڈر دیاں {n} لگاتار مصروفیتاں' }),
    etkinlikBir: 'تہاڈے کیلنڈر دی اک مصروفیت',
    sonAnIkindi: 'عصر دا آخری مناسب وقت {saat} اے (اوہدے بعد مکروہ وقت)',
    sonAnVakit: '{kucuk} دا وقت {saat} تے مکدا اے',
    onceBaslik: '{ad} · مصروفیت {saat} · پہلاں نماز پڑھو',
    onceGovde: '{etkinlik} دا وقت {aralik} اے؛ {sonAn}۔ مصروفیت شروع ہون توں پہلاں {kucuk} دی نماز پڑھ لوو۔',
    kaplarBaslik: '{ad} · مصروفیت نماز دے وقت اُتے آؤندی اے',
    kaplarGovde:
      '{etkinlik} دا وقت {aralik} اے تے ایہہ {kucuk} دے وقت ({giris}–{son}) اُتے آؤندی اے۔ ہنے توں نکا وقفہ لے کے {kucuk} دی نماز پڑھن دا پروگرام بناؤ۔',
  },
  yatis: {
    yatsiBaslik: '{ad} · سون توں پہلاں پڑھو 🌙',
    yatsiGovde: '{ad} دا وقت اجے جاری اے؛ سون توں پہلاں نماز لئی کھڑے ہو جاؤ۔',
    ozet: 'اج {kilinan}/5 · {liste} تے نشان نہیں',
    tekOto: 'جے تسیں نماز پڑھ لئی اے تاں نشان لاؤ۔ {oto}',
    tekKaza: 'جے تسیں نماز پڑھ لئی اے تاں نشان لاؤ؛ ادا نہیں ہوئی تاں اینوں قضا ریکارڈ وچ پاؤ۔',
    tekSuruyor: 'جے تسیں نماز پڑھ لئی اے تاں نشان لاؤ۔ وقت اجے جاری اے۔',
    cokluOto: 'پڑھیاں ہوئیاں نمازاں تے نشان لاؤن لئی ایپ کھول کے جائزہ لوو۔ {oto}',
    coklu: 'پڑھیاں ہوئیاں نمازاں تے نشان لاؤن لئی ایپ کھول کے جائزہ لوو۔',
    otoSor: 'نشان نہ لاؤن دی صورت وچ قضا ریکارڈ وچ ایس دن بارے تہاڈے توں پچھیا جاوے گا۔',
    otoEkle: 'نشان نہ لاؤن دی صورت وچ نماز دا دن مکن تے اوہ قضا وچ پا دتیاں جان گیاں۔',
  },
  gunSonu: {
    baslik: 'اج دا دن پورا نہیں ہویا · تسلسل',
    tekBaslik: '{gun} · {vakit} تے نشان نہیں',
    govde: 'جے تسیں نماز پڑھ لئی اے تاں نشان لاؤ۔ آخری وقت: ظہر شروع ہون تائیں۔',
  },
  geceSorusu: { baslik: 'تسیں عشاء پڑھ لئی اے؟' },
};
