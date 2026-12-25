// gecici deney
const { execFileSync } = require('child_process');
const { idbOlustur } = require('./simulator-idb');
const [cikis, UDID, SURUM] = process.argv.slice(2);
const BUNDLE = 'com.furkanisikay.namazakisi.onizleme';
const s = idbOlustur({ cikis, udid: UDID, bundle: BUNDLE });
const t0 = Date.now();
const gun = (x) => console.log(`[${((Date.now() - t0) / 1000).toFixed(1)}] ${x}`);
const cek = (ad) => { s.simctl('io', UDID, 'screenshot', `${cikis}/${SURUM}-${ad}.png`); gun(`kare ${ad}`); };
const ac = (ek) => {
    try { s.simctl('terminate', UDID, BUNDLE); } catch { /* */ }
    execFileSync('xcrun', ['simctl', 'launch', UDID, BUNDLE], { env: { ...process.env, SIMCTL_CHILD_ORNEK: JSON.stringify({
        baslik: '19 dakika kaldı', altBaslik: 'İkindi çıkıyor', govde: 'Dünya biraz beklesin, namazın beklemesin.', resim: 'ikindi_son', dugme: 'Kıldım', ...ek }) }, stdio: 'inherit' });
    gun('acildi');
};
const dene = (ad, f) => { try { f(); } catch (e) { gun(`HATA ${ad}: ${e.message}`); } };
(async () => {
    ac({});
    await s.bekle(6000);
    dene('izin', () => cek('0-izin'));
    await s.dokun(await s.agac('izin'), /^(Allow|İzin Ver)$/, 'izin', { bekle: 300 });
    s.idb('ui', 'button', 'LOCK');
    gun('kilit');
    await s.bekle(22000);
    cek('1-kilit');
    const o = await s.agac('kilit'); gun('agac');
    const b = s.bul(o, /19 dakika/, { tur: 'Button' });
    if (b) {
        const c = s.cerceve(b), x = Math.round(c.x + c.w / 2), y = Math.round(c.y + c.h / 2);
        dene('basili', () => s.idb('ui', 'tap', String(x), String(y), '--duration', '1.5')); gun('basildi');
        await s.bekle(1200); cek('2-kilit-basili');
    }
    // on planda bant
    for (const [ad, ek] of [['png', { tur: 'png' }], ['jpg', {}]]) {
        ac(ek);
        await s.bekle(3000); dene('x', () => cek(`3-${ad}-acilis`));
        // kilit acilmadiysa yukari kaydir
        dene('kaydir', () => s.idb('ui', 'swipe', '220', '940', '220', '300', '--duration', '0.3'));
        await s.bekle(1000);
        ac(ek);
        for (let i = 0; i < 9; i++) { await s.bekle(1500); cek(`4-${ad}-bant-${i}`); }
        dene('cek', () => s.idb('ui', 'swipe', '220', '110', '220', '500', '--duration', '0.5'));
        await s.bekle(1000); cek(`5-${ad}-bant-cekildi`);
        // bildirim merkezi
        dene('merkez', () => s.idb('ui', 'swipe', '100', '2', '100', '700', '--duration', '0.5'));
        await s.bekle(1500); cek(`6-${ad}-merkez`);
        const m = s.bul(await s.agac(`merkez-${ad}`), /19 dakika/, { tur: 'Button' });
        if (m) {
            const c = s.cerceve(m);
            dene('basili', () => s.idb('ui', 'tap', String(Math.round(c.x + c.w / 2)), String(Math.round(c.y + c.h / 2)), '--duration', '1.5'));
            await s.bekle(1500); cek(`7-${ad}-merkez-basili`);
        }
    }
    console.log(s.simctl('spawn', UDID, 'log', 'show', '--last', '10m', '--style', 'compact', '--predicate',
        'eventMessage CONTAINS "ONIZLEME" OR eventMessage CONTAINS[c] "thumbnail" OR process CONTAINS[c] "thumbnail"').split('\n').map((x) => x.slice(0, 600)).slice(-150).join('\n'));
})();
