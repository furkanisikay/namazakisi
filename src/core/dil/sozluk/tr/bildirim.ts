import { cogul } from '../../tipler';

/**
 * Hatırlatma bildirimleri (cuma, camiye gitme, takvim çakışması, yatış/muhasebe, gün sonu).
 * İbadete çağrı olanlar "sen" + emir (cuma, camiye, takvim, yatsı); işaretleme/muhasebe "siz".
 * Başlık önden okunur: vakit adı + süre ilk 16 karakterde (issue #287).
 */
export const bildirim = {
  /** Bildirim eylem düğmeleri (kategori). */
  eylem: { kildim: 'Kıldım', kazayaEkle: 'Kazaya ekle', inceleyin: 'İnceleyin' },
  /** Android bildirim kanalları (sistem bildirim ayarlarında görünür). */
  kanal: {
    genel: 'Genel Bildirimler',
    muhafiz: 'Namaz Muhafızı',
    muhafizAciklama: 'Namaz vakti hatırlatmaları',
    acil: 'Acil Namaz Hatırlatıcı',
    acilAciklama: 'Vakit çıkmak üzere - acil hatırlatmalar',
    vakit: 'Vakit Bildirimleri',
    vakitAciklama: 'Vakit girdiğinde gönderilen hatırlatmalar',
    muhafizSes: 'Namaz Muhafızı · {ses}',
    acilSes: 'Acil Hatırlatıcı · {ses}',
    acilSesAciklama: 'Vakit çıkmak üzere — acil hatırlatmalar',
    titresimli: '{kanal} · Titreşimli',
    alarm: 'Namaz alarmı',
    alarmSes: 'Namaz alarmı · {ses}',
    uygulamaSesi: 'Uygulama sesi',
    seciliSes: 'Seçtiğiniz ses',
  },
  cuma: {
    baslik: 'Cuma · {sure} kaldı · namaz yaklaşıyor',
    govdeIlk: 'Öğle vaktine {sure} kaldı. Hazırlan, camiye yola çık.',
    govde: 'Öğle vaktine {sure} kaldı. Camiye yola çık.',
  },
  camiye: {
    hazirlanBaslik: '{ad} · ezana {dk} dk · camiye hazırlan',
    hazirlanGovde: '{ad} namazına camide yetişmek için hazırlan, {sonra} dk sonra yola çık. Ezana {dk} dk var.',
    yolaCikBaslik: '{ad} · ezana {dk} dk · camiye yola çık',
    yolaCikGovde: '{ad} namazına camide yetişmek için yola çık. Ezana {dk} dk var.',
  },
  takvim: {
    etkinlikTek: '“{ad}”',
    etkinlikCoklu: cogul({ one: 'Takvimindeki {n} etkinlik art arda', other: 'Takvimindeki {n} etkinlik art arda' }),
    etkinlikBir: 'Takvimindeki bir etkinlik',
    sonAnIkindi: 'ikindi için son uygun an {saat} (sonrası kerahat)',
    sonAnVakit: '{kucuk} vaktinin çıkışı {saat}',
    onceBaslik: '{ad} · etkinlik {saat} · namazını önce kıl',
    onceGovde: '{etkinlik} {aralik} arasında, {sonAn}. Önce {kucuk} namazını kıl, içeri rahat gir.',
    kaplarBaslik: '{ad} · namaza bir ara ayır',
    kaplarGovde:
      '{etkinlik} {aralik} arasında, {kucuk} vakti {giris}–{son}. Araya {kucuk} namazı için on dakika koy.',
  },
  yatis: {
    yatsiBaslik: '{ad} · kıl, öyle uyu',
    yatsiGovde: '{ad} vakti hâlâ sürüyor. Uykun daha tatlı olur.',
    ozet: 'Bugün {kilinan}/5 · {liste} işaretlenmemiş',
    tekOto: 'Kıldıysan işaretle. {oto}',
    tekKaza: 'Kıldıysan işaretle, kılamadıysan kaza defterine ekle.',
    tekSuruyor: 'Kıldıysan işaretle. Vakit hâlâ sürüyor.',
    cokluOto: 'Kıldıklarını uygulamada işaretle. {oto}',
    coklu: 'Kıldıklarını uygulamada işaretle.',
    otoSor: "İşaretlemezsen bu günü Kaza Defteri'nde sana soracağız.",
    otoEkle: 'İşaretlemezsen namaz günü bitince kazaya eklenecek.',
  },
  gunSonu: {
    baslik: 'Günü yarım bırakma · seri',
    tekBaslik: '{gun}: {vakit} işaretli değil',
    govde: 'Kıldıysan işaretle. Öğle girince bu günün süresi dolar.',
  },
  /** Son yatsı hatırlatmasından sonraki sessiz soru (`core/seri/geceSorusuPlani`). */
  geceSorusu: {
    baslik: 'Yatsıyı kıldın mı?',
  },
} as const;
