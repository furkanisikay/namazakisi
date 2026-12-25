import { createHash } from 'crypto';
import { readdirSync, readFileSync } from 'fs';
import { join } from 'path';

const kok = join(__dirname, '../../../..');
const oku = (yol: string) => readFileSync(join(kok, yol), 'utf8');

describe('3B namaz rehberi', () => {
  // Satır atan ya da yanlış işlev yazan bir çeviri tip denetiminden geçer, sayfada boşluk olarak görünür.
  it('her dilde rehber metni eksiksiz', () => {
    const dizin = join(kok, 'src/core/dil/sozluk');
    const diller = readdirSync(dizin, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name);
    expect(diller.length).toBeGreaterThanOrEqual(78);
    const duz = (o: unknown, yol = ''): [string, string][] =>
      typeof o === 'object' && o ? Object.entries(o).flatMap(([a, b]) => duz(b, `${yol}.${a}`)) : [[yol, String(o)]];
    const yerTutucular = (m: string) => (m.match(/\{\w+\}/g) ?? []).sort().join();
    const metinler = (dil: string) => duz(Object.values(jest.requireActual(join(dizin, dil, 'rehber')))[0]);
    const kaynak = new Map(metinler('tr'));
    for (const dil of diller) {
      const hatali = metinler(dil).filter(([yol, m]) => m.trim() !== m || (!m && kaynak.get(yol)) || yerTutucular(m) !== yerTutucular(kaynak.get(yol) ?? ''));
      expect([dil, hatali]).toEqual([dil, []]);
    }
  });

  // Paket elle üretilir: kaynak değişip `npm run paketle --prefix scripts/rehber` unutulursa burada düşer.
  it('paketlenmiş sayfa bugünkü kaynaktan üretilmiş', () => {
    const ozet = createHash('sha256');
    for (const dizin of ['scripts/rehber/kaynak', 'src/core/rehber'].map((d) => join(kok, d)))
      for (const ad of readdirSync(dizin).filter((a) => a.includes('.')).sort()) ozet.update(ad).update(readFileSync(join(dizin, ad)).filter((b) => b !== 13));
    expect(oku('assets/rehber/sayfa.html')).toContain(`<!--kaynak:${ozet.digest('hex')}-->`);
  });

  // Dün camide "imama uyarak" seçen, bugün evde tek başına Fâtiha'yı atlamasın.
  it('imama uyma seçimi saklanmaz', () => {
    const kaynak = oku('scripts/rehber/kaynak/uygulama.js');
    expect(kaynak).toContain('imam: !!ayar.camide,');
    expect(kaynak).not.toMatch(/sakla\('imam'|saklanan\.imam/);
  });

  it('sayfa internete çıkmaz', () => {
    const kaynak = oku('scripts/rehber/kaynak/sayfa.html');
    expect(kaynak).toContain("default-src 'none'");
    expect(kaynak).not.toMatch(/<(script|link|img)[^>]+https?:/);
  });
});
