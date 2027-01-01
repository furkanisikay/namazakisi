import type { Sozluk } from '../tr';

export const kurulum: Sozluk['kurulum'] = {
  konum: {
    soru: '예배 시간과 예배 방향은 현재 위치를 바탕으로 계산합니다.',
    gizlilik: '위치는 서버로 보내지 않으며 제3자와 공유하지 않습니다.',
    izinYok: '위치 권한이 허용되지 않았습니다.',
    izinKapali: '위치 권한이 꺼져 있습니다. 설정에서 켜거나 도시를 선택할 수 있습니다.',
    bulunamadi: '위치를 찾을 수 없습니다. 도시를 선택하세요.',
    izinOkunamadi: '위치 권한을 확인할 수 없습니다. 도시를 선택하세요.',
    bulunduguYer: '현재 위치',
    sehirBaslik: '도시 선택',
    sehirArayin: '도시 검색',
    turkiye: '튀르키예',
    baskaUlke: '다른 국가',
    yontemNotu: '계산 방식은 나중에 설정 › 예배 시간 › 계산 방식에서 바꿀 수 있습니다.',
    yontem: '계산 방식: {yontem}',
  },
  seccade: {
    serin: '예배 깔개를 펼치세요',
    kible: '휴대전화가 남쪽을 향할 때의 끼블라',
  },
  haber: {
    soru: '예배 시간이 시작될 때와 끝나기 전에 알려 드립니다.',
    verin: '알림 허용',
    simdiDegil: '지금은 건너뛰기',
    vermeyecegiz: '알림 꺼짐',
  },
  duzey: {
    dinleyin: '듣기',
  },
  dugme: {
    konumBulunuyor: '위치를 찾는 중',
    konumumuBulun: '내 위치 찾기',
    sehrimiKendimSecerim: '도시를 직접 선택',
  },
  kayitHatasi: '설정을 저장할 수 없습니다. 다시 시도하세요.',
};
