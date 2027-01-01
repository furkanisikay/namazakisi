import type { Sozluk } from '../tr';

/**
 * Dagbani arayüz hitabı: mealin saygılı çoğul emri ("Puhimi ya jiŋli", 2:43 → fiil + "‑mi ya"),
 * iyelik ve özne "yi" (siz). Sözcük kaynağı: MediaWiki Dagbani çevirisi (Nyahima "vazgeç", Labi
 * niŋ "yeniden dene", iin/Aayi "evet/hayır") çoğul emre çekildi. Yerli okuyucuyla DOĞRULANMADI.
 */
export const ortak: Sozluk['ortak'] = {
  devamEdin: 'Chaŋmi ya tooni',
  vazgecin: 'Nyahimi ya',
  kapatin: 'Kpihimi ya',
  ayarlariAcin: 'Yoomi ya malizali',
  simdilikGecin: 'Chɛmi ya pumpɔŋɔ',
  tekrarDeneyin: 'Lahi niŋmi ya',
  evet: 'Iin',
  hayir: 'Aayi',
  ayrintilariAcar: 'Di yooiri kahigibu',
  izin: {
    devam: 'Chaŋmi ya tooni',
    kart: {
      bildirim: { baslik: 'Baŋmi jiŋli saha yi ti paai', cumle: 'Ti tiri ya labaya saha yi paai mini di naan yi bi naai.' },
      konum: { baslik: 'Saha shɛŋa din nyɛ yi luɣili', cumle: 'Bɛ zaŋdi yi luɣili n-baŋdi jiŋli saha mini Alichibla.' },
      cami: { baslik: 'Tilifoŋ fomi yi yi kpe jiŋli', cumle: 'Bɛ zaŋdi yi luɣili hali app maa yi kpariya, ka baŋ ni yi kpe jiŋli bee ka yi taɣi tiŋa.' },
      yol: { baslik: 'Saha taɣiri dolindi ya sochɛndi ni', cumle: 'Bɛ zaŋdi yi luɣili hali app maa yi kpariya, ka baŋ ni yi kpe jiŋli bee ka yi taɣi tiŋa.' },
      dnd: { baslik: 'Tilifoŋ fomi jiŋli saha', cumle: 'Do Not Disturb soli n-nyɛ din yɛn che ka di fom ka lan labisi vuri na jiŋli nyaaŋa.' },
      kible: { baslik: 'Nyami ya Alichibla yi gili', cumle: 'Gilimi ya kamera maa, Ka’aba shihirili ni yi na. Bɛ bi gbaari anfooni.' },
      qr: { baslik: 'Karimmi ya kɔdi din be sikirini maa zuɣu', cumle: 'Kamera yoorimi ni di karim kɔdi koŋko.' },
      yerelAg: { baslik: 'Ti tabi yi nɛma', cumle: 'Yi tilifoŋ tabiri la yi nɛma din be Wi‑Fi yini zuɣu.' },
      takvim: { baslik: 'Laɣinsi ku pili jiŋli saha', cumle: 'Ti yuliri la yi kalinda ka tooi yɛli ya tuun’ shɛli din piliri jiŋli saha.' },
      takvimEkle: { baslik: 'Pahimi ya jiŋli saha kalɛnda ni', cumle: 'Di pahiri jiŋli saha kalɛnda shɛli yi ni piri ni. Di yihiri yɛla shɛŋa di ni pahi koŋko.' },
      alarm: { baslik: 'Alaam kumma di saha ni', cumle: 'Alaam soli yi kpariya, neebu ni tooi yuui.' },
      tamEkran: { baslik: 'Alaam yi polo sikirini din kpariya zuɣu', cumle: 'Tilifoŋ yi kpariya, sikirini neerimi ka wuhiri alaam maa.' },
      sayac: { baslik: 'Saha din kpalim be yi nina ni saha shɛli kam', cumle: 'Kalibu maa chanimi status bar maa ni.' },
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
