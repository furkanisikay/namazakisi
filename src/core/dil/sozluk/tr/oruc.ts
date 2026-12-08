import { cogul } from '../../tipler';

/**
 * Oruç günleri ve sahura kaldırma (issue #426). Bildirim ibadete çağrıdır ("sen" + emir);
 * ayar ekranı "siz".
 */
export const oruc = {
  // ── Bildirim ──
  /** Önden okunur (bileklik ilk ~16 karakteri gösterir). */
  bildirimBaslik: 'Sahur · imsaka {sure}',
  govdeIlk: 'Kalk, sahur vakti. İmsaka {sure} kaldı; niyetini imsaktan önce et.',
  govde: 'İmsaka {sure} kaldı. Sahurunu yap.',
  anons: 'Sahur vakti. İmsaka {sure} kaldı. Kalk, niyetini et.',
  alarmAdi: 'Sahur',
  // ── Ekran ──
  baslik: 'Oruç ve sahur',
  baslikKucuk: 'sahur',
  sahurAnahtari: 'Sahura kaldır',
  sahurAlt: 'Oruç günlerinizde imsaktan önce uyandırır',
  yonGerekce: 'Hatırlatma imsaktan önce gelir.',
  esikAciklamasi: 'İmsaka',
  esikErisimAdi: 'İmsaktan ne kadar önce',
  onizlemeOzeti: cogul({ one: 'İmsaktan önce {n} hatırlatma alırsınız', other: 'İmsaktan önce {n} hatırlatma alırsınız' }),
  sesliAltBaslik: 'Sahur hatırlatmasında sesli okuma',
  seritGunu: '{gun} sahuru',
  gunlerBaslik: 'Oruç günleriniz',
  ramazan: 'Ramazan',
  ramazanAraligi: '{baslangic} – {bitis}',
  ramazanBilinmiyor: 'Sıradaki Ramazan henüz takvimde yok',
  herHafta: 'Her hafta',
  takvimAciklama: 'Gün eklemek ya da çıkarmak için dokunun.',
  isaretSecilen: 'Seçtiğiniz',
  isaretOtomatik: 'Ramazan, her hafta',
  isaretHaric: 'Bu kez yok',
  isaretBayram: 'Bayram',
  bayramNotu: 'Bayram günlerinde oruç tutulmaz; bu günlere hatırlatma kurulmaz.',
  yalnizCuma: 'Yalnız cuma günü nafile oruç mekruhtur; kaza ve adak için sorun yok.',
  sayacBaslik: 'Geri sayım',
  sayacNot: 'Sayaçlar yalnız oruç günlerinizde görünür.',
  siradaki: 'Sıradaki oruç {gun}. İmsak {imsak}, ilk hatırlatma {saat}.',
  siradakiSade: 'Sıradaki oruç {gun}. İmsak {imsak}.',
  siradakiYok: 'Önümüzdeki günlerde oruç günü yok.',
  gunErisim: '{tarih}: {durum}',
  durumSecilen: 'oruç günü',
  durumOtomatik: 'oruç günü (Ramazan ya da her hafta)',
  durumHaric: 'bu kez tutulmayacak',
  durumYok: 'oruç günü değil',
  durumBayram: 'bayram, oruç tutulmaz',
  // ── Hatırlatmalar satırı ──
  ozet: '{gunler}: {dk} dk önce',
  ozetGunYok: 'Oruç günü seçilmedi',
  ozetSecilen: cogul({ one: '{n} gün', other: '{n} gün' }),
  // ── Ana ekran: Ramazan hazırlık kartı ──
  hazirlikOzet: 'Ramazan hazırlığı',
  hazirlikBaslik: 'Ramazan {tarih} başlıyor',
  hazirlikBaslikBasladi: 'Ramazan başladı',
  hazirlikMetin: 'Ramazan boyunca imsaktan {dk} dakika önce sizi sahura kaldıralım mı?',
  hazirlikEylem: 'Sahura kaldırın',
  hazirlikAcildi: 'Sahura kaldırma açıldı. Hatırlatmalar sayfasından değiştirebilirsiniz.',
};
