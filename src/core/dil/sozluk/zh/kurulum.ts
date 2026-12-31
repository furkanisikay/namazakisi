import type { Sozluk } from '../tr';

export const kurulum: Sozluk['kurulum'] = {
  konum: {
    soru: '礼拜时间和朝向根据您的位置计算。',
    gizlilik: '您的位置绝不会发送到我们的服务器，也不会与第三方共享。',
    izinYok: '未授予位置权限。',
    izinKapali: '位置权限已关闭。可以在设置中开启，或选择一个城市。',
    bulunamadi: '找不到您的位置。选择您的城市。',
    izinOkunamadi: '无法读取位置权限。选择您的城市。',
    bulunduguYer: '您的位置',
    sehirBaslik: '选择您的城市',
    sehirArayin: '搜索城市',
    turkiye: '土耳其',
    baskaUlke: '其他国家/地区',
    yontemNotu: '以后可以在 设置 › 礼拜时间 › 计算方法 中更改计算方法。',
    yontem: '计算方法: {yontem}',
  },
  seccade: {
    serin: '铺开您的礼拜毯',
    kible: '朝向（手机朝南时）',
  },
  haber: {
    soru: '礼拜时间开始时和结束前，我们会通知您。',
    verin: '允许通知',
    simdiDegil: '暂时跳过',
    vermeyecegiz: '通知已关闭',
  },
  duzey: {
    dinleyin: '试听',
  },
  dugme: {
    konumBulunuyor: '正在查找位置',
    konumumuBulun: '查找我的位置',
    sehrimiKendimSecerim: '我自己选择城市',
  },
  kayitHatasi: '无法保存设置。再试一次。',
};
