import type { Sozluk } from '../tr';

export const yasayanSeri: Sozluk['yasayanSeri'] = {
  bekliyor: '{vakit}在等你',
  korundu: '连续记录已保住',
  kalanKoruma: '剩余保护：{n}',
  buzlu: '冰层之下',
  cozuluyor: '冰正在融化，再完成一整天',
  duruyor: '{seri}仍在继续',
  korunduGovde: '昨天有礼拜未标记，一次保护保住了连续记录。',
  buzBaslik: '您的连续记录结冰了，没有删除',
  buzGovde: '连续完成两整天即可解冻，并从原来的天数继续。',
  kural: '每完成 7 整天获得一次保护，最多 2 次。某天未完成时会自动使用。',
};
