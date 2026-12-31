import type { Sozluk } from '../tr';

export const kurulum: Sozluk['kurulum'] = {
  konum: {
    soru: 'Waktu solat dan arah kiblat dikira berdasarkan lokasi anda.',
    gizlilik: 'Lokasi anda tidak dihantar ke pelayan kami dan tidak dikongsi dengan pihak ketiga.',
    izinYok: 'Kebenaran lokasi tidak diberikan.',
    izinKapali: 'Kebenaran lokasi dimatikan. Anda boleh menghidupkannya dalam Tetapan atau memilih bandar.',
    bulunamadi: 'Lokasi anda tidak ditemui. Pilih bandar anda.',
    izinOkunamadi: 'Kebenaran lokasi tidak dapat dibaca. Pilih bandar anda.',
    bulunduguYer: 'Lokasi anda',
    sehirBaslik: 'Pilih bandar anda',
    sehirArayin: 'Cari bandar',
    turkiye: 'Türkiye',
    baskaUlke: 'Negara lain',
    yontemNotu: 'Anda boleh menukar kaedah pengiraan kemudian di Tetapan › Waktu solat › Kaedah pengiraan.',
    yontem: 'Kaedah pengiraan: {yontem}',
  },
  seccade: {
    serin: 'Bentangkan sejadah anda',
    kible: 'Kiblat, ketika telefon anda menghadap selatan',
  },
  haber: {
    soru: 'Kami akan memaklumkan anda apabila masuk waktu solat dan sebelum waktunya tamat.',
    verin: 'Benarkan pemberitahuan',
    simdiDegil: 'Langkau dahulu',
    vermeyecegiz: 'Pemberitahuan dimatikan',
  },
  duzey: {
    dinleyin: 'Dengar',
  },
  dugme: {
    konumBulunuyor: 'Mencari lokasi',
    konumumuBulun: 'Cari lokasi saya',
    sehrimiKendimSecerim: 'Saya akan pilih bandar sendiri',
  },
  kayitHatasi: 'Tetapan tidak dapat disimpan. Cuba lagi.',
};
