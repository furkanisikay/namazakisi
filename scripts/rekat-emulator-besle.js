#!/usr/bin/env node
/**
 * Rekât sayma: hareket fikstürünü emülatörün algılayıcılarına 50 Hz oynatır (telefon ve saat).
 * node scripts/rekat-emulator-besle.js <kayit> <karePrefix> [--son sn] [--cep]
 * `--cep`: başta yakınlık "cepte", sonda "çıktı" yapılır. Her rekâttan sonra `<prefix>-<n>.png` çekilir.
 */
const { execFile } = require('child_process');
const fs = require('fs');
const net = require('net');
const os = require('os');
const path = require('path');

const [ad, onek] = process.argv.slice(2);
const sonIx = process.argv.indexOf('--son');
const cep = process.argv.includes('--cep');
const { hz, ornekler } = JSON.parse(fs.readFileSync(path.join(__dirname, '../android/ortak-test/resources/rekat-ornekleri.json'), 'utf8'));
const kayit = ornekler.find((o) => o.ad === ad);
if (!kayit || !onek) throw new Error(`Kayit ya da onek yok: ${ad}`);
const veri = Buffer.from(kayit.veri, 'base64');
const n = Math.min(veri.length / 12, sonIx > 0 ? Number(process.argv[sonIx + 1]) * hz : Infinity);
const deger = (i, k) => veri.readInt16LE(i * 12 + k * 2) / (k < 3 ? 1000 : 2000);
const uclu = (i, k) => [0, 1, 2].map((j) => deger(i, k + j)).join(':');
const bekle = (ms) => new Promise((r) => setTimeout(r, ms));

const kareler = kayit.olaylar
    .filter(([, tur]) => tur === 'rekat' || tur === 'bitti')
    .map(([i], sira) => ({ i: i + 2.5 * hz, dosya: `${onek}-${sira + 1}.png` }))
    .filter((k) => k.i < n);
const cek = (dosya) =>
    execFile('adb', ['exec-out', 'screencap', '-p'], { encoding: 'buffer', maxBuffer: 64e6 }, (hata, png) =>
        hata ? console.log(`UYARI: ${dosya}: ${hata.message}`) : fs.writeFileSync(dosya, png)
    );

(async () => {
    const kapi = Number((process.env.ANDROID_SERIAL || 'emulator-5554').split('-')[1]);
    const s = net.connect(kapi, '127.0.0.1');
    let hatalar = 0;
    s.on('data', (d) => { if (/KO:/.test(d) && hatalar++ < 3) console.log(`UYARI: ${String(d).trim()}`); });
    await new Promise((r, x) => s.once('connect', r).once('error', x));
    s.write(`auth ${fs.readFileSync(path.join(os.homedir(), '.emulator_console_auth_token'), 'utf8').trim()}\n`);
    const ver = (i, durgun) => s.write(`sensor set acceleration ${uclu(i, 0)}\nsensor set gyroscope ${durgun ? '0:0:0' : uclu(i, 3)}\n`);
    await bekle(500);
    if (cep) s.write('sensor set proximity 0\n');
    ver(0, true);
    await bekle(5000);
    const bas = Date.now();
    let son = -1;
    let gonderilen = 0;
    while (son < n - 1) {
        const i = Math.min(n - 1, Math.floor(((Date.now() - bas) / 1000) * hz));
        if (i !== son) { ver(i); son = i; gonderilen++; }
        while (kareler.length && kareler[0].i <= i) cek(kareler.shift().dosya);
        await bekle(5);
    }
    ver(n - 1, true);
    if (cep) { await bekle(1000); s.write('sensor set proximity 1\n'); }
    await bekle(4000);
    s.end('quit\n');
    console.log(`rekat ${ad}: ${gonderilen}/${n} ornek, ${Math.round((Date.now() - bas) / 1000)} sn`);
})();
