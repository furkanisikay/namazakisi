import type { Sozluk } from '../tr';

export const hutbe: Sozluk['hutbe'] = {
  baslik: 'Khutbah Jumaat',
  kaynak: 'Ayat daripada khutbah itu sendiri. Sumber: Diyanet',
  hazir: 'Sedia tanpa internet',
  gelmedi: 'Khutbah minggu ini belum tiba',
  yerini: 'Lihat dalam teks',
  tamami: 'Teks penuh, {sure}',
  inmedi: 'Gagal memuat turun. Semak sambungan internet anda.',
  soru: 'Soalan minggu ini',
  hatirlat: 'Ingatkan pada pertengahan minggu',
  hatirlatilacak: 'Peringatan hari Rabu',
  oncekiler: 'Minggu sebelumnya',
  gonderin: 'Hantar kepada keluarga',
  kaynagiAcin: 'Buka di laman Diyanet',
  ilk: {
    baslik: 'Khutbah pertama memerlukan internet sekali',
    aciklama: 'Teks kecil akan dimuat turun. Selepas itu boleh dibaca tanpa internet.',
  },
  okunuyor: {
    baslik: 'Khutbah mungkin sedang disampaikan',
    aciklama: 'Sekarang masa untuk mendengar. Teksnya ada di sini selepas itu.',
    yineDe: 'Baca juga',
  },
  ayar: {
    ozet: 'Tajuknya dipaparkan dalam peringatan',
    dil: 'Bahasa khutbah',
    telefon: 'Letak telefon semasa khutbah',
    telefonOzeti: 'Hanya di masjid, jika telefon kekal di tangan',
    soruOzeti: 'Hanya pada minggu yang ada soalan',
  },
  bildirim: {
    konu: 'Khutbah hari ini: {konu}',
    telefonBaslik: 'Letak telefon, dengar khutbah',
    telefonGovde: 'Khutbah hendaklah didengar seolah-olah sedang solat.',
  },
};
