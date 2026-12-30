import { createHash } from 'crypto';
import { readdirSync, readFileSync } from 'fs';
import { join } from 'path';
import { rehber } from '../../dil/sozluk/tr/rehber';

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

  // Sayfa düz JavaScript'tir, silinen anahtarı tsc görmez: ekranda "undefined" yazar.
  it('sayfanın istediği her metin sözlükte var', () => {
    const js = ['uygulama', 'secim'].map(ad => oku(`scripts/rehber/kaynak/${ad}.js`)).join('');
    const html = oku('scripts/rehber/kaynak/sayfa.html');
    const yollar = [...js.matchAll(/\bM((?:\.\w+)+)/g), ...html.matchAll(/data-m[ay]?="(\w+(?:\.\w+)+)"/g)].map(e => e[1].replace(/^\./, '').split('.'));
    const yok = yollar.filter(([a, b]) => {
      const dal = (rehber.sayfa as Record<string, unknown>)[a];
      return dal === undefined || (typeof dal === 'object' && b !== undefined && !(b in (dal as object)));
    });
    expect(yollar.length).toBeGreaterThan(50);
    expect(yok).toEqual([]);
  });

  // Android uzun basışta click göndermez: parmağını düğmede tutan kişinin dokunuşu boşa gidiyordu.
  it('düğme uzun basınca da çalışır', () => {
    expect(oku('scripts/rehber/kaynak/uygulama.js')).toMatch(/addEventListener\('contextmenu'[\s\S]*addEventListener\('pointerup'[^\n]*b\.click\(\)/);
  });

  it('panel altta ve panel yanda düzenlerinin koşulu betikte ve sayfada aynıdır', () => {
    const [, dar] = oku('scripts/rehber/kaynak/uygulama.js').match(/const dar = matchMedia\('([^']+)'\)/)!;
    expect(oku('scripts/rehber/kaynak/sayfa.html')).toContain(`@media${dar}{`);
  });

  it('sayfa internete çıkmaz', () => {
    const kaynak = oku('scripts/rehber/kaynak/sayfa.html');
    expect(kaynak).toContain("default-src 'none'");
    expect(kaynak).not.toMatch(/<(script|link|img)[^>]+https?:/);
  });

  // Öneksiz mask WebView 120'de geldi: eski telefonda metnin son satırı keskin kesiliyordu.
  it('mask öneki eksik kalmaz', () => {
    const css = oku('scripts/rehber/kaynak/sayfa.html');
    expect(css.match(/[;{]mask:/g)?.length).toBe(css.match(/-webkit-mask:/g)?.length);
  });
});
