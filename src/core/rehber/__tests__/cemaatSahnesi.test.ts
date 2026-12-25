import { gecikme, yerlesim } from '../../../../scripts/rehber/kaynak/cemaat.js';

describe('cemaat sahnesi', () => {
  test('kimse imamı geçmez ve saf aynı anda kıpırdamaz', () => {
    for (let no = 0; no < 60; no++) {
      const g = [0, 1, 2, 3, 4].map((i) => gecikme(i, no));
      expect(Math.min(...g)).toBeGreaterThanOrEqual(0.5);
      expect(Math.max(...g)).toBeLessThan(1.1);
      expect(new Set(g.map((x) => x.toFixed(3))).size).toBeGreaterThan(3);
    }
  });

  test.each(['erkek', 'kadin'])('%s: imam önde, saflar arkasında, kadınlar en arkada', (cins) => {
    const d = yerlesim({ cins, tur: 2, b: { id: 'farz' } }, {}, { erkek: 1, kadin: 2 });
    const [imam, ...saf] = d.es;
    expect(imam.kim).toBe('imam');
    for (const e of saf) expect(e.y).toBeGreaterThan(imam.y);
    const erkekler = saf.filter((e: { kim: string }) => e.kim === 'erkek');
    expect(erkekler).toHaveLength(2);
    // kıble -y: kadın kişi (0) erkek safının arkasında, erkek kişi onlarla aynı safta
    for (const e of erkekler) expect(e.y)[cins === 'kadin' ? 'toBeLessThan' : 'toBeCloseTo'](0);
    for (const e of saf.filter((x: { kim: string }) => x.kim === 'kadin')) expect(e.y).toBe(0);
  });
});
