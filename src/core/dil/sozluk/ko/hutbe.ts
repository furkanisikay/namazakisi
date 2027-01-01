import type { Sozluk } from '../tr';

export const hutbe: Sozluk['hutbe'] = {
  baslik: '금요예배 설교',
  kaynak: '설교 원문에서 고른 문장. 출처: Diyanet',
  hazir: '오프라인 준비됨',
  gelmedi: '이번 주 설교가 아직 오지 않았습니다',
  yerini: '본문에서 보기',
  tamami: '전문, {sure}',
  inmedi: '다운로드하지 못했습니다. 인터넷 연결을 확인하세요.',
  soru: '이번 주의 질문',
  hatirlat: '주중에 알려 주세요',
  hatirlatilacak: '수요일에 알림',
  oncekiler: '지난 주',
  gonderin: '가족에게 보내기',
  kaynagiAcin: 'Diyanet 사이트에서 열기',
  ilk: {
    baslik: '첫 설교에는 인터넷이 한 번 필요합니다',
    aciklama: '작은 텍스트를 내려받습니다. 그다음에는 오프라인으로 읽을 수 있습니다.',
  },
  okunuyor: {
    baslik: '설교 중일 수 있습니다',
    aciklama: '지금은 들을 시간입니다. 본문은 끝난 뒤 여기에 있습니다.',
    yineDe: '그래도 읽기',
  },
  ayar: {
    ozet: '주제가 알림에 표시됩니다',
    dil: '설교 언어',
    telefon: '설교 중 휴대폰 내려놓기',
    telefonOzeti: '모스크에서 휴대폰을 계속 들고 있을 때만',
    soruOzeti: '질문이 있는 주에만',
  },
  bildirim: {
    konu: '오늘의 설교: {konu}',
    telefonBaslik: '휴대폰을 내려놓고 설교를 들으세요',
    telefonGovde: '설교는 예배 중인 것처럼 들어야 합니다.',
  },
};
