import type { Sozluk } from '../tr';

export const hutbe: Sozluk['hutbe'] = {
  baslik: 'Khotbah Jumat',
  kaynak: 'Kalimat dari khotbah itu sendiri. Sumber: Diyanet',
  hazir: 'Siap tanpa internet',
  gelmedi: 'Khotbah minggu ini belum tiba',
  yerini: 'Lihat dalam teks',
  tamami: 'Teks lengkap, {sure}',
  inmedi: 'Gagal mengunduh. Periksa koneksi internet Anda.',
  soru: 'Pertanyaan minggu ini',
  hatirlat: 'Ingatkan di tengah pekan',
  hatirlatilacak: 'Pengingat hari Rabu',
  oncekiler: 'Minggu-minggu sebelumnya',
  gonderin: 'Kirim ke keluarga di rumah',
  kaynagiAcin: 'Buka di situs Diyanet',
  ilk: {
    baslik: 'Khotbah pertama perlu internet sekali',
    aciklama: 'Teks kecil akan diunduh. Setelah itu dapat dibaca tanpa internet.',
  },
  okunuyor: {
    baslik: 'Khotbah mungkin sedang berlangsung',
    aciklama: 'Sekarang waktunya mendengarkan. Teksnya ada di sini setelahnya.',
    yineDe: 'Tetap baca',
  },
  ayar: {
    ozet: 'Temanya tampil di pengingat',
    dil: 'Bahasa khotbah',
    telefon: 'Letakkan ponsel saat khotbah',
    telefonOzeti: 'Hanya di masjid, bila ponsel tetap di tangan',
    soruOzeti: 'Hanya pada pekan yang ada pertanyaannya',
  },
  bildirim: {
    konu: 'Khotbah hari ini: {konu}',
    telefonBaslik: 'Letakkan ponsel, dengarkan khotbah',
    telefonGovde: 'Khotbah hendaknya didengarkan seakan sedang salat.',
  },
};
