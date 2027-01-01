/**
 * Cuma hutbesi: sayfa, tam metin, ayar satırları ve bildirimler. Hutbenin kendi metni sözlükten
 * değil pakettendir (Türkçe ya da İngilizce). `bildirim` ibadete çağrıdır ("sen").
 */
export const hutbe = {
  baslik: 'Cuma hutbesi',
  kaynak: 'Hutbenin kendi cümleleri. Kaynak: Diyanet',
  hazir: 'İnternetsiz hazır',
  gelmedi: 'Bu haftanınki henüz gelmedi',
  yerini: 'Yerini görün',
  tamami: 'Tamamı, {sure}',
  inmedi: 'İndirilemedi. İnternet bağlantınızı kontrol edin.',
  soru: 'Bu haftanın sorusu',
  hatirlat: 'Hafta içinde hatırlatılsın',
  hatirlatilacak: 'Çarşamba hatırlatılacak',
  oncekiler: 'Önceki haftalar',
  gonderin: 'Evdekilere gönderin',
  kaynagiAcin: 'Diyanet sayfasında açın',
  ilk: {
    baslik: 'İlk hutbe için bir kez internet gerekiyor',
    aciklama: 'Küçük bir metin inecek. Sonra internetsiz okuyabilirsiniz.',
  },
  okunuyor: {
    baslik: 'Hutbe okunuyor olabilir',
    aciklama: 'Şimdi dinleme vakti. Metin çıkışta burada olacak.',
    yineDe: 'Yine de okuyun',
  },
  ayar: {
    ozet: 'Konusu hatırlatmada görünür',
    dil: 'Hutbenin dili',
    telefon: 'Hutbede telefon hatırlatması',
    telefonOzeti: 'Yalnız camide, telefon elinizde kalırsa',
    soruOzeti: 'Sorusu olan haftalarda',
  },
  bildirim: {
    konu: 'Bugün hutbede: {konu}',
    telefonBaslik: 'Telefonu bırak, hutbeyi dinle',
    /** Diyanet, 15.11.2024 cuma hutbesi: hüküm sözü birebir oradandır. */
    telefonGovde: 'Hutbeyi namazdaymış gibi dinlemek gerekir.',
  },
} as const;
