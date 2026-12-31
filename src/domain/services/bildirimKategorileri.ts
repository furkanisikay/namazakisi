/**
 * Bildirim KATEGORİLERİ (eylem düğmeleri) — tek kayıt noktası.
 *
 * `BildirimServisi.baslatBildirimDinleyicisi` (index.ts, her JS bağlamı) ve
 * `ArkaplanMuhafizServisi.planla` (planlamadan ÖNCE, idempotent) çağırır.
 * Neden ikinci çağıran: güncelleme sonrası yeni ya da değişen bir kategori ancak bu
 * fonksiyon koşunca vardır; dinleyici kurulumu planlamayla YARIŞIR (dinamik import). Kategorisi kayıtlı olmayan
 * bildirim düğmesiz gösterilir — sessiz kayıp. Kayıt ucuz ve idempotenttir.
 *
 * Sıra SABİT (testler ilk çağrının muhafız kategorisi olduğuna bakar).
 * Hata fırlatır; çağıran yakalar.
 */
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { BILDIRIM_SABITLERI } from '../../core/constants/UygulamaSabitleri';
import { MUHASEBE_KATEGORILERI } from '../../core/yatis/yatisPlani';
import { metin } from '../../core/dil/aktifDil';

/** Kaldırılan "Ertele"nin (#289) kategori kimlikleri — yalnız göç için. */
const ESKI_ERTELE_KATEGORILERI = ['muhafiz_ertele1_category', 'muhafiz_ertele2_category'] as const;

/**
 * Düğme metinleri etkin dilde (`bildirim.eylem`). Kategori GÖSTERİM anında çözülür →
 * dil değişince yeniden kaydedilir (`dilSlice.diliKaydet`), planlanmış bildirimlerin
 * düğmesi de yeni dilde görünür.
 */
export async function bildirimKategorileriniKaydet(): Promise<void> {
  const e = metin().bildirim.eylem;
  // Muhafiz kategorisi - "Kildim" aksiyonu ile
  await Notifications.setNotificationCategoryAsync(BILDIRIM_SABITLERI.KATEGORI.MUHAFIZ, [
    {
      identifier: BILDIRIM_SABITLERI.AKSIYONLAR.KILDIM,
      buttonTitle: e.kildim,
      options: {
        // false → "Kıldım" uygulamayı açmaz. Android: saate köprülenen bildirimde
        // saatten basınca cepteki telefonda uygulama öne çıkıyordu; uygulama kapalıyken
        // yanıt arka plan görevine (`index.ts > MUHAFIZ_YANIT_GOREVI`) düşer. iOS: JS arka
        // plan görevi yok, yanıtı native `BildirimKildimAboneligi` ortak kuyruğa yazar.
        opensAppToForeground: false,
      },
    },
  ]);

  const kildim = {
    identifier: BILDIRIM_SABITLERI.AKSIYONLAR.KILDIM,
    buttonTitle: e.kildim,
    options: { opensAppToForeground: false },
  };

  // ERTELE YOK (sahip kararı 2026-10-19, eski #289): güncelleme ÖNCESİ planlanmış
  // bildirimler hâlâ eski ertele kategorilerini taşıyabilir. Kategori gösterim anında
  // çözüldüğü için o kimlikler YALNIZ "Kıldım" ile yeniden tanımlanır → bir sonraki
  // planlama turuna kadar düşen eski bildirim de ertele düğmesi göstermez.
  for (const eskiKategori of ESKI_ERTELE_KATEGORILERI) {
    await Notifications.setNotificationCategoryAsync(eskiKategori, [kildim]);
  }

  // iPhone camiye giriş/çıkış: "Cami değil" uygulamayı açar, yer işaretlenir ve geri alma
  // satırı görünür (`useBildirimGezinmesi`); iOS'ta JS arka planda güvenilir koşmaz.
  if (Platform.OS === 'ios') {
    await Notifications.setNotificationCategoryAsync(BILDIRIM_SABITLERI.KATEGORI.IOS_CAMI, [
      kildim,
      {
        identifier: BILDIRIM_SABITLERI.AKSIYONLAR.CAMI_DEGIL,
        buttonTitle: metin().cami.yer.camiDegilDugme,
        options: { opensAppToForeground: true },
      },
    ]);
  }

  // Gün sonu muhasebesi (issue #290).
  await Notifications.setNotificationCategoryAsync(MUHASEBE_KATEGORILERI.TEK, [
    kildim,
    {
      identifier: BILDIRIM_SABITLERI.AKSIYONLAR.KAZAYA_EKLE,
      buttonTitle: e.kazayaEkle,
      // iOS'ta arka planda JS çalışması güvenilir değil → uygulama açılır ki
      // borç sessizce kaybolmasın. Android'de headless görev işler.
      options: { opensAppToForeground: Platform.OS === 'ios' },
    },
  ]);
  await Notifications.setNotificationCategoryAsync(MUHASEBE_KATEGORILERI.COKLU, [
    {
      identifier: BILDIRIM_SABITLERI.AKSIYONLAR.INCELE,
      buttonTitle: e.inceleyin,
      options: { opensAppToForeground: true },
    },
  ]);

  // Sahur bildirimi (imsaka 30 dk ve üstü): teheccüd rehberi + nafile kaydı.
  const s = metin().anlar;
  await Notifications.setNotificationCategoryAsync(BILDIRIM_SABITLERI.KATEGORI.SAHUR_TEHECCUD, [
    {
      identifier: BILDIRIM_SABITLERI.AKSIYONLAR.NASIL_KILINIR,
      buttonTitle: s.nasilKilinir,
      options: { opensAppToForeground: true },
    },
    { ...kildim, buttonTitle: s.teheccudKildim },
  ]);
}

let kayitli = false;

/**
 * Süreç başına bir kez, idempotent kayıt — planlama yapan servisler bildirimi
 * kurmadan ÖNCE çağırır (kategori kayıtsızsa bildirim düğmesiz çıkar). Hata
 * yutulur ve bir sonraki çağrıda yeniden denenir.
 */
export async function bildirimKategorileriniGarantile(): Promise<void> {
  if (kayitli) return;
  try {
    await bildirimKategorileriniKaydet();
    kayitli = true;
  } catch {
    // Bir sonraki planlamada yeniden denenir.
  }
}
