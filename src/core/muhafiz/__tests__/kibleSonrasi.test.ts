import { ISTANBUL } from '../../bildirim/__tests__/defterFikstur';
import { ekAdim } from '../../hatirlatma/adimDizisi';
import type { MuhafizMatrisi } from '../matrisTipleri';
import { KIBLE_SONRASI_MS } from '../kibleSonrasi';
import { muhafizVakitleriniHesapla, vakitTeslimAdaylari } from '../muhafizTeslimPlani';

const DK = 60000;
const ogle = muhafizVakitleriniHesapla(ISTANBUL, new Date(2027, 3, 5, 8)).find((v) => v.vakit === 'ogle')!;
const cikisaKala = (dk: number) => ogle.cikis.getTime() - dk * DK;
const plan = (adimlar: ReturnType<typeof ekAdim>[], simdiMs: number, kapanis?: number) =>
  vakitTeslimAdaylari({ ogle: { yon: 'cikisaDogru', seviyeler: adimlar } } as unknown as MuhafizMatrisi, ogle, new Date(simdiMs), undefined, undefined, kapanis);
const kalanlar = (l: ReturnType<typeof plan>) => l.map((a) => [Math.round((ogle.cikis.getTime() - a.zaman.getTime()) / DK), !!a.sessiz]);

describe('kıble sonrası', () => {
  const adimlar = [ekAdim(60), ekAdim(55), ekAdim(20)];
  const kapanis = cikisaKala(62);

  it('10 dk içindeki ara hatırlatmalar tek ve sessiz olarak sürenin sonuna alınır, son hatırlatma yerinde kalır', () => {
    const l = plan(adimlar, kapanis, kapanis);
    expect(kalanlar(l)).toEqual([[52, true], [20, false]]);
    expect(l[0].zaman.getTime()).toBe(kapanis + KIBLE_SONRASI_MS);
    expect(l[0].uyari).toMatchObject({ sesliAnons: false, olcuDk: 52 });
  });

  it('süre içinde yeniden kurulan plan ileri alınanı düşürmez; süre bitince olağan plan döner', () => {
    expect(kalanlar(plan(adimlar, kapanis + 4 * DK, kapanis))).toEqual([[52, true], [20, false]]);
    expect(kalanlar(plan(adimlar, kapanis + 11 * DK, kapanis))).toEqual([[20, false]]);
  });

  it('vaktin son hatırlatmasına dokunmaz', () => {
    const son = cikisaKala(22);
    expect(kalanlar(plan(adimlar, son, son))).toEqual([[20, false]]);
    // Son hatırlatma 10 dakikanın içindeyse araya sessiz bir tane daha girmez.
    const ikisi = cikisaKala(27);
    expect(kalanlar(plan([ekAdim(25), ekAdim(20)], ikisi, ikisi))).toEqual([[20, false]]);
  });

  it('gerçek alarma dokunmaz', () => {
    expect(kalanlar(plan([ekAdim(60, 'birkez', { alarm: true }), ekAdim(20)], kapanis, kapanis))).toEqual([[60, false], [20, false]]);
  });

  it('kapanış yoksa ya da eskiyse plan birebir aynı', () => {
    expect(plan(adimlar, kapanis)).toEqual(plan(adimlar, kapanis, kapanis - 11 * DK));
  });
});
