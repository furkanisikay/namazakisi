/**
 * Açılış nöbetçisi: ekranlar yalnız tembel yükleyicilerden (`ekranYukle`) gelir. Tek bir düz `import`
 * o ekranın bütün bağımlılıklarını her açılışta çalıştırır.
 */
import * as fs from 'fs';
import * as path from 'path';

const oku = (yol: string) => fs.readFileSync(path.join(__dirname, '../../..', yol), 'utf8');
/** Dosyanın düz `import … from` / `export … from` yolları (tip aktarımları hariç: derlemede silinir). */
const duzYollar = (kod: string) =>
  [...kod.matchAll(/^(?:import|export)\s+(?!type\b)[^;]*?from\s+'([^']+)'/gm)].map((e) => e[1]);

it('ekran kaydı hiçbir ekranı düz import etmez', () => {
  const kod = oku('src/presentation/screens/index.ts');
  expect(duzYollar(kod)).toEqual([]);
  expect(kod.match(/require\('/g)?.length).toBeGreaterThan(50);
});

it.each(['App.tsx', 'src/navigation/AppNavigator.tsx'])('%s ekranları yalnız kayıt üzerinden alır', (dosya) => {
  expect(duzYollar(oku(dosya)).filter((y) => /presentation\/screens\/./.test(y))).toEqual([]);
});

it('ikon yazı tipi gezinme yüklenirken istenir (ilk ikonun çizilmesi beklenmez)', () => {
  expect(oku('src/navigation/AppNavigator.tsx')).toMatch(/^loadAsync\(FontAwesome5\.font\)/m);
});

it('Neler Yeni çevirileri düz import edilmez', () => {
  expect(duzYollar(oku('src/core/constants/yeniOzellikDili.ts'))).not.toContain('./yeniOzellikCevirileri');
});
