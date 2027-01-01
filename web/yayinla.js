/**
 * Bilgisayar sürümünü yayınlar: önce `npx expo export --platform web --output-dir web/dist`, sonra
 *   NODE_USE_ENV_PROXY=1 CLOUDFLARE_API_TOKEN=… CLOUDFLARE_ACCOUNT_ID=… node web/yayinla.js
 * Ayrıntı: docs/ajan/web.md > Yayın.
 */
const fs = require('fs');
const path = require('path');

const ALAN = 'namaz.furkanisikay.com';
const AD = 'namaz-akisi-web';
const DIZIN = path.join(__dirname, 'dist');
const { CLOUDFLARE_API_TOKEN: BELIRTEC, CLOUDFLARE_ACCOUNT_ID: HESAP } = process.env;

async function api(yol, secenek = {}) {
  for (let deneme = 1; ; deneme++) {
    const y = await fetch(`https://api.cloudflare.com/client/v4${yol}`, {
      ...secenek,
      headers: { Authorization: `Bearer ${BELIRTEC}`, ...secenek.headers },
    }).catch((e) => ({ status: 599, json: async () => ({ errors: [String(e)] }) }));
    const g = await y.json().catch(() => ({}));
    if (g.success) return g.result;
    if (deneme === 4 || (y.status < 500 && y.status !== 429)) throw new Error(`${yol}: ${y.status} ${JSON.stringify(g.errors)}`);
    await new Promise((c) => setTimeout(c, deneme * 2000));
  }
}

(async () => {
  const taban = `/accounts/${HESAP}`;
  const kova = `${taban}/r2/buckets`;
  if (!(await api(kova)).buckets.some((b) => b.name === AD)) {
    await api(kova, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: AD }) });
  }

  const dosyalar = fs.readdirSync(DIZIN, { recursive: true, withFileTypes: true }).filter((d) => d.isFile())
    .map((d) => path.relative(DIZIN, path.join(d.parentPath, d.name)).split(path.sep).join('/'));
  const yukle = (ad) =>
    api(`${kova}/${AD}/objects/${ad.split('/').map(encodeURIComponent).join('/')}`, { method: 'PUT', body: fs.readFileSync(path.join(DIZIN, ad)) });
  // index.html en son: yeni sayfa, dosyaları hazır olmadan açılmasın. Eski dosyalar silinmez, açık sayfalar onları ister.
  const sira = dosyalar.filter((d) => d !== 'index.html');
  await Promise.all(Array.from({ length: 8 }, async () => {
    for (let ad; (ad = sira.pop()); ) await yukle(ad);
  }));

  const form = new FormData();
  form.append('metadata', JSON.stringify({
    main_module: 'sunucu.js',
    compatibility_date: '2026-12-01',
    bindings: [{ type: 'r2_bucket', name: 'DEPO', bucket_name: AD }],
  }));
  form.append('sunucu.js', new Blob([fs.readFileSync(path.join(__dirname, 'sunucu.js'))], { type: 'application/javascript+module' }), 'sunucu.js');
  await api(`${taban}/workers/scripts/${AD}`, { method: 'PUT', body: form });
  await yukle('index.html');
  const [bolge] = await api(`/zones?name=${ALAN.split('.').slice(1).join('.')}`);
  await api(`${taban}/workers/domains`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ hostname: ALAN, service: AD, zone_id: bolge.id, environment: 'production' }),
  });
  console.log(`${dosyalar.length} dosya yayında: https://${ALAN}`);
})().catch((e) => {
  console.error(e.message);
  process.exit(1);
});
