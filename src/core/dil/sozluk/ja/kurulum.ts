import type { Sozluk } from '../tr';

export const kurulum: Sozluk['kurulum'] = {
  konum: {
    soru: '礼拝時間とキブラの方向は現在地から計算されます。',
    gizlilik: '現在地がサーバーに送られたり、第三者と共有されたりすることはありません。',
    izinYok: '位置情報が許可されませんでした。',
    izinKapali: '位置情報の許可がオフです。設定でオンにするか、都市を選んでください。',
    bulunamadi: '現在地が見つかりませんでした。都市を選んでください。',
    izinOkunamadi: '位置情報の許可を確認できませんでした。都市を選んでください。',
    bulunduguYer: '現在地',
    sehirBaslik: '都市を選択',
    sehirArayin: '都市を検索',
    turkiye: 'トルコ',
    baskaUlke: '他の国',
    yontemNotu: '計算方法は後から 設定 › 礼拝時間 › 計算方法 で変更できます。',
    yontem: '計算方法：{yontem}',
  },
  seccade: {
    serin: '礼拝用の敷物を広げてください',
    kible: 'スマートフォンを南に向けたときのキブラ',
  },
  haber: {
    soru: '礼拝時間になったときと、終わる前にお知らせします。',
    verin: '通知を許可',
    simdiDegil: '今はスキップ',
    vermeyecegiz: '通知オフ',
  },
  duzey: {
    dinleyin: '聞く',
  },
  dugme: {
    konumBulunuyor: '現在地を探しています',
    konumumuBulun: '現在地を探す',
    sehrimiKendimSecerim: '都市を自分で選ぶ',
  },
  kayitHatasi: '設定を保存できませんでした。もう一度お試しください。',
};
