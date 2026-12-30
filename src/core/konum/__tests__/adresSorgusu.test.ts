import { readFileSync } from 'fs';
import { execFileSync } from 'child_process';
import { join } from 'path';
import { adresSorguKoordinati } from '../adresSorgusu';

const KOK = join(__dirname, '../../../..');

it('koordinat yaklaşık 1 km’ye yuvarlanır', () => {
  expect(adresSorguKoordinati(41.03691, -28.98549)).toEqual({ latitude: 41.04, longitude: -28.99 });
});

it('NÖBETÇİ: her adres sorgusu yuvarlanmış koordinatla yapılır', () => {
  const dosyalar = execFileSync('git', ['grep', '-l', 'reverseGeocodeAsync(', '--', 'src', ':!*__tests__*'], { cwd: KOK, encoding: 'utf8' }).trim().split('\n');
  const cagrilar = dosyalar.flatMap((d) => readFileSync(join(KOK, d), 'utf8').match(/reverseGeocodeAsync\([^)]*/g) ?? []);
  expect(cagrilar.length).toBeGreaterThanOrEqual(3);
  expect(cagrilar.filter((c) => !c.startsWith('reverseGeocodeAsync(adresSorguKoordinati('))).toEqual([]);
});
