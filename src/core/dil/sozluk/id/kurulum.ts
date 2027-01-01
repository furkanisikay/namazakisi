import type { Sozluk } from '../tr';

export const kurulum: Sozluk['kurulum'] = {
  konum: {
    soru: 'Waktu salat dan arah kiblat dihitung berdasarkan lokasi Anda.',
    gizlilik: 'Lokasi Anda tidak dikirim ke server kami dan tidak dibagikan kepada pihak ketiga.',
    izinYok: 'Izin lokasi tidak diberikan.',
    izinKapali: 'Izin lokasi nonaktif. Anda dapat mengaktifkannya di Pengaturan atau memilih kota.',
    bulunamadi: 'Lokasi Anda tidak ditemukan. Pilih kota Anda.',
    izinOkunamadi: 'Izin lokasi tidak dapat dibaca. Pilih kota Anda.',
    bulunduguYer: 'Lokasi Anda',
    sehirBaslik: 'Pilih kota Anda',
    sehirArayin: 'Cari kota',
    turkiye: 'Turki',
    baskaUlke: 'Negara lain',
    yontemNotu: 'Anda dapat mengubah metode perhitungan nanti di Pengaturan › Waktu salat › Metode perhitungan.',
    yontem: 'Metode perhitungan: {yontem}',
  },
  seccade: {
    serin: 'Bentangkan sajadah Anda',
    kible: 'Kiblat, saat ponsel Anda menghadap selatan',
  },
  haber: {
    soru: 'Kami beri tahu saat waktu salat masuk dan sebelum berakhir.',
    verin: 'Izinkan notifikasi',
    simdiDegil: 'Lewati dulu',
    vermeyecegiz: 'Notifikasi nonaktif',
  },
  duzey: {
    dinleyin: 'Dengarkan',
  },
  dugme: {
    konumBulunuyor: 'Mencari lokasi',
    konumumuBulun: 'Temukan lokasi saya',
    sehrimiKendimSecerim: 'Saya pilih kota sendiri',
  },
  kayitHatasi: 'Pengaturan tidak dapat disimpan. Coba lagi.',
};
