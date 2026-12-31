import type { Sozluk } from '../tr';

export const hutbe: Sozluk['hutbe'] = {
  baslik: 'Bài khutbah Jumu’ah',
  kaynak: 'Câu trích từ chính bài khutbah. Nguồn: Diyanet',
  hazir: 'Sẵn sàng ngoại tuyến',
  gelmedi: 'Bài tuần này chưa có',
  yerini: 'Xem trong bài',
  tamami: 'Toàn văn, {sure}',
  inmedi: 'Không tải được. Hãy kiểm tra kết nối internet.',
  soru: 'Câu hỏi tuần này',
  hatirlat: 'Nhắc tôi giữa tuần',
  hatirlatilacak: 'Sẽ nhắc vào thứ Tư',
  oncekiler: 'Các tuần trước',
  gonderin: 'Gửi cho người nhà',
  kaynagiAcin: 'Mở trên trang Diyanet',
  ilk: {
    baslik: 'Bài đầu tiên cần internet một lần',
    aciklama: 'Một đoạn văn bản nhỏ sẽ được tải. Sau đó bạn đọc được khi ngoại tuyến.',
  },
  okunuyor: {
    baslik: 'Có thể bài khutbah đang diễn ra',
    aciklama: 'Giờ là lúc lắng nghe. Văn bản sẽ ở đây sau đó.',
    yineDe: 'Vẫn đọc',
  },
  ayar: {
    ozet: 'Chủ đề hiện trong lời nhắc',
    dil: 'Ngôn ngữ bài khutbah',
    telefon: 'Đặt điện thoại xuống khi nghe khutbah',
    telefonOzeti: 'Chỉ ở masjid, nếu điện thoại vẫn trên tay',
    soruOzeti: 'Chỉ vào những tuần có câu hỏi',
  },
  bildirim: {
    konu: 'Bài khutbah hôm nay: {konu}',
    telefonBaslik: 'Đặt điện thoại xuống, lắng nghe khutbah',
    telefonGovde: 'Hãy nghe khutbah như thể đang trong lễ nguyện.',
  },
};
