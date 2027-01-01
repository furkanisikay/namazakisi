/**
 * Koçun önerileri. `bildirimBaslik` ve `bildirimGovde` "sen", gerisi "siz" dilindedir.
 * `{vakit}` = vakit adı (yalın), `{ad}` = kuşluğun adı, `{kildim}` = "Kıldım" düğmesi,
 * `{gun}` = Bugün / Yarın (`gunKisaliyor`: gün adı), `{saat}` = 07:35, `{sure}` = "50 dk".
 * `erkenYatsi`: `{gece}` ve `{sabah}` sayıdır (9 ve 8); `{gecGece}` / `{gecSabah}` geç kılınan geceler.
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
  hafifDuzey: {
    bildirimBaslik: 'Daha az hatırlatayım mı?',
    bildirimGovde: 'Her vakitte bir kez söylerim.',
  },
  erkenHatirlatma: {
    bildirimBaslik: '{vakit} vaktini erkenden söyleyeyim mi?',
    bildirimGovde: 'İşin arasına sığdırmak kolaylaşır.',
    baslik: '{vakit} hatırlatması erken gelsin',
    satir: 'Vaktin sonunu beklemez, vakit girince gelir.',
    kur: 'Öne alın',
    takvim: 'Takvimime göre ayarlayın',
  },
  gunKisaliyor: {
    bildirimBaslik: '{vakit} artık daha erken bitiyor',
    bildirimGovde: '{gun} vaktin sonu {saat}.',
    alisilan: 'Genelde {saat} gibi kılıyorsunuz.',
  },
  erkenYatsi: {
    bildirimBaslik: 'Yatsı erken, sabah kolay',
    bildirimGovde: 'Erken kıldığın gecelerin sabahı daha dolu.',
    satir: 'Erken kıldığınız {gece} gecenin sabahında {sabah} kez kalktınız.',
    gec: 'Geç kıldığınız {gecGece} gecede {gecSabah} kez.',
    ek: 'Her akşam {saat}. Kıldıysanız gelmez.',
  },
  bayramSonrasi: {
    bildirimBaslik: 'Sabahlar sende kalsın',
    bildirimGovde: 'Sahur bitti, yarın seni ben kaldırayım.',
  },
  /** Alışılan saat işaretsiz geçince o günün hatırlatması. */
  yoklama: {
    bildirimBaslik: '{vakit} seni bekliyor',
    kalan: 'Çıkmasına {sure} var.',
    alisilan: 'Genelde {saat} gibi kılıyorsun.',
    ayar: 'Alıştığım saat geçerse',
    ayarOzet: 'O vaktin ilk hatırlatması öne gelir',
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
