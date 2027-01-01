import type { Sozluk } from '../tr';

export const hutbe: Sozluk['hutbe'] = {
  baslik: '金曜礼拝のフトバ',
  kaynak: 'フトバ本文からの引用。出典：Diyanet',
  hazir: 'オフラインで読めます',
  gelmedi: '今週の分はまだ届いていません',
  yerini: '本文で見る',
  tamami: '全文、{sure}',
  inmedi: 'ダウンロードできませんでした。インターネット接続を確認してください。',
  soru: '今週の問い',
  hatirlat: '週の半ばに知らせる',
  hatirlatilacak: '水曜日にお知らせします',
  oncekiler: 'これまでの週',
  gonderin: '家族に送る',
  kaynagiAcin: 'Diyanetのサイトで開く',
  ilk: {
    baslik: '最初のフトバには一度だけインターネットが必要です',
    aciklama: '小さなテキストをダウンロードします。その後はオフラインで読めます。',
  },
  okunuyor: {
    baslik: 'フトバの最中かもしれません',
    aciklama: '今は聞く時間です。本文は終わってからここで読めます。',
    yineDe: 'それでも読む',
  },
  ayar: {
    ozet: 'テーマがお知らせに表示されます',
    dil: 'フトバの言語',
    telefon: 'フトバ中はスマホを置く',
    telefonOzeti: 'モスクで手に持ち続けているときだけ',
    soruOzeti: '質問がある週だけ',
  },
  bildirim: {
    konu: '今日のフトバ：{konu}',
    telefonBaslik: 'スマホを置いて、フトバを聞こう',
    telefonGovde: 'フトバは礼拝中のように聞くべきものです。',
  },
};
