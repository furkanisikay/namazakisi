import { BOS_DEFTER, cokmeCoz, cokmeImzasi, deftereIsle, olaylariBirlestir, type CokmeKaydi } from '../cokme';

const GUN = 24 * 60 * 60 * 1000;
const simdi = new Date(2026, 11, 30, 12, 0);
const kayit = (ek: Partial<CokmeKaydi> = {}): CokmeKaydi => ({
  tur: 'kapanma', zaman: simdi.getTime(), mesaj: 'TypeError: x', yigin: 'TypeError: x\n    at liste (a.js:1:20)', onPlanda: true, ...ek,
});

describe('kapanma kaydı', () => {
  it('bozuk ham veri kayıt sayılmaz', () => {
    expect(cokmeCoz(null)).toBeNull();
    expect(cokmeCoz({ zaman: 'dün' })).toBeNull();
    expect(cokmeCoz({ zaman: 5 })).toEqual({ tur: 'kapanma', zaman: 5, mesaj: '', yigin: '', onPlanda: false });
  });

  it('aynı hata satır numarası değişse de aynı imzayı verir', () => {
    expect(cokmeImzasi(kayit())).toBe(cokmeImzasi(kayit({ yigin: 'TypeError: x\n    at liste (a.js:9:77)' })));
    expect(cokmeImzasi(kayit())).not.toBe(cokmeImzasi(kayit({ mesaj: 'RangeError: y' })));
  });

  it('JS ve sistem aynı kapanmayı yazdıysa tek olay kalır', () => {
    const js = kayit();
    const uzak = kayit({ zaman: js.zaman - GUN, mesaj: 'native' });
    expect(olaylariBirlestir(js, [kayit({ zaman: js.zaman + 900, mesaj: 'native' }), uzak])).toEqual([uzak, js]);
    expect(olaylariBirlestir(null, [uzak])).toEqual([uzak]);
  });

  it('ön plandaki kapanma bir kez sorulur, aynı hata ikinci kez sorulmaz', () => {
    const ilk = deftereIsle(BOS_DEFTER, [kayit()], simdi, true);
    expect(ilk.sorulacak).toEqual(kayit());
    const ikinci = deftereIsle(ilk.defter, [kayit()], new Date(simdi.getTime() + 30 * GUN), true);
    expect(ikinci.sorulacak).toBeNull();
    expect(ikinci.defter.kayitlar).toHaveLength(2);
  });

  it('arka plandaki kapanma ve kapatılmış soru yalnız kayda geçer', () => {
    expect(deftereIsle(BOS_DEFTER, [kayit({ onPlanda: false })], simdi, true).sorulacak).toBeNull();
    const kapali = deftereIsle(BOS_DEFTER, [kayit()], simdi, false);
    expect(kapali.sorulacak).toBeNull();
    expect(kapali.defter).toEqual({ kayitlar: [kayit()], sorulanlar: [], sonSoru: 0 });
  });

  it('başka bir hata bile haftada birden sık sorulmaz; saat geri alınırsa soru susup kalmaz', () => {
    const ilk = deftereIsle(BOS_DEFTER, [kayit()], simdi, true).defter;
    const baska = kayit({ mesaj: 'RangeError: y' });
    expect(deftereIsle(ilk, [baska], new Date(simdi.getTime() + 6 * GUN), true).sorulacak).toBeNull();
    expect(deftereIsle(ilk, [baska], new Date(simdi.getTime() + 8 * GUN), true).sorulacak).toEqual(baska);
    expect(deftereIsle(ilk, [baska], new Date(simdi.getTime() - GUN), true).sorulacak).toEqual(baska);
  });
});
