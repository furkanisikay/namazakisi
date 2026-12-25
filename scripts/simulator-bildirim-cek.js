#!/usr/bin/env node
/**
 * iPhone bildirimlerinin GERCEK sistem kareleri: bant, asagi cekilip acilmis hal ve kilit ekrani.
 * Kapali bildirimin kucuk resmi simulatorde CIZILMEZ (docs/ajan/ios.md "Resimli bildirim").
 * Ornekler uygulamanin kendi ureticilerinden gelir (`KART_OLCUM_DOSYASI=… npx jest kartSigma`).
 *
 * Kullanim: simulator-bildirim-cek.js <cikis> <ornekler.json> --udid <UDID> --bundle <id> [--saat <saat UDID>]
 */
const { execFileSync } = require('child_process');
const fs = require('fs');
const path = require('path');
const { idbOlustur } = require('./simulator-idb');

const [cikis, ornekDosyasi] = process.argv.slice(2);
const arg = (ad) => {
    const i = process.argv.indexOf(`--${ad}`);
    return i >= 0 ? process.argv[i + 1] : null;
};
const UDID = arg('udid');
const BUNDLE = arg('bundle');
const SAAT = arg('saat');
fs.mkdirSync(cikis, { recursive: true });
const s = idbOlustur({ cikis, udid: UDID, bundle: BUNDLE });

const hepsi = JSON.parse(fs.readFileSync(ornekDosyasi, 'utf8'));
const uzunluk = (o) => o.kart.buyuk.length + o.iosGovde.length;
const enUzun = (onEk) => hepsi.filter((o) => o.ad.startsWith(onEk)).sort((a, b) => uzunluk(b) - uzunluk(a))[0];
/** `iosGorunusu` ile ayni eslesme (nobetci: iosBildirimGorunusu.test.ts). */
const yuk = (o, dugmeli, paketten) => ({
    baslik: o.kart.buyuk,
    altBaslik: o.kart.ust === o.kart.buyuk ? undefined : o.kart.ust,
    govde: o.iosGovde,
    resim: o.resim,
    dugme: dugmeli ? o.kildim : undefined,
    paketten,
});
const TURLER = ['muhafiz-ikindi', 'muhafiz-imsak', 'vakit-girdi', 'camiye', 'cuma', 'takvim-kaplar', 'sahur', 'nafile-teheccud', 'yatis-muhasebeTek', 'gun-sonu', 'konum'];
const DUGMELI = /muhafiz|yatis/;

const isler = [];
for (const tur of TURLER) isler.push(['tr', tur, 'light', 'large']);
for (const tur of ['muhafiz-ikindi', 'sahur', 'yatis-muhasebeTek']) isler.push(['tr', tur, 'dark', 'large']);
for (const dil of ['de', 'ta', 'ar']) {
    isler.push([dil, 'muhafiz', 'light', 'large'], [dil, 'konum', 'light', 'large']);
}
for (const dil of ['tr', 'de', 'ta']) isler.push([dil, 'muhafiz', 'light', 'extra-extra-extra-large']);
isler.push(['tr', 'muhafiz-ikindi', 'light', 'large', true]);

/** Isler paralel kosulara bolunur: `--parca 0/4`. */
const [parca, parcaSayisi] = (arg('parca') ?? '0/1').split('/').map(Number);
const KAPSAYICI = () => s.simctl('get_app_container', UDID, BUNDLE, 'data').trim();

(async () => {
    let izinVerildi = false;
    let kare = 0;
    for (const [dil, tur, tema, yazi, paketten] of isler.filter((_, i) => i % parcaSayisi === parca)) {
        const o = enUzun(`${dil}-${tur}`);
        const ad = [dil, tur, tema === 'dark' && 'koyu', yazi !== 'large' && 'buyukyazi', paketten && 'paketten'].filter(Boolean).join('-');
        if (!o) {
            console.error(`UYARI: ornek yok: ${ad}`);
            continue;
        }
        console.log(`\n=== ${ad} ===`);
        try {
            s.simctl('ui', UDID, 'appearance', tema);
            s.simctl('ui', UDID, 'content_size', yazi);
            try {
                s.simctl('terminate', UDID, BUNDLE);
            } catch {
                /* acik degil */
            }
            const geldi = path.join(KAPSAYICI(), 'Documents', 'geldi');
            fs.rmSync(geldi, { force: true });
            execFileSync('xcrun', ['simctl', 'launch', UDID, BUNDLE], {
                env: { ...process.env, SIMCTL_CHILD_ORNEK: JSON.stringify(yuk(o, DUGMELI.test(tur), paketten)) },
                stdio: 'inherit',
            });
            if (!izinVerildi) {
                await s.bekle(3000);
                izinVerildi = await s.dokun(await s.agac('izin'), /^(Allow|İzin Ver)$/, 'bildirim izni', { bekle: 0 });
            }
            const son = Date.now() + 60000;
            while (!fs.existsSync(geldi) && Date.now() < son) await s.bekle(150);
            if (!fs.existsSync(geldi)) {
                console.error(`UYARI: bildirim gelmedi: ${ad}`);
                s.cek(`${ad}-gelmedi`);
                continue;
            }
            const gelis = Date.now();
            await s.bekle(700);
            s.cek(`${ad}-1-bant`);
            s.idb('ui', 'swipe', '220', '100', '220', '500', '--duration', '0.4');
            await s.bekle(1200);
            s.cek(`${ad}-2-acik`);
            // Ikinci bildirim kilitli ekrana duser (ilkinden 25 sn sonra) ve esli saate yonlenir.
            s.idb('ui', 'button', 'LOCK');
            await s.bekle(Math.max(0, gelis + 28000 - Date.now()));
            s.cek(`${ad}-3-kilit`);
            if (SAAT) s.simctl('io', SAAT, 'screenshot', path.join(cikis, `saat-${ad}.png`));
            kare += 1;
        } catch (e) {
            console.error(`UYARI: ${ad} dustu: ${e.message}`);
        }
    }
    // Ek depoya girdi mi, SpringBoard ne dedi: resim gorunmezse sebep burada.
    try {
        console.log(
            s.simctl('spawn', UDID, 'log', 'show', '--last', '20m', '--style', 'compact', '--predicate',
                'eventMessage CONTAINS "ONIZLEME" OR eventMessage CONTAINS[c] "attachment"').split('\n').slice(-60).join('\n'),
        );
    } catch (e) {
        console.error(`gunluk alinamadi: ${e.message}`);
    }
    process.exit(kare ? 0 : 1);
})();
