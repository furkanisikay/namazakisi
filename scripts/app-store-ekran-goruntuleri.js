#!/usr/bin/env node
/**
 * App Store Connect'e iPhone ekran goruntulerini yukler.
 *
 * Kullanim:
 *   node scripts/app-store-ekran-goruntuleri.js <klasor> [--tip APP_IPHONE_67] [--dil tr] [--degistir]
 *   node scripts/app-store-ekran-goruntuleri.js --durum
 *
 * Klasordeki .png dosyalari ADA GORE SIRALANIR ve o sirayla yuklenir
 * (01-ana-ekran.png, 02-muhafiz.png ... gibi adlandirin).
 *
 * Kimlik bilgileri ortam degiskenlerinden okunur; anahtar icerigi asla yazdirilmaz:
 *   ASC_KEY_ID          Anahtar kimligi
 *   ASC_KEY_ISSUER_ID   Issuer ID
 *   ASC_API_KEY_PATH    .p8 dosyasinin yolu (veya ASC_API_KEY ile icerigin kendisi)
 *   ASC_APP_ID          Uygulama kimligi (varsayilan: eas.json'daki ascAppId)
 *
 * Neden betik: ASC'nin varlik yukleme akisi uc adimlidir (rezervasyon -> parca
 * yukleme -> MD5 ile onay) ve elle yapilmasi hataya cok acik.
 */
const crypto = require('crypto');
const fs = require('fs');
const https = require('https');
const path = require('path');
const { APP, api, hata, kimlikDenetle } = require('./asc-istemci');

kimlikDenetle();

/** Parcayi yukler; gecici hatada iki kez daha dener (ayni parcayi yeniden yazmak zararsiz). */
async function parcaYukle(islem, tampon) {
    for (let deneme = 1; ; deneme++) {
        try {
            return await parcaGonder(islem, tampon);
        } catch (e) {
            if (deneme === 3) throw e;
            console.log('  ' + e.message + '; yeniden deneniyor (' + deneme + '/3)');
            await new Promise((c) => setTimeout(c, deneme * 2000));
        }
    }
}

/** Rezervasyonun verdigi imzali adrese ham parcayi gonderir (Authorization basligi YOK). */
function parcaGonder(islem, tampon) {
    return new Promise((coz, reddet) => {
        const u = new URL(islem.url);
        const dilim = tampon.subarray(islem.offset, islem.offset + islem.length);
        const basliklar = {};
        (islem.requestHeaders || []).forEach((h) => {
            basliklar[h.name] = h.value;
        });
        basliklar['Content-Length'] = dilim.length;
        const r = https.request(
            { method: islem.method, host: u.host, path: u.pathname + u.search, headers: basliklar },
            (res) => {
                res.resume();
                res.on('end', () => (res.statusCode < 300 ? coz() : reddet(new Error('parca yuklenemedi: ' + res.statusCode))));
            }
        );
        r.on('error', reddet);
        r.write(dilim);
        r.end();
    });
}

(async () => {
    const argv = process.argv.slice(2);
    const klasor = argv.find((a) => !a.startsWith('--'));
    const deger = (ad, varsayilan) => {
        const i = argv.indexOf('--' + ad);
        return i >= 0 && argv[i + 1] ? argv[i + 1] : varsayilan;
    };
    const yalnizDurum = argv.includes('--durum');
    const TIP = deger('tip', 'APP_IPHONE_67');
    const DIL = deger('dil', 'tr');

    if (!klasor && !yalnizDurum) {
        console.error('Ekran goruntulerinin bulundugu klasoru verin. --durum ile mevcut durumu listeleyebilirsiniz.');
        process.exit(1);
    }

    // Magazaya dokunmadan ONCE okunur: --degistir eskileri siler, yuklenecek kare yoksa set bos kalirdi.
    let dosyalar = yalnizDurum
        ? []
        : fs
              .readdirSync(klasor)
              .filter((f) => /\.png$/i.test(f))
              .sort();
    if (!yalnizDurum && !dosyalar.length) throw new Error(klasor + ' icinde .png bulunamadi.');

    // GECICI: iPhone setleri yayindaki surumun ozgun gorsellerinden geri yuklenir.
    if (!TIP.startsWith('APP_IPHONE')) return;
    fs.rmSync(klasor, { recursive: true, force: true });
    fs.mkdirSync(klasor, { recursive: true });
    const yv = await api('GET', '/v1/apps/' + APP + '/appStoreVersions?limit=10');
    const yayin = yv.j.data.find((x) => x.attributes.appStoreState === 'READY_FOR_SALE');
    const yl = await api('GET', '/v1/appStoreVersions/' + yayin.id + '/appStoreVersionLocalizations?limit=50');
    const yloc = yl.j.data.find((x) => x.attributes.locale === DIL);
    if (!yloc) throw new Error('yayinda ' + DIL + ' yok');
    const ys = await api('GET', '/v1/appStoreVersionLocalizations/' + yloc.id + '/appScreenshotSets');
    const yset = ys.j.data.find((x) => x.attributes.screenshotDisplayType === TIP);
    if (!yset) throw new Error('yayinda ' + DIL + ' ' + TIP + ' seti yok');
    const yg = await api('GET', '/v1/appScreenshotSets/' + yset.id + '/appScreenshots');
    console.log('YAYINDAN ' + yayin.attributes.versionString + ' ' + DIL + ' ' + TIP + ': ' + yg.j.data.length);
    for (const x of yg.j.data) {
        const im = x.attributes.imageAsset;
        const u = im.templateUrl.replace('{w}', im.width).replace('{h}', im.height).replace('{c}', 'bb').replace('{f}', 'png');
        const c = await fetch(u);
        const b = Buffer.from(await c.arrayBuffer());
        if (!c.ok || b.readUInt32BE(16) !== im.width || b.readUInt32BE(20) !== im.height)
            throw new Error(x.attributes.fileName + ' alinamadi: ' + c.status);
        console.log('  ' + x.attributes.fileName + ' ' + im.width + 'x' + im.height + ' ozgun=' + x.attributes.fileSize + ' inen=' + b.length);
        fs.writeFileSync(path.join(klasor, x.attributes.fileName), b);
    }
    if (yg.j.data.length !== 10) throw new Error('10 gorsel bekleniyordu');
    dosyalar = yg.j.data.map((x) => x.attributes.fileName);

    const sv = await api('GET', '/v1/apps/' + APP + '/appStoreVersions?limit=10');
    if (sv.kod >= 300) hata('surumler okunamadi', sv);
    // app-store-surum.js > DUZENLENEBILIR ile ayni: reddedilen surum yeniden adlandirilip
    // duzenlenir (Apple ayni anda ikinci bir duzenlenebilir surum acmaya izin vermez),
    // durumu REJECTED kalir — yalniz PREPARE_FOR_SUBMISSION'a bakmak onu bulamazdi.
    const DUZENLENEBILIR = ['PREPARE_FOR_SUBMISSION', 'DEVELOPER_REJECTED', 'REJECTED', 'METADATA_REJECTED', 'INVALID_BINARY'];
    const surum = sv.j.data.find((x) => DUZENLENEBILIR.includes(x.attributes.appStoreState));
    if (!surum) throw new Error('Gonderime hazirlanan bir surum bulunamadi.');
    console.log('Surum ' + surum.attributes.versionString + ' (' + surum.id + ')');

    const yerel = await api('GET', '/v1/appStoreVersions/' + surum.id + '/appStoreVersionLocalizations');
    if (yerel.kod >= 300) hata('yerellestirmeler okunamadi', yerel);
    const loc = yerel.j.data.find((x) => x.attributes.locale === DIL);
    if (!loc) throw new Error('"' + DIL + '" yerellestirmesi yok.');

    const setler = await api('GET', '/v1/appStoreVersionLocalizations/' + loc.id + '/appScreenshotSets');
    if (setler.kod >= 300) hata('setler okunamadi', setler);
    let set = setler.j.data.find((x) => x.attributes.screenshotDisplayType === TIP);

    if (yalnizDurum) {
        if (!setler.j.data.length) console.log('  (hic set yok)');
        for (const s of setler.j.data) {
            const g = await api('GET', '/v1/appScreenshotSets/' + s.id + '/appScreenshots');
            console.log('  ' + s.attributes.screenshotDisplayType + ': ' + (g.j.data || []).length + ' goruntu');
            (g.j.data || []).forEach((x) =>
                console.log(
                    '    - ' + x.attributes.fileName + ' ' + ((x.attributes.assetDeliveryState || {}).state || '?')
                )
            );
        }
        return;
    }

    if (!set) {
        const y = await api('POST', '/v1/appScreenshotSets', {
            data: {
                type: 'appScreenshotSets',
                attributes: { screenshotDisplayType: TIP },
                relationships: {
                    appStoreVersionLocalization: { data: { type: 'appStoreVersionLocalizations', id: loc.id } },
                },
            },
        });
        if (y.kod >= 300) hata('set olusturulamadi', y);
        set = y.j.data;
        console.log('Set olusturuldu: ' + TIP);
    }

    // --degistir: settekileri once sil. Yukleme ARKAYA ekler; eskiler kalirsa
    // magazada eski ve yeni kareler karisik sirayla gorunur.
    if (argv.includes('--degistir')) {
        const eski = await api('GET', '/v1/appScreenshotSets/' + set.id + '/appScreenshots');
        for (const x of eski.j.data || []) {
            const sil = await api('DELETE', '/v1/appScreenshots/' + x.id);
            if (sil.kod >= 300) hata(x.attributes.fileName + ' silinemedi', sil);
            console.log('  silindi: ' + x.attributes.fileName);
        }
    }

    console.log(dosyalar.length + ' goruntu yuklenecek: ' + dosyalar.join(', '));

    for (const ad of dosyalar) {
        const tampon = fs.readFileSync(path.join(klasor, ad));
        const rez = await api('POST', '/v1/appScreenshots', {
            data: {
                type: 'appScreenshots',
                attributes: { fileSize: tampon.length, fileName: ad },
                relationships: { appScreenshotSet: { data: { type: 'appScreenshotSets', id: set.id } } },
            },
        });
        if (rez.kod >= 300) hata(ad + ' rezerve edilemedi', rez);
        const kayit = rez.j.data;

        for (const islem of kayit.attributes.uploadOperations || []) await parcaYukle(islem, tampon);

        const ozet = crypto.createHash('md5').update(tampon).digest('hex');
        const onay = await api('PATCH', '/v1/appScreenshots/' + kayit.id, {
            data: { type: 'appScreenshots', id: kayit.id, attributes: { uploaded: true, sourceFileChecksum: ozet } },
        });
        if (onay.kod >= 300) hata(ad + ' onaylanamadi', onay);
        console.log('  ' + ad + ' yuklendi (' + (tampon.length / 1024).toFixed(0) + ' KB)');
    }

    // Apple goruntuleri isler; "COMPLETE" olmasi birkac saniye surer.
    for (let tur = 0; tur < 20; tur++) {
        const g = await api('GET', '/v1/appScreenshotSets/' + set.id + '/appScreenshots');
        const kayitlar = g.j.data || [];
        const bozuk = kayitlar.filter((x) => (x.attributes.assetDeliveryState || {}).state === 'FAILED');
        if (bozuk.length) {
            bozuk.forEach((x) =>
                console.error('  HATA ' + x.attributes.fileName + ': ' + JSON.stringify(x.attributes.assetDeliveryState.errors))
            );
            process.exit(1);
        }
        if (kayitlar.every((x) => (x.attributes.assetDeliveryState || {}).state === 'COMPLETE')) {
            console.log('Tamam: ' + kayitlar.length + ' goruntu islendi.');
            return;
        }
        await new Promise((c) => setTimeout(c, 3000));
    }
    console.log('Yuklendi, isleme devam ediyor. Durumu --durum ile kontrol edin.');
})().catch((e) => {
    console.error('HATA', e.message);
    process.exit(1);
});
