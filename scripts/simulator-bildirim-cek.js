#!/usr/bin/env node
/**
 * iPhone bildirimlerinin GERCEK sistem kareleri: bant, asagi cekilip acilmis hal ve kilit ekrani.
 * Kapali bildirimin kucuk resmi simulatorde CIZILMEZ (docs/ajan/ios.md "Resimli bildirim").
 * Ornekler uygulamanin kendi ureticilerinden gelir (`KART_OLCUM_DOSYASI=… npx jest kartSigma`).
 *
 * Kullanim: simulator-bildirim-cek.js <cikis> <ornekler.json> --udid <UDID> --bundle <id> [--pano <ornekler.json>] [--saat <saat UDID>]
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
    gecen: o.kart.ilerleme === undefined ? undefined : Math.round(o.kart.ilerleme * 100),
    dugme: dugmeli ? o.kildim : undefined,
    dugme2: dugmeli ? o.ikinciDugme : undefined,
    paketten,
});
/** Android panosundakiyle ayni ornekler (`KART_PANO_DOSYASI`): iki telefon yan yana konur. */
const PANO = arg('pano') ? JSON.parse(fs.readFileSync(arg('pano'), 'utf8')) : [];
const TURLER = ['ios-cami-giris', 'ios-cami-cikis', 'muhafiz-son', 'muhafiz-giris', 'sabah-girdi', 'ikindi-girdi', 'camiye', 'takvim-kaplar', 'cuma', 'sahura-kaldirma', 'teheccud', 'gun-sonu-seri', 'konum', 'muhasebe', 'sahur-sabah'];
const DUGMELI = /muhafiz|yatis|sahur-sabah|ios-cami/;

const isler = [];
for (const tur of TURLER) isler.push(['tr', tur, 'light', 'large']);
for (const tur of ['muhafiz-ikindi', 'yatis-muhasebeTek', 'ios-cami-cikis']) isler.push(['tr', tur, 'dark', 'large']);
for (const dil of ['de', 'ta', 'ar']) {
    isler.push([dil, 'muhafiz', 'light', 'large'], [dil, 'konum', 'light', 'large']);
}
for (const dil of ['tr', 'de', 'ta']) isler.push([dil, 'muhafiz', 'light', 'extra-extra-extra-large']);
isler.push(['tr', 'muhafiz-ikindi', 'light', 'large', true]);
// En uzun metin en buyuk yazida: ekranin ne kadarini kapladigi gorunsun.
for (const dil of ['de', 'ta']) isler.push([dil, 'takvim-kaplar', 'light', 'extra-extra-extra-large']);

/** Isler paralel kosulara bolunur: `--parca 0/4`. */
const [parca, parcaSayisi] = (arg('parca') ?? '0/1').split('/').map(Number);
const KAPSAYICI = () => s.simctl('get_app_container', UDID, BUNDLE, 'data').trim();

/** Bilekteki gorunus: kisa bakis, uzun bakis ve asagi kaydirilinca dugme. */
async function saatKareleri() {
    const paket = `${BUNDLE}.saat`;
    const w = idbOlustur({ cikis: path.join(cikis, 'saat-agac'), udid: SAAT, bundle: paket });
    const cek = (ad) => s.simctl('io', SAAT, 'screenshot', path.join(cikis, `saat-${ad}.png`));
    let izin = false;
    for (const ad of ['tr-muhafiz-ikindi', 'de-muhafiz', 'tr-sahur']) {
        const o = yuk(enUzun(ad), true);
        execFileSync('xcrun', ['simctl', 'launch', SAAT, paket], {
            env: { ...process.env, SIMCTL_CHILD_BASLIK: o.baslik, SIMCTL_CHILD_ALT: o.altBaslik ?? '', SIMCTL_CHILD_GOVDE: o.govde, SIMCTL_CHILD_RESIM: o.resim, SIMCTL_CHILD_DUGME: o.dugme ?? 'Kıldım' },
            stdio: 'inherit',
        });
        await s.bekle(5000);
        if (!izin) {
            // Saatte erisilebilirlik agaci okunamiyor: pencere sonuna kaydirilinca "Allow" hep ayni yerde.
            w.idb('ui', 'swipe', '104', '200', '104', '40', '--duration', '0.4');
            await s.bekle(1500);
            cek('izin');
            w.idb('ui', 'tap', '104', '182');
            izin = true;
            await s.bekle(2000);
            cek('izin-sonra');
        }
        // Uygulama kapaninca bildirim tam ekran gelir (acikken yalniz bant).
        s.simctl('terminate', SAAT, paket);
        for (let i = 0; i < 12; i++) {
            await s.bekle(1500);
            cek(`${ad}-${String(i).padStart(2, '0')}`);
        }
        w.idb('ui', 'swipe', '104', '200', '104', '40', '--duration', '0.4');
        await s.bekle(1200);
        cek(`${ad}-kaydirildi`);
    }
}

(async () => {
    if (SAAT) await saatKareleri().catch((e) => console.error(`UYARI: saat kareleri: ${e.message}`));
    let izinVerildi = false;
    let kare = 0;
    // Acilamayan ornek sona eklenip bir kez daha denenir: uzanti ilk acilista dakikalarca isinabiliyor.
    const kuyruk = isler.filter((_, i) => i % parcaSayisi === parca);
    const ilkTur = kuyruk.length;
    for (let sira = 0; sira < kuyruk.length; sira++) {
        const [dil, tur, tema, yazi, paketten] = kuyruk[sira];
        const o = PANO.find((p) => p.ad === `${dil}-${tur}`) ?? enUzun(`${dil}-${tur}`);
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
            // Uygulama on plandayken bildirimi yineler: yavas makinede bant kacarsa sonrakiyle denenir.
            // Resim acilinca kare belirgin buyur; olcut dosya boyutu.
            const boy = (k) => fs.statSync(path.join(cikis, `${ad}-${k}.png`)).size;
            let acildi = false;
            let bantVar = false;
            for (let deneme = 0; deneme < 4 && !acildi; deneme++) {
                const son = Date.now() + 60000;
                while (!fs.existsSync(geldi) && Date.now() < son) await s.bekle(100);
                if (!fs.existsSync(geldi)) break;
                fs.rmSync(geldi, { force: true });
                // Yavas makinede bant haberden saniyeler sonra cizilir; bos ekran karesi ~89 KB.
                if (bantVar) await s.bekle(1500);
                for (let i = 0; i < 5 && !bantVar; i++) {
                    await s.bekle(500);
                    s.cek(`${ad}-1-bant`);
                    bantVar = boy('1-bant') > 100000;
                }
                s.idb('ui', 'swipe', '220', '100', '220', '500', '--duration', '0.4');
                // Uzanti sureci soguk baslar: kutu once BOS gelir, kart sonra cizilir.
                for (let i = 0; i < 6 && !acildi; i++) {
                    await s.bekle(i ? 2500 : 1500);
                    s.cek(`${ad}-2-acik`);
                    acildi = boy('2-acik') > 250000;
                }
                // Cubugun inisi ve sahnenin kaymasi (0,8 sn) bitsin.
                if (acildi) {
                    await s.bekle(1200);
                    s.cek(`${ad}-2-acik`);
                    // Bu arada yinelenen bildirim karti kapatmis olabilir → sonrakiyle yeniden.
                    acildi = boy('2-acik') > 250000;
                }
            }
            if (!acildi || !bantVar) {
                console.error(`UYARI: bildirim acilamadi: ${ad} (bant=${bantVar} kart=${acildi})`);
                if (sira < ilkTur) kuyruk.push(kuyruk[sira]);
            } else kare += 1;
            s.idb('ui', 'button', 'LOCK');
            await s.bekle(22000);
            s.cek(`${ad}-3-kilit`);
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
    // Uzantinin kendi gunlugu ve varsa cokme raporu (simulator surecleri makinenin dizinine yazar).
    try {
        fs.writeFileSync(
            path.join(cikis, 'uzanti.log'),
            s.simctl('spawn', UDID, 'log', 'show', '--last', '20m', '--style', 'compact', '--info', '--predicate',
                'process == "BildirimKarti" OR (process == "SpringBoard" AND eventMessage CONTAINS "onizleme.bildirim")').split('\n').slice(-3000).join('\n'),
        );
    } catch (e) {
        console.error(`uzanti gunlugu alinamadi: ${e.message}`);
    }
    const raporlar = path.join(process.env.HOME, 'Library/Logs/DiagnosticReports');
    for (const ad of fs.existsSync(raporlar) ? fs.readdirSync(raporlar) : []) {
        if (/^(BildirimKarti|Onizleme)/.test(ad)) fs.copyFileSync(path.join(raporlar, ad), path.join(cikis, ad));
    }
    process.exit(kare ? 0 : 1);
})();
