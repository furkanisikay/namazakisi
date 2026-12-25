import { execFileSync } from 'child_process';
import { readFileSync } from 'fs';

/** iPhone `uppercase` stilini Türkçe bilmeden uygular ("Seri" → "SERI"); expo gradyanı className almaz. */
const dosyalar = execFileSync('git', ['ls-files', 'src/presentation', 'src/navigation'], { encoding: 'utf8' })
  .split('\n')
  .filter((d) => d.endsWith('.tsx') && !d.includes('__tests__'));

it('uppercase yalnız marka adında kullanılır', () => {
  const ihlal = dosyalar.flatMap((d) =>
    readFileSync(d, 'utf8')
      .split('\n')
      .filter((s) => /className=.*\buppercase\b/.test(s) && !s.includes('m.marka') && !s.includes('text-white text-[10px]'))
      .map((s) => `${d}: ${s.trim()}`)
  );
  expect(ihlal).toEqual([]);
});

it('expo LinearGradient className almaz', () => {
  const ihlal = dosyalar.filter((d) => {
    const m = readFileSync(d, 'utf8');
    return m.includes("from 'expo-linear-gradient'") && /<LinearGradient\b[^<]*?\sclassName=/.test(m);
  });
  expect(ihlal).toEqual([]);
});
