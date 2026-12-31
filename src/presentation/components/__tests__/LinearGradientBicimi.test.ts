import { execFileSync } from 'child_process';
import { readFileSync } from 'fs';

// NativeWind, expo-linear-gradient'e className uygulamaz: biçim sessizce düşer.
it('LinearGradient className almaz', () => {
  const dosyalar = execFileSync('git', ['grep', '-l', '<LinearGradient', '--', 'src/*.tsx'], { encoding: 'utf8' })
    .trim()
    .split('\n');
  const hatali = dosyalar.filter((d) =>
    (readFileSync(d, 'utf8').match(/<LinearGradient(?:=>|[^>])*>/g) ?? []).some((e) => e.includes('className='))
  );
  expect(dosyalar.length).toBeGreaterThan(0);
  expect(hatali).toEqual([]);
});
