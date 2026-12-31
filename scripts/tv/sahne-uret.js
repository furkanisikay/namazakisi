/**
 * Televizyonun hazır görsellerini çizer: vakit sahneleri, oda, seccadeler, özel anlar, afiş ve simge.
 *
 *   node scripts/tv/sahne-uret.js            hepsi
 *   node scripts/tv/sahne-uret.js rehber     yalnız namaz rehberinin duruş resimleri (3B sayfadan çekilir)
 *
 * Kaynak: scripts/tv/sahne/. Tarayıcı Playwright'tan gelir (projeye bağımlılık olarak EKLENMEDİ, genel kurulum yeter).
 * Çıktı tv/app/src/main/res altına yazılır; elle düzenlenmez.
 */
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');
const S = require('./sahne/sahneler');

const KOK = path.join(__dirname, '../..');
const RES = path.join(KOK, 'tv/app/src/main/res');
const b64 = (yol) => fs.readFileSync(yol).toString('base64');
const kat = (...svg) => svg.map((s) => s.replace('<svg ', '<svg style="position:absolute;inset:0;width:100%;height:100%" ')).join('');

const YESIL = '<linearGradient id="y" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#2fbb55"/><stop offset="1" stop-color="#07724a"/></linearGradient>';
const alev = (x, y, h) =>
  `<image href="data:image/webp;base64,${b64(path.join(__dirname, 'sahne/alev.webp'))}" x="${x}" y="${y}" width="${(h * 514) / 656}" height="${h}"/>`;
const afis = () =>
  `<svg viewBox="0 0 320 180"><defs>${YESIL}<radialGradient id="h"><stop offset="0" stop-color="#ffe9a0" stop-opacity=".42"/><stop offset="1" stop-color="#ffe9a0" stop-opacity="0"/></radialGradient></defs><rect width="320" height="180" fill="url(#y)"/><circle cx="238" cy="96" r="112" fill="url(#h)"/>${alev(172, 14, 166)}<g font-family="Saat" font-size="46" letter-spacing="-1.38" fill="#fff"><text x="24" y="86">Namaz</text><text x="24" y="133">Akışı</text></g></svg>`;
const simge = () => `<svg viewBox="0 0 100 100"><defs>${YESIL}</defs><rect width="100" height="100" fill="url(#y)"/>${alev(24.5, 17, 65)}</svg>`;

async function kaydet(sayfa, dosya, { kalite, saydam, kirp } = {}) {
  const png = await sayfa.screenshot({ omitBackground: !!saydam, clip: kirp });
  fs.mkdirSync(path.dirname(dosya), { recursive: true });
  if (dosya.endsWith('.png')) return fs.writeFileSync(dosya, png);
  const veri = await sayfa.evaluate(
    async ([p, k]) => {
      const r = new Image();
      r.src = 'data:image/png;base64,' + p;
      await r.decode();
      const t = document.createElement('canvas');
      t.width = r.width;
      t.height = r.height;
      t.getContext('2d').drawImage(r, 0, 0);
      return t.toDataURL('image/webp', k).split(',')[1];
    },
    [png.toString('base64'), kalite ?? 0.92],
  );
  fs.writeFileSync(dosya, Buffer.from(veri, 'base64'));
}

async function sahneler(tarayici) {
  const sayfa = await tarayici.newPage({ viewport: { width: 1920, height: 1080 } });
  const yazi = b64(path.join(RES, 'font/inter_display.otf'));
  const ciz = async (govde, en, boy) => {
    await sayfa.setViewportSize({ width: en, height: boy });
    await sayfa.setContent(
      `<style>@font-face{font-family:Saat;src:url(data:font/otf;base64,${yazi})}body{margin:0;background:transparent;font-family:Saat}</style><div style="position:relative;width:${en}px;height:${boy}px">${govde}</div>`,
    );
    await sayfa.evaluate(() => document.fonts.ready);
  };
  const cek = async (ad, govde, ek) => {
    await ciz(govde, 1920, 1080);
    await kaydet(sayfa, path.join(RES, `drawable-nodpi/${ad}.webp`), ek);
  };
  for (const v of Object.keys(S.V)) {
    await cek(`sahne_${v}`, kat(S.gok(v), S.yer(v)));
    await cek(`oda_${v}`, kat(S.oda(v)));
  }
  await cek('sahne_iftar', kat(S.iftar()));
  await cek('sahne_sahur', kat(S.sahur()));
  await cek('sahne_cuma', kat(S.cumaS()));
  await cek('sahne_bayram', kat(S.bayramS()));
  await cek('seccadeler', kat(S.seccadeler()), { saydam: true });
  await ciz(kat(afis()), 640, 360);
  await kaydet(sayfa, path.join(RES, 'drawable-xhdpi/banner.png'));
  for (const [yogunluk, b] of Object.entries({ mdpi: 48, hdpi: 72, xhdpi: 96, xxhdpi: 144, xxxhdpi: 192 })) {
    await ciz(kat(simge()), b, b);
    await kaydet(sayfa, path.join(RES, `mipmap-${yogunluk}/ic_launcher.webp`), { kalite: 1 });
  }
}

/** Telefondaki 3B rehberin duruşları; sahnenin yazısı ve düğmeleri gizlenip yalnız figür çekilir. */
async function rehber(tarayici) {
  require('sucrase/register');
  const { tr } = require(path.join(KOK, 'src/core/dil/sozluk/tr'));
  const R = `file://${path.join(KOK, 'assets/rehber')}/`;
  const DURUSLAR = ['niyet', 'tekbir', 'kiyam', 'ruku', 'kavme', 'secde', 'celse', 'kade'];
  for (const cins of ['erkek', 'kadin']) {
    const ayar = {
      yazi: [], dil: 'tr', rtl: false, metin: tr.rehber.sayfa, baslik: tr.rehber.baslik, rekat: ['1', '2'], rakamlar: '0123456789',
      adlar: { ...tr.kaza.adlar, ...tr.nafile.adlar }, kucuk: tr.kaza.kucuk, aciklama: {}, sesler: [], kabul: tr.samimiyet.kabulDuasi,
      simdi: { id: 'ikindi', saat: '15:28', saatler: { sabah: '06:48', ogle: '13:09', ikindi: '15:28', aksam: '17:48', yatsi: '19:15' } },
      veri: { ayetler: `${R}ayetler.bin`, oda: `${R}oda.bin`, erkek: `${R}erkek.bin`, kadin: `${R}kadin.bin` },
      tema: { koyu: false, zemin: '#FFFFFF', yazi: '#212121', soluk: '#757575', cizgi: '#E0E0E0' },
      saklanan: { ipucu: true, sesli: true, cins, isaret: false },
    };
    const sayfa = await tarayici.newPage({ viewport: { width: 1408, height: 792 } });
    await sayfa.addInitScript((n) => {
      window.ReactNativeWebView = { postMessage: () => {}, injectedObjectJson: () => JSON.stringify(n) };
    }, ayar);
    await sayfa.goto(`${R}sayfa.html`);
    await sayfa.waitForFunction(() => window.rehber?.H.hazir, null, { timeout: 120000, polling: 100 });
    await sayfa.addStyleTag({ content: '#cubuk,#panel,.ust,.odak,#ipucu,#isaret,#bildir{display:none!important}#sahne{position:fixed!important;inset:0!important;width:100vw!important;height:100vh!important}' });
    await sayfa.evaluate(() => { window.rehber.kur('ikindi', 1); window.dispatchEvent(new Event('resize')); });
    await sayfa.waitForTimeout(1000);
    for (const durus of DURUSLAR) {
      await sayfa.evaluate((d) => {
        const r = window.rehber;
        r.git(r.H.a.findIndex((a) => a.durus === d));
        r.H.t = 7; r.H.oyna = false; r.H.ani = true;
        for (let k = 0; k < 4; k++) r.kare(0, k);
      }, durus);
      await kaydet(sayfa, path.join(RES, `drawable-nodpi/rehber_${cins}_${durus}.webp`), { kalite: 0.86, kirp: { x: 79, y: 34, width: 1280, height: 720 } }); // soldaki pencere kenarı dışarıda kalır
    }
    await sayfa.close();
  }
}

(async () => {
  const tarayici = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--allow-file-access-from-files'] });
  try {
    if (process.argv[2] !== 'rehber') await sahneler(tarayici);
    if (!process.argv[2] || process.argv[2] === 'rehber') await rehber(tarayici);
  } finally {
    await tarayici.close();
  }
})();
