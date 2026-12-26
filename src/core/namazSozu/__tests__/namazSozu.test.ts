import { aktifDiliKur, aktifDilSifirla } from '../../dil/aktifDil';
import { FATIHA_KONUSMASI, FATIHA_ANLAM_TR } from '../../data/fatihaKonusmasi';
import { gorulenleriNormalize, gununSozu, kapilariHesapla, KAPI_SIRASI, kutuSozleri, namazSozleri } from '../namazSozu';
import { DILLER } from '../../dil/diller';

afterEach(() => aktifDilSifirla());

describe('namaz sözleri', () => {
  it('ilk gün secde, görülen söz gün boyu aynı, ertesi gün sıradaki', () => {
    const s = namazSozleri();
    expect(gununSozu(s, {}, '2026-12-26').id).toBe('secde');
    expect(gununSozu(s, { secde: '2026-12-26' }, '2026-12-26').id).toBe('secde');
    expect(gununSozu(s, { secde: '2026-12-26' }, '2026-12-27').id).toBe('ruku');
    // Gün kaçması sırayı bozmaz ve bir şey silmez.
    expect(gununSozu(s, { secde: '2026-12-26' }, '2027-01-20').id).toBe('ruku');
  });

  it('hepsi görülünce günden güne döner', () => {
    const s = namazSozleri();
    const hepsi = Object.fromEntries(s.map((x) => [x.id, '2026-01-01']));
    expect(gununSozu(s, hepsi, '2027-01-01').id).not.toBe(gununSozu(s, hepsi, '2027-01-02').id);
  });

  it('kutu: bugün ekrandaki sözle aynı, uygulama açılmasa da ertesi gün söz değişir', () => {
    const gorulen = { secde: '2026-12-25' };
    const k = kutuSozleri(gorulen, '2026-12-26', 9);
    const s = namazSozleri();
    expect(Object.keys(k)).toHaveLength(9);
    expect(k['2026-12-25'].anlam).toBe(gununSozu(s, gorulen, '2026-12-25').anlam);
    expect(k['2026-12-26'].anlam).toBe(gununSozu(s, gorulen, '2026-12-26').anlam);
    expect(k['2026-12-27'].anlam).not.toBe(k['2026-12-26'].anlam);
  });

  it('kapı ancak bütün sözleri görülünce açılır', () => {
    const s = namazSozleri();
    const ruku = (g: Record<string, string>) => kapilariHesapla(s, g).find((k) => k.id === 'ruku')!;
    expect(ruku({ ruku: '2026-01-01' })).toMatchObject({ gorulen: 1, acik: false });
    expect(ruku({ ruku: '2026-01-01', semi: '2026-01-02', rabbena: '2026-01-03' }).acik).toBe(true);
  });

  it('her dilde her sözün anlamı ve Arapçası dolu, kimlik tekil', () => {
    for (const { kod: dil } of DILLER) {
      aktifDiliKur(dil);
      const s = namazSozleri();
      expect(new Set(s.map((x) => x.id)).size).toBe(s.length);
      for (const x of s) {
        expect([dil, x.id, !!x.anlam && !x.anlam.includes('undefined'), !!x.arapca, !!x.an]).toEqual([dil, x.id, true, true, true]);
      }
      expect(kapilariHesapla(s, {}).length).toBeGreaterThanOrEqual(KAPI_SIRASI.length - 1);
    }
  });

  it('konuşma beş karşılık, Fâtiha altı ayet', () => {
    expect(FATIHA_KONUSMASI).toHaveLength(5);
    expect(FATIHA_ANLAM_TR).toHaveLength(6);
  });

  it('bozuk kayıt ayıklanır', () => {
    expect(gorulenleriNormalize({ secde: '2026-12-26', ruku: 5, '../x': '2026-12-26' })).toEqual({ secde: '2026-12-26' });
    expect(gorulenleriNormalize([1])).toEqual({});
    expect(gorulenleriNormalize(null)).toEqual({});
  });
});
