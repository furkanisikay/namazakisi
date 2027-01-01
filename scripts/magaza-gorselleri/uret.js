#!/usr/bin/env node
/**
 * Magaza PAZARLAMA gorsellerini ham ekran goruntulerinden uretir (her hat kosusunda
 * yeniden: kareler degisince gorseller kendiliginden guncellenir).
 *
 * Kullanim:
 *   node scripts/magaza-gorselleri/uret.js <ham-kare-klasoru> <cikis>
 *   node scripts/magaza-gorselleri/uret.js --kaynak kareler --kaynak kareler-ozellik --cikis pazarlama \
 *        [--set iphone,play-telefon] [--kosul appleWatchYayinda] [--duz] [--one-cikan]
 *        [--en-eski 2026-10-19T20:00] [--tarihsiz tv] [--dil en]
 *
 * Ham kare, ADI (01-ana-ekran.png ...) ve BOYUTU (setler.js > CIHAZ_TURLERI) ile
 * bulunur: ayni klasorde iPhone ve Android kareleri karisik olsa da dogru cihaz secilir.
 * Birden cok aday varsa acik tema, sonra en yeni dosya kazanir.
 *
 * Cikti: <cikis>/<set>/<NN-ad>.png (yukleyiciler ust duzeydeki NN-*.png'leri okur).
 * `magazaDisi` kareler <cikis>/<set>/magaza-disi/ altina yazilir (yuklenmez).
 * `--duz`: tek set dogrudan <cikis>/ altina (eski mockup klasoru duzeni).
 * Ham karesi bulunmayan kare ATLANIR ve ozette "eksik" olarak listelenir.
 * `--dil`: gorsel metinlerinin dili (varsayilan tr; digerleri metinler/<dil>.json, dil.js).
 * Ham kareler de o dilin kare hattindan (`dil` girdisi) gelmelidir.
 */
const fs = require('fs');
const path = require('path');
const { ciz, dosyaUrl, pngBoyutu, tarayiciBul } = require('./cizici');
const { SETLER, CIHAZ_TURLERI } = require('./setler');
const { sayfaUret, oneCikanSayfa } = require('./sablon');
const { dilAyarla, yerellestir } = require('./dil');

const ATLANAN_YOLLAR = /takeScreenshot|[\\/](mockup|pazarlama|agac|android-maestro-ciktisi)[\\/]/i;

function pngleriTara(kokler) {
    const liste = [];
    const gez = (d) => {
        let girdiler;
        try {
            girdiler = fs.readdirSync(d, { withFileTypes: true });
        } catch {
            return;
        }
        for (const g of girdiler) {
            const tam = path.join(d, g.name);
            if (g.isDirectory()) gez(tam);
            else if (/\.png$/i.test(g.name) && !ATLANAN_YOLLAR.test(tam)) {
                const boyut = pngBoyutu(tam);
                if (boyut) liste.push({ yol: tam, ad: g.name, boyut, mtime: fs.statSync(tam).mtimeMs });
            }
        }
    };
    kokler.forEach((k) => gez(path.resolve(k)));
    return liste;
}

/**
 * Aday siralamasi: Android telefonda magaza turunun 1080x1920 karesi (Play orani) >
 * ozellik turunun 1080x2400'u; sonra acik tema > koyu; en son en yeni dosya. CI'da
 * artifact indirme mtime'i indirme anina cektigi icin mtime TEK BASINA belirleyici
 * olmamali — yoksa ayni gorsel kosudan kosuya farkli kareyle uretilirdi.
 */
function adayPuani(a, cihaz) {
    const yol = a.yol.toLowerCase();
    const magazaOrani = cihaz === 'androidTelefon' && a.boyut.yuk === 1920 ? 4 : 0;
    return magazaOrani + (yol.includes('koyu') ? 0 : 2) + (yol.includes('acik') ? 1 : 0);
}

/** Bu gunden eski ham kare icin uyari (CI'da indirme ani ~ cekim ani). */
const ESKI_KARE_GUN = 7;

/**
 * `enEski` (ms) verilirse ondan eski dosya aday SAYILMAZ: eski hattin karesi (eski
 * sekmeler, eski hatirlatma tasarimi) magaza gorseline girmesin. `tarihsiz` listesindeki
 * cihaz turleri bu kapidan muaftir (ornegin arayuzu degismeyen TV panosu).
 */
function kareBul(dizin, cihaz, adlar, secenek = {}) {
    const uygun = CIHAZ_TURLERI[cihaz];
    if (!uygun) throw new Error('bilinmeyen cihaz turu: ' + cihaz);
    const { enEski, tarihsiz = [] } = secenek;
    const tazeMi = (p) => !enEski || tarihsiz.includes(cihaz) || p.mtime >= enEski;
    for (const ad of adlar) {
        const adaylar = dizin.filter((p) => p.ad === ad && uygun(p.boyut.gen, p.boyut.yuk) && tazeMi(p));
        if (adaylar.length) {
            adaylar.sort((x, y) => adayPuani(y, cihaz) - adayPuani(x, cihaz) || y.mtime - x.mtime);
            const s = adaylar[0];
            return { cihaz, yol: s.yol, url: dosyaUrl(s.yol), boyut: s.boyut, mtime: s.mtime };
        }
    }
    return null;
}

/** Bir karenin ihtiyac duydugu ham gorselleri cozer; eksik varsa null. */
function gorselleriCoz(dizin, set, kare, secenek = {}) {
    // Ham kare istemeyen kare (takvim cizimi gibi): bos katman listesi.
    const katmanlar = kare.katmanlar || (kare.kaynak ? [{ cihaz: set.cihaz, kaynak: kare.kaynak }] : []);
    const bulunan = [];
    const eksik = [];
    for (const k of katmanlar) {
        const g = kareBul(dizin, k.cihaz, k.kaynak, secenek);
        if (g) bulunan.push(g);
        // Ham kare yoksa ekranin GERCEK metinleriyle cizimi (ornegin saatin uyandirma ekrani).
        else if (k.yedekCizim) bulunan.push({ cihaz: k.cihaz, cizim: k.yedekCizim });
        else eksik.push(`${k.cihaz}:${k.kaynak.join('|')}`);
    }
    // Eksik cihaz = kareyi atla (yazida gecen cihaz sessizce dusmesin). Tek istisna: tabletsiz
    // alt metni olan kolajda tablet.
    const gerekli = kare.altTabletsiz ? eksik.filter((e) => !e.startsWith('tablet:')) : eksik;
    const zorunluEksik = gerekli.length > 0;
    return { gorseller: bulunan, eksik, atla: zorunluEksik };
}

function argumanlar(argv) {
    const a = { kaynak: [], kosul: [], set: null, cikis: null, duz: false, oneCikan: false, enEski: null, tarihsiz: [], dil: 'tr' };
    const konumsal = [];
    for (let i = 0; i < argv.length; i++) {
        const x = argv[i];
        if (x === '--kaynak') a.kaynak.push(argv[++i]);
        else if (x === '--cikis') a.cikis = argv[++i];
        else if (x === '--set') a.set = argv[++i].split(',').filter(Boolean);
        else if (x === '--kosul') a.kosul.push(argv[++i]);
        else if (x === '--duz') a.duz = true;
        else if (x === '--en-eski') a.enEski = Date.parse(argv[++i]);
        else if (x === '--tarihsiz') a.tarihsiz = argv[++i].split(',').filter(Boolean);
        else if (x === '--one-cikan') a.oneCikan = true;
        else if (x === '--dil') a.dil = argv[++i];
        else konumsal.push(x);
    }
    if (!a.kaynak.length && konumsal[0]) a.kaynak.push(konumsal[0]);
    if (!a.cikis && konumsal[1]) a.cikis = konumsal[1];
    return a;
}

function uret(secenek) {
    const { kaynak, cikis, kosul = [], duz = false, oneCikan = false, enEski = null, tarihsiz = [], dil = 'tr' } = secenek;
    dilAyarla(dil);
    if (enEski !== null && Number.isNaN(enEski)) throw new Error('--en-eski gecersiz tarih');
    const kapi = { enEski, tarihsiz };
    const uyarilanlar = new Set();
    // Kosullu set (gelecek cihaz) yalniz acikca istenirse ya da kosulu verilirse.
    const setAdlari = secenek.set || Object.keys(SETLER).filter((a) => !SETLER[a].kosul || kosul.includes(SETLER[a].kosul));
    if (duz && setAdlari.length !== 1) throw new Error('--duz yalniz tek setle kullanilir');
    const dizin = pngleriTara(kaynak);
    const tarayici = tarayiciBul();
    const ikonUrl = dosyaUrl(path.resolve(__dirname, '..', '..', 'assets', 'icon.png'));
    const ozet = {};
    for (const setAdi of setAdlari) {
        if (!SETLER[setAdi]) throw new Error('bilinmeyen set: ' + setAdi);
        const set = yerellestir(SETLER[setAdi]);
        const hedefKlasor = duz ? cikis : path.join(cikis, setAdi);
        const o = { uretilen: [], eksik: [], kosulsuz: [] };
        for (const kare of set.kareler) {
            if (kare.kosul && !kosul.includes(kare.kosul)) {
                o.kosulsuz.push(kare.ad + ' (' + kare.kosul + ')');
                continue;
            }
            const { gorseller, eksik, atla } = gorselleriCoz(dizin, set, kare, kapi);
            for (const g of gorseller) {
                const gun = g.mtime ? (Date.now() - g.mtime) / 86400000 : 0;
                if (gun > ESKI_KARE_GUN && !uyarilanlar.has(g.yol)) {
                    uyarilanlar.add(g.yol);
                    console.error(`  UYARI eski ham kare (${Math.floor(gun)} gun): ${g.yol} — yeni hat kosusunun karelerini verin ya da --en-eski kullanin`);
                }
            }
            if (atla) {
                // Magazaya gitmeyen karenin eksigi yuklemeyi durdurmaz (`eksik.txt`).
                if (!kare.magazaDisi) o.eksik.push(kare.ad + ' <- ' + eksik.join(', '));
                console.error(`  UYARI ${setAdi}/${kare.ad}: ham kare yok (${eksik.join(', ')})`);
                continue;
            }
            const hedef = path.join(hedefKlasor, kare.magazaDisi ? 'magaza-disi' : '', kare.ad + '.png');
            try {
                ciz(sayfaUret(kare, set, gorseller, ikonUrl), hedef, set.boyut.gen, set.boyut.yuk, tarayici);
                o.uretilen.push(kare.ad);
            } catch (e) {
                // Tek karenin cizim hatasi seti durdurmasin (ozette "eksik" gorunur).
                o.eksik.push(kare.ad + ' <- cizim hatasi: ' + String(e.message).split('\n')[0]);
                console.error(`  UYARI ${setAdi}/${kare.ad}: cizilemedi`);
            }
        }
        if (oneCikan && setAdi === 'play-telefon') {
            const g = kareBul(dizin, 'androidTelefon', ['02-muhafiz-zaman-seridi.png', '07-muhafiz-zaman-seridi.png', '01-ana-ekran.png'], kapi);
            if (g) {
                ciz(oneCikanSayfa(ikonUrl, g.url), path.join(hedefKlasor, 'one-cikan.png'), 1024, 500, tarayici);
                o.uretilen.push('one-cikan');
            } else o.eksik.push('one-cikan');
        }
        // Yukleyici bu dosyayi gorunce sete dokunmaz: yarim set magazadaki tam seti silerdi.
        const isaret = path.join(hedefKlasor, 'eksik.txt');
        if (o.eksik.length && fs.existsSync(hedefKlasor)) fs.writeFileSync(isaret, o.eksik.join('\n') + '\n');
        else fs.rmSync(isaret, { force: true });
        ozet[setAdi] = o;
    }
    return ozet;
}

if (require.main === module) {
    const a = argumanlar(process.argv.slice(2));
    if (!a.kaynak.length || !a.cikis) {
        console.error('Kullanim: node scripts/magaza-gorselleri/uret.js <ham-kare-klasoru> <cikis> [--set a,b] [--kosul x] [--duz] [--one-cikan]');
        process.exit(1);
    }
    const ozet = uret(a);
    // Yukleyici (play-magaza.js yaz) gorseli bu dilin kaydina gonderir; baska dile gidemez.
    if (!a.duz) {
        fs.mkdirSync(a.cikis, { recursive: true });
        fs.writeFileSync(path.join(a.cikis, 'dil.txt'), a.dil + '\n');
    }
    for (const [ad, o] of Object.entries(ozet)) {
        const set = SETLER[ad];
        console.log(`${ad}: ${o.uretilen.length} gorsel${set.yukleme ? '' : ' (MAGAZAYA YUKLENMEZ: ' + set.yuklenmezNedeni + ')'}`);
        o.eksik.forEach((e) => console.log('  eksik: ' + e));
        o.kosulsuz.forEach((e) => console.log('  kosul kapali: ' + e));
    }
}

module.exports = { uret, kareBul, pngleriTara, gorselleriCoz, argumanlar };
