/**
 * Koçun önerileri. `bildirimBaslik` ve `bildirimGovde` "sen", gerisi "siz" dilindedir.
 * `{vakit}` = vakit adı (yalın), `{ad}` = kuşluğun adı, `{kildim}` = "Kıldım" düğmesi,
 * `{gun}` = Bugün / Yarın, `{saat}` = 07:35, `{sure}` = "50 dk".
 */
export const koc = {
  gerekYok: 'Gerek yok',
  kuruldu: 'Ayarlandı',
  sabahAlarmi: {
    bildirimBaslik: 'Yarın seni ben kaldırayım mı?',
    bildirimGovde: 'Dokun, alarmın kurulsun.',
    baslik: 'Sabahları alarmla kalkın',
    satir: '{gun} {saat}, güneşten {sure} önce çalar.',
    ek: 'Telefon sessizdeyken de çalar. Vakit kaydıkça alarm da kayar.',
    kur: 'Alarmı kurun',
  },
  sesliOkuma: {
    bildirimBaslik: '{vakit} vaktini sesli söyleyeyim mi?',
    bildirimGovde: 'Telefon cebindeyken de duyarsın.',
    baslik: '{vakit} vaktini sesli duyun',
    satir: '{gun} {saat}, vaktin çıkmasına {sure} kala söyler.',
  },
  erkenHatirlatma: {
    bildirimBaslik: '{vakit} vaktini erkenden söyleyeyim mi?',
    bildirimGovde: 'İşin arasına sığdırmak kolaylaşır.',
    baslik: '{vakit} hatırlatması erken gelsin',
    satir: 'Vaktin sonunu beklemez, vakit girince gelir.',
    kur: 'Öne alın',
    takvim: 'Takvimime göre ayarlayın',
  },
  kildimDugmesi: {
    bildirimBaslik: 'Uygulamayı açmana gerek yok',
    bildirimGovde: 'Kılınca bana basılı tut.',
  },
  kusluk: {
    bildirimBaslik: '{ad} namazını da ekleyelim mi?',
    bildirimGovde: 'İki rekât, güne güzel başlatır.',
    baslik: '{ad} da yerini alsın',
    satir: 'Günlük akışta görünür, vaktinde hatırlatılır.',
    kur: 'Ekleyin',
  },
  /** Ayarlar'daki kart. */
  kutu: {
    rozet: 'SİZE GÖRE',
    baslik: '“{kildim}” ana ekranınızda dursun',
    aciklama: 'Kutuyu ekleyin, tek dokunuşla işaretleyin.',
  },
};
