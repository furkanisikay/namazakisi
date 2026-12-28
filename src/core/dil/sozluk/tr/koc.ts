/** Koçun önerileri. Bildirim "sen", pencere "siz" dilindedir. */
export const koc = {
  gerekYok: 'Gerek yok',
  tamam: 'Tamam',
  sabah: {
    bildirimBaslik: 'Yarın seni ben kaldırayım mı?',
    bildirimGovde: 'Dokun, alarmın kurulsun.',
    baslik: 'Sabahları alarmla kalkın',
    /** `{gun}` = Bugün / Yarın, `{sure}` = `dakikaKisa`. */
    saat: '{gun} {saat}, güneşten {sure} önce çalar.',
    sessizde: 'Telefon sessizdeyken de çalar. Vakit kaydıkça alarm da kayar.',
    kur: 'Alarmı kurun',
    kuruldu: 'Alarmınız kuruldu',
    kapat: 'Alarmı kapatın',
    izinYok: 'Alarm için telefonunuzun izni gerekiyor.',
  },
};
