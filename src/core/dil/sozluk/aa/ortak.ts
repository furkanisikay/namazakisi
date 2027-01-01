import type { Sozluk } from '../tr';

/**
 * Qafar af arayüz hitabı: çoğul emir ‑a ("Doorita", "Faka"), QE 2:43 "Soolisaay", 2:238
 * "dacrisa" emsali (türetildi). "Yeey" / "Maleey" glibc `aa_ET` (yesstr/nostr).
 */
export const ortak: Sozluk['ortak'] = {
  devamEdin: 'Gexa',
  vazgecin: 'Caba',
  kapatin: 'Alifa',
  ayarlariAcin: 'Massossiyya faka',
  simdilikGecin: 'Asaaku caba',
  tekrarDeneyin: 'Kaadu mokkora',
  evet: 'Yeey',
  hayir: 'Maleey',
  ayrintilariAcar: 'Baxxaqqa fakta',
  izin: {
    devam: 'Gexa',
    kart: {
      bildirim: { baslik: 'Salat wakti cultek ixxiga', cumle: 'Wakti culuh kee edduk naharal siinih farmo ruubna.' },
      konum: { baslik: 'Waktittem sin aracah', cumle: 'Sin araca salat wakti kee kiblat geytonuh taamitimta.' },
      cami: { baslik: 'Masgid cultaanih telefoon tibba iyyoy', cumle: 'Masgid culteenimiih magaala korisseenim yaaxigeenimkeh sin araca app alifimuk tan waktih taamitimta.' },
      yol: { baslik: 'Safaral waktittem siinih korissa', cumle: 'Masgid culteenimiih magaala korisseenim yaaxigeenimkeh sin araca app alifimuk tan waktih taamitimta.' },
      dnd: { baslik: 'Salatal telefoon tibba iyyoy', cumle: 'Xongolo alifoonuh kee salat lakal gacsoonuh Do Not Disturb culo faxximta.' },
      kible: { baslik: 'Kiblat sin dariifal ubla', cumle: 'Kaameera maaxisa, Kaqbah asta tumbulle. Foto ma abbixxa.' },
      qr: { baslik: 'Iskiriinil tan koodi iskaan aba', cumle: 'Kaameera koodi takriyeemih dibuk fakta.' },
      yerelAg: { baslik: 'Sin duyyee luk angaarawnay', cumle: 'Sin telefoon teyna Wi‑Fil tan sin duyyee luk angaarawa.' },
      takvim: { baslik: 'Kobox salat wakti alifeh waway', cumle: 'Sin kalandar wagnah, salat wakti alifta taama naharal siinih warisna.' },
      takvimEkle: { baslik: 'Salat wakti kalendaril ossa', cumle: 'Salat wakti dooritteen kalendaril ossa. Isi osse taama sa bayisa.' },
      alarm: { baslik: 'Alarm isi waktil dah iyyoy', cumle: 'Alarm idini alifimeemih, ugutiyya raaqtam dudda.' },
      tamEkran: { baslik: 'Alarm qulufeh yan iskiriinil kaadu yumbulloy', cumle: 'Telefoon qulufeh yan waktih, iskiriin ifta kee alarm taybulle.' },
      sayac: { baslik: 'Raaqe wakti inkih intit fooca', cumle: 'Loowo status barih addal taqre.' },
    },
    ayar: {
      bildirim: 'Allow notifications',
      kullanirken: 'Allow only while using the app',
      herZaman: 'Allow all the time',
      dnd: 'Allow Do Not Disturb',
      takvim: 'Allow',
      izinler: 'Permissions',
      takvimIos: 'Full Access',
      alarm: 'Allow setting alarms and reminders',
      alarmIos: 'Alarms',
      tamEkran: 'Allow full screen notifications',
      sayac: 'Allow live notifications',
    },
  },
  marka: 'Namaz Akışı',
};
