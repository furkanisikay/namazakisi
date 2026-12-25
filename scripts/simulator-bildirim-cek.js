#!/usr/bin/env node
/**
 * iPhone bildirimlerinin GERCEK sistem kareleri: kilit ekraninda kapali ve basili tutulmus hal.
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
const uzunluk = (o) => o.kart.buyuk.length + (o.kart.cumle ?? o.govde).length + (o.kart.kunye ?? '').length;
const enUzun = (onEk) => hepsi.filter((o) => o.ad.startsWith(onEk)).sort((a, b) => uzunluk(b) - uzunluk(a))[0];
/** `iosGorunusu` ile ayni eslesme (nobetci: iosBildirimGorunusu.test.ts). */
const yuk = (o, dugmeli) => ({
    baslik: o.kart.buyuk,
    altBaslik: o.kart.ust === o.kart.buyuk ? undefined : o.kart.ust,
    govde: o.kart.cumle ? [o.kart.cumle, o.kart.kunye].filter(Boolean).join('\n') : o.govde,
    resim: o.resim,
    dugme: dugmeli ? o.kildim : undefined,
});
const TURLER = ['muhafiz-ikindi', 'muhafiz-imsak', 'vakit-girdi', 'camiye', 'cuma', 'takvim-kaplar', 'sahur', 'nafile-teheccud', 'yatis', 'gun-sonu', 'konum'];
const DUGMELI = /muhafiz|yatis/;

const isler = [];
for (const tur of TURLER) isler.push(['tr', tur, 'light', 'large']);
for (const tur of ['muhafiz-ikindi', 'sahur', 'yatis']) isler.push(['tr', tur, 'dark', 'large']);
for (const dil of ['de', 'ta', 'ar']) {
    isler.push([dil, 'muhafiz', 'light', 'large'], [dil, 'konum', 'light', 'large']);
}
for (const dil of ['tr', 'de', 'ta']) isler.push([dil, 'muhafiz', 'light', 'extra-extra-extra-large']);

const kilidiAc = () => s.idb('ui', 'swipe', '220', '950', '220', '300', '--duration', '0.3');

(async () => {
    let izinVerildi = false;
    let kare = 0;
    for (const [dil, tur, tema, yazi] of isler) {
        const o = enUzun(`${dil}-${tur}`);
        const ad = [dil, tur, tema === 'dark' && 'koyu', yazi !== 'large' && 'buyukyazi'].filter(Boolean).join('-');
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
            execFileSync('xcrun', ['simctl', 'launch', UDID, BUNDLE], {
                env: { ...process.env, SIMCTL_CHILD_ORNEK: JSON.stringify(yuk(o, DUGMELI.test(tur))) },
                stdio: 'inherit',
            });
            if (!izinVerildi) {
                await s.bekle(3000);
                izinVerildi = await s.dokun(await s.agac('izin'), /^(Allow|İzin Ver)$/, 'bildirim izni', { bekle: 500 });
            } else {
                await s.bekle(800);
            }
            s.idb('ui', 'button', 'LOCK');
            await s.bekle(7500);
            s.cek(`${ad}-1-kapali`);
            if (SAAT && kare === 0) s.simctl('io', SAAT, 'screenshot', path.join(cikis, 'saat-1-gelen.png'));
            const ogeler = await s.agac(ad);
            const bildirim = s.bul(ogeler, new RegExp(o.kart.buyuk.slice(0, 12).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
            const c = bildirim ? s.cerceve(bildirim) : { x: 20, y: 740, w: 400, h: 90 };
            if (!bildirim) console.error('  bildirim agacta yok, sabit yere basilacak');
            s.idb('ui', 'tap', String(Math.round(c.x + c.w / 2)), String(Math.round(c.y + c.h / 2)), '--duration', '1.2');
            await s.bekle(2500);
            s.cek(`${ad}-2-acik`);
            await s.agac(`${ad}-acik`);
            if (SAAT && kare === 0) s.simctl('io', SAAT, 'screenshot', path.join(cikis, 'saat-2-sonra.png'));
            kare += 1;
            s.idb('ui', 'tap', '220', '30');
            await s.bekle(800);
            kilidiAc();
            await s.bekle(1200);
        } catch (e) {
            console.error(`UYARI: ${ad} dustu: ${e.message}`);
        }
    }
    process.exit(kare ? 0 : 1);
})();
