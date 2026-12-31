import type { Sozluk } from '../tr';

export const hutbe: Sozluk['hutbe'] = {
  baslik: '主麻演讲',
  kaynak: '演讲原文中的句子。来源：Diyanet',
  hazir: '可离线阅读',
  gelmedi: '本周的还未到',
  yerini: '查看原文位置',
  tamami: '全文，{sure}',
  inmedi: '下载失败，请检查网络连接。',
  soru: '本周的问题',
  hatirlat: '在本周中提醒我',
  hatirlatilacak: '星期三提醒',
  oncekiler: '往周',
  gonderin: '发给家人',
  kaynagiAcin: '在 Diyanet 网站打开',
  ilk: {
    baslik: '首次演讲需要联网一次',
    aciklama: '将下载一小段文字，之后可离线阅读。',
  },
  okunuyor: {
    baslik: '演讲可能正在进行',
    aciklama: '现在是聆听的时候。文字稍后仍在这里。',
    yineDe: '仍要阅读',
  },
  ayar: {
    ozet: '主题会显示在提醒中',
    dil: '演讲语言',
    telefon: '演讲时放下手机',
    telefonOzeti: '仅在清真寺内手机一直拿在手中时',
    soruOzeti: '仅在有问题的那几周',
  },
  bildirim: {
    konu: '今日演讲：{konu}',
    telefonBaslik: '放下手机，聆听演讲',
    telefonGovde: '聆听演讲应如同在礼拜中。',
  },
};
