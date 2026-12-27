import { aktifDiliKur, aktifDilSifirla } from '../../dil/aktifDil';
import { DILLER } from '../../dil/diller';
import { kutuSozleri, namazSozleri } from '../namazSozu';

afterEach(() => aktifDilSifirla());

it('dünden başlar, gün gün değişir; ertesi gün yeniden yazılınca aynı günün sözü değişmez', () => {
  const k = kutuSozleri('2026-12-26', 9);
  expect(Object.keys(k)).toHaveLength(9);
  expect(Object.keys(k)[0]).toBe('2026-12-25');
  expect(k['2026-12-27'].anlam).not.toBe(k['2026-12-26'].anlam);
  expect(kutuSozleri('2026-12-27', 9)['2026-12-27']).toEqual(k['2026-12-27']);
});

it('her dilde her sözün anlamı ve Arapçası dolu, kimlik tekil', () => {
  for (const { kod: dil } of DILLER) {
    aktifDiliKur(dil);
    const s = namazSozleri();
    expect(new Set(s.map((x) => x.id)).size).toBe(s.length);
    for (const x of s) {
      expect([dil, x.id, !!x.anlam && !x.anlam.includes('undefined'), !!x.arapca, !!x.an]).toEqual([dil, x.id, true, true, true]);
    }
  }
});
