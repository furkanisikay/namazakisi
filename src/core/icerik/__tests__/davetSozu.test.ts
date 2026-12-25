import { DAVET_SOZLERI, type DavetHavuzu } from '../../data/davetSozleri';
import { davetSozu, ikiSatir, sozuAyir, tekSatir } from '../davetSozu';

const HAVUZLAR = Object.keys(DAVET_SOZLERI) as DavetHavuzu[];
const TUM = HAVUZLAR.flatMap((h) => DAVET_SOZLERI[h].map((s) => [h, s] as const));
const gun = (i: number) => new Date(2027, 0, 1 + i, 12);

describe('söz havuzu', () => {
  it.each(TUM)('%s: %s', (h, satir) => {
    const [baslik, cumle, etiket, fazla] = satir.split(' | ');
    expect(fazla).toBeUndefined();
    expect(/^(giris|cikis)/.test(h) ? [undefined] : [undefined, 'is', 'hs', 'kis', 'yaz']).toContain(etiket);
    expect(baslik.length).toBeLessThanOrEqual(34);
    expect(cumle.length).toBeLessThanOrEqual(76);
    // Emoji, ünlem, uzun çizgi, orta nokta yok; fıkıh: secde namazın içindeki rükündür.
    expect(satir).not.toMatch(/[!·—–]|\p{Extended_Pictographic}|secdeye kapan/iu);
    // "Siz" yok: ibadete çağrı "sen"dir.
    expect(satir).not.toMatch(/(?:iniz|ınız|unuz|ünüz)(?:\s|$|[.,?])/u);
  });

  it('aynı söz havuzlarda iki kez yok', () => {
    const b = TUM.map(([, s]) => s.split(' | ')[0]);
    expect(b.filter((x, i) => b.indexOf(x) !== i)).toEqual([]);
  });
});

describe('seçim', () => {
  it('beş vakitte aynı söz bir hafta içinde geri gelmez', () => {
    for (const h of ['imsak', 'ogle', 'ikindi', 'aksam', 'yatsi'] as const) {
      const son = new Map<string, number>();
      for (let i = 0; i < 365; i++) {
        const { baslik } = davetSozu(h, gun(i))!;
        const once = son.get(baslik);
        if (once !== undefined) expect([h, baslik, i - once > 7]).toEqual([h, baslik, true]);
        son.set(baslik, i);
      }
    }
  });

  it('iş günü sözü hafta sonu, mevsim sözü başka mevsimde çıkmaz', () => {
    const etiketi = new Map(TUM.map(([, s]) => [s.split(' | ')[0], s.split(' | ')[2]]));
    for (const h of HAVUZLAR) {
      for (let i = 0; i < 365; i++) {
        const e = etiketi.get(davetSozu(h, gun(i))!.baslik);
        if (e === 'is') expect([1, 2, 3, 4, 5]).toContain(gun(i).getDay());
        if (e === 'hs') expect([0, 6]).toContain(gun(i).getDay());
        if (e === 'yaz') expect([5, 6, 7]).toContain(gun(i).getMonth());
        if (e === 'kis') expect([10, 11, 0, 1]).toContain(gun(i).getMonth());
      }
    }
  });

  it('gövdeden söz geri okunur; ayet ve düz cümle söz sayılmaz', () => {
    const s = davetSozu('ogle', gun(3))!;
    expect(sozuAyir(ikiSatir(s))).toEqual(s);
    expect(sozuAyir(tekSatir(s))).toBeNull();
    expect(sozuAyir('Namazı dosdoğru kılın.\n- Nisâ 103')).toBeNull();
  });
});
