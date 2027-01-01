#!/usr/bin/env node
/**
 * Huawei AppGallery'ye surum gonderir (AppGallery Connect Publishing API v2).
 *
 *   node scripts/huawei-gonder.js --dosya <apk> --surum 0.105.0 [--incelemeye]
 *
 * `--incelemeye` yoksa APK ve "Yenilikler" taslaga yazilir, magazada hicbir sey degismez.
 * Not docs/app-store/surum-notlari.md'den okunur. Uygulama kaydi, metinler, yas anketi ve
 * ilk gonderim AppGallery Connect sayfasinda elle yapilir; API uygulama acamaz.
 *
 * Kimlik: HUAWEI_CLIENT_ID, HUAWEI_CLIENT_SECRET, HUAWEI_APP_ID. Degerleri asla yazdirilmaz.
 * Belge: https://developer.huawei.com/consumer/en/doc/app/agc-help-connect-api-introduction-0000002270974725
 */
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const TABAN = 'https://connect-api.cloud.huawei.com/api';

/** Turkce not zorunlu, Ingilizce varsa eklenir. Huawei siniri 500 karakter. */
function surumNotlari(md, surum) {
    const oku = (ek) => {
        const i = md.indexOf('#### ' + surum + ek + '\n');
        if (i < 0) return null;
        const bas = md.indexOf('```', i) + 3;
        return md.slice(bas, md.indexOf('```', bas)).replace(/^[a-z]*\n/, '').trim();
    };
    const tr = oku('');
    if (!tr) throw new Error('surum-notlari.md icinde ' + surum + ' notu yok');
    const liste = [{ lang: 'tr-TR', newFeatures: tr }];
    const en = oku(' [en-US]');
    if (en) liste.push({ lang: 'en-US', newFeatures: en });
    for (const n of liste) if (n.newFeatures.length > 500) throw new Error(n.lang + ' notu ' + n.newFeatures.length + ' karakter; sinir 500');
    return liste;
}

async function gonder({ dosya, notlar, incelemeye, kimlik, getir = fetch, bekle = 120000 }) {
    const json = async (ad, yol, yontem, govde, basliklar) => {
        const r = await getir(TABAN + yol, {
            method: yontem,
            headers: { 'Content-Type': 'application/json', ...basliklar },
            body: govde && JSON.stringify(govde),
        });
        const y = await r.json().catch(() => ({}));
        // Basarisiz islem de HTTP 200 donebilir: asil sonuc ret.code'dadir.
        if (!r.ok || (y.ret && y.ret.code !== 0)) throw new Error(ad + ' basarisiz: HTTP ' + r.status + ' ' + JSON.stringify(y.ret || {}));
        return y;
    };

    const jeton = await json('Giris', '/oauth2/v1/token', 'POST', {
        grant_type: 'client_credentials', client_id: kimlik.id, client_secret: kimlik.gizli,
    });
    if (!jeton.access_token) throw new Error('Giris basarisiz: jeton gelmedi');
    const yetki = { client_id: kimlik.id, Authorization: 'Bearer ' + jeton.access_token };
    const app = 'appId=' + encodeURIComponent(kimlik.uygulama);

    const icerik = fs.readFileSync(dosya);
    const fileName = path.basename(dosya);
    const sorgu = new URLSearchParams({
        appId: kimlik.uygulama, fileName, contentLength: String(icerik.length),
        sha256: crypto.createHash('sha256').update(icerik).digest('hex'),
        releaseType: '1', chineseMainlandFlag: '0',
    });
    const { urlInfo } = await json('Yukleme adresi', '/publish/v2/upload-url/for-obs?' + sorgu, 'GET', undefined, yetki);
    const yukleme = await getir(urlInfo.url, { method: urlInfo.method || 'PUT', headers: urlInfo.headers, body: icerik });
    if (!yukleme.ok) throw new Error('APK yuklenemedi: HTTP ' + yukleme.status);

    await json('Paketi kayda baglama', '/publish/v2/app-file-info?' + app, 'PUT',
        { fileType: 5, files: [{ fileName, fileDestUrl: urlInfo.objectId }] }, yetki);
    for (const n of notlar) await json('Surum notu ' + n.lang, '/publish/v2/app-language-info?' + app, 'PUT', n, yetki);
    if (!incelemeye) return 'taslak';

    // Huawei paketi yukledikten sonra cozumler; belge gonderimden once en az 2 dakika ister.
    await new Promise((r) => setTimeout(r, bekle));
    await json('Incelemeye gonderme', '/publish/v2/app-submit?' + app, 'POST', undefined, yetki);
    return 'incelemede';
}

async function ana() {
    const arg = (ad) => { const i = process.argv.indexOf(ad); return i < 0 ? undefined : process.argv[i + 1]; };
    const dosya = arg('--dosya');
    const surum = arg('--surum');
    if (!dosya || !surum) throw new Error('--dosya ve --surum gerekli');
    const kimlik = { id: process.env.HUAWEI_CLIENT_ID, gizli: process.env.HUAWEI_CLIENT_SECRET, uygulama: process.env.HUAWEI_APP_ID };
    if (!kimlik.id || !kimlik.gizli || !kimlik.uygulama) throw new Error('HUAWEI_CLIENT_ID, HUAWEI_CLIENT_SECRET ve HUAWEI_APP_ID gerekli');
    const md = fs.readFileSync(path.resolve(__dirname, '..', 'docs/app-store/surum-notlari.md'), 'utf8');
    const sonuc = await gonder({ dosya, notlar: surumNotlari(md, surum), incelemeye: process.argv.includes('--incelemeye'), kimlik });
    console.log(surum + ': ' + sonuc);
}

if (require.main === module) ana().catch((e) => { console.error(e.message); process.exit(1); });

module.exports = { gonder, surumNotlari };
