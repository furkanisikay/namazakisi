import { createHash } from 'crypto';
import { readdirSync, readFileSync } from 'fs';
import { join } from 'path';
import { namazRehberiVarMi } from '../namazRehberi';

const kok = join(__dirname, '../../../..');
const oku = (yol: string) => readFileSync(join(kok, yol), 'utf8');

describe('3B namaz rehberi', () => {
  it('yalnız Türkçe arayüzde görünür', () => {
    expect(namazRehberiVarMi('tr')).toBe(true);
    expect(namazRehberiVarMi('en')).toBe(false);
  });

  // Paket elle üretilir: kaynak değişip `npm run paketle --prefix scripts/rehber` unutulursa burada düşer.
  it('paketlenmiş sayfa bugünkü kaynaktan üretilmiş', () => {
    const dizin = join(kok, 'scripts/rehber/kaynak');
    const ozet = createHash('sha256');
    for (const ad of readdirSync(dizin).sort()) ozet.update(ad).update(readFileSync(join(dizin, ad)).filter((b) => b !== 13));
    expect(oku('assets/rehber/sayfa.html')).toContain(`<!--kaynak:${ozet.digest('hex')}-->`);
  });

  it('sayfa internete çıkmaz', () => {
    const kaynak = oku('scripts/rehber/kaynak/sayfa.html');
    expect(kaynak).toContain("default-src 'none'");
    expect(kaynak).not.toMatch(/<(script|link|img)[^>]+https?:/);
  });
});
