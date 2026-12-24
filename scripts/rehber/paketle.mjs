/**
 * 3B namaz rehberinin sayfasını tek dosyaya paketler: `kaynak/` → `assets/rehber/sayfa.html`.
 *
 *   npm ci --prefix scripts/rehber && npm run paketle --prefix scripts/rehber
 *
 * Sayfa `file://`'dan açılır: ES modülü, `fetch` ve ağ yoktur; betik klasik (iife), stil ve
 * küçük resimler gömülüdür. Büyük veri (`assets/rehber/*.bin`, klasik betik biçiminde)
 * pakete girmez, sayfa onu `<script>` ile yükler.
 */
import { build } from 'esbuild';
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const yol = (g) => fileURLToPath(new URL(g, import.meta.url));
const { outputFiles } = await build({
  entryPoints: [yol('kaynak/uygulama.js')],
  bundle: true,
  minify: true,
  write: false,
  format: 'iife',
  target: ['chrome100', 'safari16.4'],
  charset: 'utf8',
  legalComments: 'inline', // three.js MIT bildirimi pakette kalır
  loader: { '.webp': 'dataurl' },
});
// `</script` betiği erken kapatır; işlev biçimli replace `$&` kalıplarını yorumlamaz.
const betik = outputFiles[0].text.replaceAll('</script', '<\\/script');
const html = readFileSync(yol('kaynak/sayfa.html'), 'utf8');
if (!html.includes('<!--BETIK-->')) throw new Error('sayfa.html içinde <!--BETIK--> yok');
// Kaynağın özeti: paketlemeyi unutan değişikliği `namazRehberi.test.ts` yakalar (satır sonu farkı sayılmaz).
const ozet = createHash('sha256');
for (const dizin of ['kaynak/', '../../src/core/rehber/']) // sayfa namaz sırasını ve okunanları uygulamayla ortak kullanır
  for (const ad of readdirSync(yol(dizin)).filter((x) => x.includes('.')).sort()) ozet.update(ad).update(readFileSync(yol(dizin + ad)).filter((b) => b !== 13));
writeFileSync(
  yol('../../assets/rehber/sayfa.html'),
  html.replace('<!--BETIK-->', () => `<script>${betik}</script><!--kaynak:${ozet.digest('hex')}-->`)
);
console.log(`assets/rehber/sayfa.html yazıldı (${Math.round(betik.length / 1024)} KB betik)`);
