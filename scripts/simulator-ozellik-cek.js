#!/usr/bin/env node
/**
 * OZELLIK TURU (iOS): yeni ekranlarin kareleri — magaza turundan AYRI.
 *
 * Kullanim:
 *   node scripts/simulator-ozellik-cek.js <cikis-klasoru> --udid <UDID> --bundle <bundleId> [--tema acik|koyu]
 *
 * Her bolum uygulamayi TEMIZ ACILISTAN baslatir ve kendi tohumunu yazar
 * (`ozellik-tohum-verisi.js` varyantlari): bir bolum yarida kalsa da sonrakiler
 * cekilir, acik kalan bir sheet sekme cubugunu ortmez.
 *
 * Android'e ozgu ekranlar (Now Bar, Camideyim, Otomasyon, Kildim uygulamalari,
 * bileklik karti) iOS'ta YOK — burada aranmaz.
 *
 * Eksik kare hata DEGILDIR (bir bolumun dusmesi digerlerini durdurmasin); cikis
 * kodu yalniz HIC kare yoksa 1 olur. Eksikleri `ozellik-kare-ozeti.js` listeler
 * (beklenen liste bu dosyadaki `cek('…')` cagrilarindan cikarilir — kare adini
 * degisken/sablonla YAZMA, ozet onu goremez).
 */
const { execFileSync, spawn } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { m, sablon } = require('./sozlukKaliplari');
const { idbOlustur } = require('./simulator-idb');
const { imsagaKalanYer, kocCikisi } = require('./ozellik-tohum-verisi');

const cikis = process.argv[2];
const arg = (ad) => {
    const i = process.argv.indexOf(`--${ad}`);
    return i >= 0 ? process.argv[i + 1] : null;
};
const UDID = arg('udid');
const BUNDLE = arg('bundle');
const TEMA = arg('tema') || 'acik';
/** Verilirse yalniz bu adli bolum kosar. */
const BOLUM = arg('bolum');
if (!cikis || !BUNDLE) {
    console.error('Kullanim: simulator-ozellik-cek.js <cikis> --udid <UDID> --bundle <bundleId> [--tema acik|koyu]');
    process.exit(1);
}
fs.mkdirSync(cikis, { recursive: true });

const s = idbOlustur({ cikis, udid: UDID, bundle: BUNDLE });
const { agac, dokun, getir, kaydirarakDokun, asagiKaydir, bul, bekle, cek } = s;


const KAPATILACAK =
    new RegExp(
        `^(İzin Ver|Allow|Allow While Using App|Uygulamayı Kullanırken İzin Ver|Allow Once|Bir Kez İzin Ver|Devam Et|Continue|Close|Got it|OK|${m('Devam edin', 'Kapat', 'Tamam', 'Anladım')})$`,
        'i',
    );
/**
 * Ana ekran capasi — Maestro akislariyla AYNI: header'daki seri dugmesi ("Seri: N gün";
 * toparlanma modunda "Toparlanma modu: …"). Kible Dalga 4'ten beri sekmedir.
 */
const ANA_EKRAN_CAPASI = new RegExp(
    `^(?:${sablon('Seri: {n} gün')}|${sablon('Toparlanma modu: {tamamlanan}/{hedef} gün tamamlandı')})`,
    'i',
);

const SEKME = (ad) => new RegExp(`^${m(ad)}(,|$)`, 'i');

/** Uygulamayi kapat → tohumu yaz → ac → acilis katmanlarini kapat. */
async function temizAcilis(varyant, ekler = []) {
    try {
        s.simctl('terminate', UDID || 'booted', BUNDLE);
    } catch {
        /* zaten kapali olabilir */
    }
    await bekle(1500);
    const kap = s.simctl('get_app_container', UDID || 'booted', BUNDLE, 'data').trim();
    execFileSync(
        'node',
        [path.join(__dirname, 'simulator-tohumla.js'), kap, BUNDLE, '--varyant', varyant, '--tema', TEMA, ...ekler],
        { stdio: 'inherit' }
    );
    s.simctl('launch', UDID || 'booted', BUNDLE);
    await bekle(8000);
    for (let tur = 0; tur < 4; tur++) {
        const katman = await agac(`${varyant}-katman-${tur}`);
        if (!(await dokun(katman, KAPATILACAK, `acilis katmani ${tur + 1}`, { bekle: 2000 }))) break;
    }
    // Sade gorunumde seri dugmesi (ve sekme cubugu) yoktur → capa beklenmez.
    if (varyant !== 'sade') {
        for (let i = 0; i < 10 && !bul(await agac(`${varyant}-capa-${i}`), ANA_EKRAN_CAPASI); i++) await bekle(1500);
    }
}

async function ayarlaraGit() {
    const a = await agac('ayarlar-sekmesi');
    return dokun(a, SEKME('Ayarlar'), 'ayarlar sekmesi', { bekle: 2500 });
}

/** Ayarlar > Hatirlatmalar (tek hatirlatma sayfasi). */
async function hatirlatmalaraGit(etiket) {
    if (!(await ayarlaraGit())) return false;
    return kaydirarakDokun(new RegExp(`^${m('Hatırlatmalar')}\\.`, 'i'), 'hatirlatmalar satiri', etiket, { bekle: 3000 });
}

/** Temiz acilis + Hatirlatmalar + bir satirin ayrinti sayfasi (testID). */
async function ayrintiyaGit(testId, etiket) {
    await temizAcilis('ozellik');
    if (!(await hatirlatmalaraGit(`${etiket}-hub`))) return false;
    return kaydirarakDokun(new RegExp(testId), `${etiket} satiri`, etiket, { bekle: 3000 });
}

/** Kutulari ana ekran kaydina yazar ve simulatoru yeniden acar (ilk sayfa buyuk + orta, ikinci sayfa kucuk). */
async function kutulariKoy(tur) {
    const uygulama = s.simctl('get_app_container', UDID, BUNDLE, 'app').trim();
    const eklentiler = path.join(uygulama, 'PlugIns');
    const eklenti = fs.readdirSync(eklentiler).find((x) => /^NamazWidget.*\.appex$/.test(x));
    const kimlik = execFileSync('plutil', ['-extract', 'CFBundleIdentifier', 'raw', path.join(eklentiler, eklenti, 'Info.plist')], { encoding: 'utf8' }).trim();
    s.simctl('shutdown', UDID);
    const kayit = path.join(os.homedir(), 'Library/Developer/CoreSimulator/Devices', UDID, 'data/Library/SpringBoard/IconState.plist');
    execFileSync('python3', [path.join(__dirname, 'simulator-kutu-yerlestir.py'), kayit, BUNDLE, kimlik, tur], { stdio: 'inherit' });
    s.simctl('boot', UDID);
    s.simctl('bootstatus', UDID, '-b');
    s.simctl('status_bar', UDID, 'override', '--time', '09:41', '--batteryState', 'charged', '--batteryLevel', '100', '--cellularBars', '4', '--wifiBars', '3');
    // Yeniden acilan simulatore eski baglanti gecmez.
    execFileSync('idb', ['kill'], { stdio: 'inherit' });
    execFileSync('idb', ['connect', UDID], { stdio: 'inherit' });
}

/** Bolumu calistirir; hata digerlerini durdurmaz. */
async function bolum(ad, fn) {
    if (BOLUM && BOLUM !== ad && ad !== 'yazi bulucu') return;
    console.log(`\n=== ${ad} ===`);
    try {
        await fn();
    } catch (e) {
        console.error(`UYARI: bolum dustu (${ad}): ${e.message}`);
    }
}

/** Ekrandaki yazinin yeri (nokta); sistem yuzeyleri icin (`simulator-metin-bul.swift`). */
function yaziBul(kalip) {
    const kare = path.join(cikis, 'agac', 'yazi.png');
    s.simctl('io', UDID || 'booted', 'screenshot', kare);
    const satirlar = execFileSync(path.join(cikis, 'agac', 'metin-bul'), [kare], { encoding: 'utf8' }).split('\n');
    const satir = satirlar.find((x) => kalip.test(x.replace(/^\d+ \d+ /, '')));
    return satir ? satir.split(' ').slice(0, 2).map((n) => String(Math.round(Number(n) / 3))) : null;
}

/** Bildirim Merkezi'ni acip bildirime basar; simulatorde orada KART ACILMAZ, acik hal banttan cekilir. */
async function merkezdeAc(kalip) {
    s.idb('ui', 'swipe', '100', '2', '100', '800', '--duration', '0.6');
    await bekle(2500);
    const yer = yaziBul(kalip);
    if (!yer) return false;
    s.idb('ui', 'tap', ...yer, '--duration', '1.5');
    await bekle(6000);
    return true;
}

/** Bildirim seridi dusene kadar bakar; `kareAdi` verilirse seridin goruldugu kare saklanir (serit 5 sn durur, yeniden cekilemez). */
async function bildirimiBekle(kalip, sureMs, ad, kareAdi) {
    const son = Date.now() + sureMs;
    while (Date.now() < son) {
        const yer = yaziBul(kalip);
        if (yer) {
            console.log(`  bildirim dustu: ${ad} @ ${yer}`);
            if (kareAdi) fs.copyFileSync(path.join(cikis, 'agac', 'yazi.png'), path.join(cikis, `${kareAdi}.png`));
            return yer;
        }
        await bekle(500);
    }
    console.error(`  UYARI: serit gorulmedi (${ad})`);
    return null;
}

/** Imsaga `dk` kalan yerde, o yerin saatiyle uygulamayi acip ana ekrana doner. */
async function sahurdaAc(dk) {
    const yer = imsagaKalanYer(dk);
    process.env.TZ = yer.dilim;
    process.env.SIMCTL_CHILD_TZ = yer.dilim;
    await temizAcilis('sahur', ['--boylam', String(yer.lng)]);
    await bekle(5000);
    s.idb('ui', 'button', 'HOME');
    await bekle(3000);
    const saat = (kalan) => {
        const d = new Date(yer.imsak - kalan * 6e4);
        return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
    };
    /** Imsaga `kalan` dk kala dusen bildirimin seridine basili tutar; serit yaziyla aranamayacak kadar kisa kalir. */
    return async (kalan, bant = true) => {
        try {
            s.simctl('status_bar', UDID || 'booted', 'override', '--time', saat(kalan));
        } catch {
            /* yalniz gorunen saat; bolum dusmesin */
        }
        await bekle(Math.max(0, yer.imsak - kalan * 6e4 + 1500 - Date.now()));
        if (!bant) return bekle(3000);
        cek(`serit-${kalan}`);
        s.idb('ui', 'tap', '220', '95', '--duration', '1.2');
        await bekle(6000);
    };
}

(async () => {
    await bolum('yazi bulucu', () =>
        execFileSync('swiftc', ['-O', path.join(__dirname, 'simulator-metin-bul.swift'), '-o', path.join(cikis, 'agac', 'metin-bul')], { stdio: 'inherit' }),
    );

    const eskiDilim = [process.env.TZ, process.env.SIMCTL_CHILD_TZ];
    await bolum('sahur ani', async () => {
        const seridiAc = await sahurdaAc(64);
        await seridiAc(60);
        cek('36-sahur-bildirimi');
        const dugme = yaziBul(/Nasıl kılınır/i);
        if (!dugme) return;
        s.idb('ui', 'tap', ...dugme);
        await bekle(20000);
        cek('36-teheccud-rehberi');
    });
    await bolum('sahurdan sonra', async () => {
        const seridiAc = await sahurdaAc(4);
        // Sessiz (passive) bildirim bant gostermez, yalniz Bildirim Merkezi'ne duser.
        await seridiAc(0, false);
        await merkezdeAc(/öyle uyu/i);
        cek('36-sabah-kapali');
        s.idb('ui', 'button', 'HOME');
    });
    await bolum('rekat', async () => {
        // Simulatorde algilayici yok: uygulama kayitli aksam namazini oynatir (`RekatTelefon.swift`, 148 sn).
        const yer = imsagaKalanYer(-5, 'maghrib');
        process.env.TZ = yer.dilim;
        process.env.SIMCTL_CHILD_TZ = yer.dilim;
        process.env.SIMCTL_CHILD_NAMAZ_REKAT_ORNEKLER = path.join(__dirname, '../android/ortak-test/resources/rekat-ornekleri.json');
        const sayfa = async () => {
            await ayarlaraGit();
            await kaydirarakDokun(new RegExp(`^${m('Rekât sayma')}\\.`, 'i'), 'rekat satiri', 'rekat', { bekle: 3000 });
        };
        const say = async () => dokun(await agac('rekat-say'), new RegExp(`^${m('Rekât say')}$`, 'i'), 'rekat say', { bekle: 1500 });
        await temizAcilis('rekat', ['--boylam', String(yer.lng)]);
        await sayfa();
        cek('39-rekat-sayfa');
        await dokun(await agac('rekat-ayrinti'), new RegExp(`^${m('Ayrıntılı ayarlar')}`, 'i'), 'ayrinti', { bekle: 2500 });
        cek('39-rekat-ayrinti');
        await dokun(await agac('rekat-vakit'), new RegExp(`^${m('İkindi')}\\.`, 'i'), 'ikindi', { bekle: 2500 });
        cek('39-rekat-vakit');
        await temizAcilis('rekat', ['--boylam', String(yer.lng)]);
        await sayfa();
        await say();
        cek('39-rekat-cebe');
        await bekle(32000);
        cek('39-rekat-2');
        await bekle(10000);
        // Yarida uygulamadan cikilir: durur, bildirir, donunce sorar.
        s.idb('ui', 'button', 'HOME');
        await bekle(1500);
        cek('39-rekat-durdu');
        await bekle(3000);
        s.simctl('launch', UDID || 'booted', BUNDLE);
        await bekle(9000); // durdu seridi kapansin
        cek('39-rekat-soru');
        await dokun(await agac('rekat-kapat'), new RegExp(`^${m('Kapat')}$`, 'i'), 'soruyu kapat', { bekle: 1500 });
        await say();
        await bekle(62000);
        cek('39-rekat-3');
        await bekle(100000);
        cek('39-rekat-tamam');
        await dokun(await agac('rekat-ana'), SEKME('Bugün'), 'bugun sekmesi', { bekle: 3000 });
        cek('39-rekat-ana');
        delete process.env.SIMCTL_CHILD_NAMAZ_REKAT_ORNEKLER;
    });
    await bolum('koc onerileri', async () => {
        // Uygulama Istanbul diliminde kalir (`Etc/GMT` dilimi cihazda etkisiz kaldi); oneri gunu tutsun diye
        // bu bolum Istanbul'da 06:00'dan SONRA kosmali, yoksa kaydirilan yerin gunu takvimin gerisinde kalir.
        process.env.TZ = process.env.SIMCTL_CHILD_TZ = 'Europe/Istanbul';
        try {
            s.simctl('status_bar', UDID || 'booted', 'clear');
        } catch {
            /* yalniz gorunen saat */
        }
        const yer = imsagaKalanYer(-1, 'asr');
        // Ikindi bir dakika once girdi; oneri vakit girdikten bes dakika sonra duser.
        await temizAcilis('kocsesli', ['--boylam', String(yer.lng)]);
        await bekle(5000);
        s.idb('ui', 'button', 'HOME');
        const serit = await bildirimiBekle(/sesli söyleyeyim/i, 6 * 60000, 'koc sesli');
        cek('38-koc-sesli-serit');
        if (serit) {
            s.idb('ui', 'swipe', '220', '100', '220', '500', '--duration', '0.4');
            await bekle(6000);
            cek('38-koc-sesli-acik');
            // Genis kartta baslik iki satira bolunur.
            const baslik = yaziBul(/söyleyeyim mi/i);
            if (baslik) s.idb('ui', 'tap', ...baslik);
            await bekle(8000);
            cek('38-koc-sesli-pencere');
            await dokun(await agac('koc-sesli'), /koc-birincil/, 'koc birincil', { bekle: 2500 });
            cek('38-koc-sesli-kuruldu');
        }
        // Simulatorun saati ileri alinamaz: aksam bildirimi elle dusurulur, pencere gercektir.
        const cikisAni = kocCikisi();
        const cikisYazisi = cikisAni.toLocaleString('tr-TR', { weekday: 'long', hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Istanbul' });
        const [cikisGunu, cikisSaati] = cikisYazisi.split(' ');
        const alisilan = Math.ceil((cikisAni.getTime() + 60000) / 300000) * 300000;
        const alisilanSaati = new Date(alisilan).toLocaleString('tr-TR', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Istanbul' });
        // Dort oneri de aksam gelir; durum cubugu o saati gosterir.
        s.simctl('status_bar', UDID || 'booted', 'override', '--time', '20:30');
        for (const [ad, title, body, veri] of [
            ['sabah', 'Yarın seni ben kaldırayım mı?', 'Dokun, alarmın kurulsun.', { oneri: 'sabahAlarmi', vakit: 'imsak' }],
            ['bayram', 'Sabahlar sende kalsın', 'Sahur bitti, yarın seni ben kaldırayım.', { oneri: 'bayramSonrasi', vakit: 'imsak' }],
            ['gun', 'İkindi artık daha erken bitiyor', `${cikisGunu} vaktin sonu ${cikisSaati}. Genelde ${alisilanSaati} gibi kılıyorsun.`, { oneri: 'gunKisaliyor', vakit: 'ikindi', ek: { cikis: cikisAni.getTime(), alisilan } }],
            ['yatsi', 'Yatsı erken, sabah kolay', 'Erken kıldığın gecelerin sabahı daha dolu.', { oneri: 'erkenYatsi', vakit: 'yatsi', ek: { esikDk: 1380, gece: 17, sabah: 16, gecGece: 12, gecSabah: 0 } }],
        ]) {
            await temizAcilis('kocsabah', ['--boylam', '28.9784']);
            s.idb('ui', 'button', 'HOME');
            await bekle(2000);
            const yuk = path.join(cikis, 'agac', `koc-${ad}.json`);
            fs.writeFileSync(yuk, JSON.stringify({ aps: { alert: { title, body }, sound: 'default' }, body: { tip: 'koc_oneri', ...veri } }));
            const kalip = new RegExp(title.replace('?', '\\?'), 'i');
            // Serit dokunustan once kalkabilir; pencere acilana kadar bildirim yeniden dusurulur.
            for (let deneme = 0; deneme < 3; deneme++) {
                s.simctl('push', UDID || 'booted', BUNDLE, yuk);
                const yer = await bildirimiBekle(kalip, 30000, `koc ${ad}`, `38-koc-${ad}-serit`);
                if (yer) s.idb('ui', 'tap', ...yer);
                await bekle(9000);
                if (bul(await agac(`koc-${ad}-pencere`), /koc-birincil/)) break;
                s.idb('ui', 'button', 'HOME');
                await bekle(2000);
            }
            cek(`38-koc-${ad}-pencere`);
        }
        s.simctl('status_bar', UDID || 'booted', 'clear');
        // Yoklama gercektir: ogle 39 dk once giren yerde bildirim 42. dakikada duser.
        await temizAcilis('kocyoklama', ['--boylam', String(imsagaKalanYer(-39, 'dhuhr').lng)]);
        await bekle(5000);
        s.idb('ui', 'button', 'HOME');
        await bildirimiBekle(/seni bekliyor/i, 6 * 60000, 'koc yoklama', '38-koc-yoklama-serit');
        await temizAcilis('kockutu', ['--boylam', '28.9784']);
        await ayarlaraGit();
        cek('38-koc-kutu');
    });
    [process.env.TZ, process.env.SIMCTL_CHILD_TZ] = eskiDilim;
    for (const ad of ['TZ', 'SIMCTL_CHILD_TZ']) if (process.env[ad] === 'undefined') delete process.env[ad];
    await bolum('sehir ani', async () => {
        await temizAcilis('sehir');
        await bekle(5000);
        s.idb('ui', 'button', 'HOME');
        s.simctl('status_bar', UDID || 'booted', 'override', '--time', '09:41');
        await bekle(3000);
        // Duran konumun damgasi bayat sayilir; yuruyen konum gercek telefondaki gibi taze gelir.
        s.simctl('location', UDID || 'booted', 'start', '--speed=3', '39.9043,41.2679', '39.9143,41.2779');
        const kalip = /vakitlerine geçildi|Erzurum|erken/i;
        // Bolge cikisi gelmezse uygulama yeniden acilir: bolge kurulurken disarida oldugu gorulur.
        let yer = await bildirimiBekle(kalip, 3 * 60000, 'sehir');
        if (!yer && !(await merkezdeAc(kalip))) {
            await s.yenidenBaslat();
            cek('37-sehir-ici');
            s.idb('ui', 'button', 'HOME');
            yer = await bildirimiBekle(kalip, 90000, 'sehir, yeniden acilis');
        }
        cek('37-sehir-seridi');
        s.idb('ui', 'swipe', '220', '100', '220', '500', '--duration', '0.4');
        await bekle(6000);
        cek('37-sehir-bildirimi');
        const kap = s.simctl('get_app_container', UDID || 'booted', BUNDLE, 'data').trim();
        fs.cpSync(path.join(kap, 'Library', 'Application Support', BUNDLE, 'RCTAsyncLocalStorage_V1'), path.join(cikis, 'agac', 'sehir-depo'), { recursive: true });
    });
    s.simctl('location', UDID || 'booted', 'set', '41.0082,28.9784');

    await bolum('ana ekran', async () => {
        await temizAcilis('ozellik');
        cek('01-ana-ekran');
        // Nafile zincir satirlari (kusluk sabahin, evvabin aksamin ardinda).
        if (await getir(/nafile-satir-(kusluk|evvabin)|, nafile,/, 'nafile-satiri', { ust: 0.15, alt: 0.85 })) cek('02-ana-nafile-zinciri');
    });

    // Samimiyet: o anki vakit kilinmamis tohumla "Kıldım" → dugme duaya doner (Android 19-kabul).
    await bolum('kabul', async () => {
        await temizAcilis('kildim');
        cek('19-kabul-once');
        const ogeler = await agac('kabul');
        if (!(await dokun(ogeler, /vakit-karti-kildim|Kılındı olarak işaretle/, 'kildim dugmesi', { bekle: 900 }))) return;
        // Dua gorunur gorunmez kare: kaza onerisi 1,6 sn sonra acilir.
        cek('19-kabul-sonra');
        const sonra = await agac('kabul-sonra');
        if (bul(sonra, new RegExp(`^${m('Yine de işaretleyin')}$`))) {
            await dokun(sonra, new RegExp(`^${m('Yine de işaretleyin')}$`), 'kerahat onayi', { bekle: 900 });
            cek('19-kabul-sonra');
        }
        await bekle(1500);
        cek('19-kabul-yerlesti');
    });

    // Uygulamanin KENDI planladigi bildirim, kilit ekraninda: resim ekinin paketten geldigini kanitlar.
    await bolum('bildirim', async () => {
        await temizAcilis('bildirim');
        // Izin ilk acilista verilir; plan izinliyken yeniden kurulsun.
        await s.yenidenBaslat();
        await bekle(10000);
        s.idb('ui', 'button', 'LOCK');
        await bekle(75000);
        cek('60-bildirim-kilit');
        await s.yenidenBaslat();
        await bekle(8000);
        // Bant ~5 sn durur; agactan beklemek yavas → dakikada bir gelen hatirlatma yakalanana dek asagi cekilir.
        // Bant yokken cekmek yalniz sayfayi oynatir. Acilan kart kareyi belirgin buyutur (ana ekran ~340 KB).
        const acikMi = (ad) => fs.statSync(path.join(cikis, `${ad}.png`)).size > 430000;
        let acildi = false;
        for (let i = 0; i < 60 && !acildi; i++) {
            s.idb('ui', 'swipe', '220', '100', '220', '500', '--duration', '0.4');
            await bekle(1200);
            cek('61-bildirim-acik');
            if (!acikMi('61-bildirim-acik')) continue;
            await bekle(3500);
            cek('61-bildirim-acik');
            acildi = acikMi('61-bildirim-acik');
        }
        if (acildi) {
            // Dugmeyi sistem cizer, yeri kartin boyuyla sabittir. Basis kaydi tani/depo'daki gun kaydindan okunur.
            s.idb('ui', 'tap', '220', '270');
            await bekle(6000);
            cek('62-bildirim-kildim');
        } else console.error('UYARI: bildirim yakalanamadi');
        // Bildirim gelmediyse sebep burada: uygulamanin kendi gunlugu, sistemin bekleyen listesi ve teslim kaydi.
        const kap = s.simctl('get_app_container', UDID || 'booted', BUNDLE, 'data').trim();
        const tani = path.join(cikis, 'tani');
        fs.cpSync(path.join(kap, 'Library/Application Support', BUNDLE), path.join(tani, 'depo'), { recursive: true });
        fs.writeFileSync(path.join(tani, 'sistem.log'), execFileSync('xcrun', ['simctl', 'spawn', UDID || 'booted', 'log', 'show', '--last', '8m', '--style', 'compact', '--predicate',
            `(subsystem BEGINSWITH "com.apple.UserNotifications" OR subsystem = "com.apple.usernotifications") AND eventMessage CONTAINS "${BUNDLE}"`], { maxBuffer: 1 << 28 }));
        fs.cpSync(path.join(kap, '../../../../Library/UserNotifications'), path.join(tani, 'bekleyen'), { recursive: true });
    });

    await bolum('sade gorunum', async () => {
        await temizAcilis('sade');
        await agac('sade');
        cek('03-sade-gorunum');
    });

    await bolum('ayarlar', async () => {
        await temizAcilis('ozellik');
        if (!(await ayarlaraGit())) return;
        cek('04-ayarlar');
        // Ayarlar koku artik kisa; "alt" karesi Yardim sayfasidir.
        if (!(await kaydirarakDokun(new RegExp(`^${m('Yardım')}\\.`, 'i'), 'yardim satiri', 'yardim', { bekle: 3000 }))) return;
        cek('05-ayarlar-alt');
    });

    await bolum('muhafiz', async () => {
        await temizAcilis('ozellik');
        if (!(await hatirlatmalaraGit('muhafiz-hub'))) return;
        if (!(await kaydirarakDokun(new RegExp(`^${m('Vakit çıkmadan')}\\.`, 'i'), 'vakit cikmadan satiri', 'muhafiz-satiri', { bekle: 3000 }))) return;
        cek('06-muhafiz');
        // Sabah'in "Ozel" parcasi "Kendim ayarlayayim" katini ve Sabah kartini BIRLIKTE acar.
        // (Sayfanin dibindeki "Kendim ayarlayayim" satiri getir bandinin [0.12, 0.8] altinda
        // kaliyordu: sayfa sona dayandigi icin kaydirilamaz → 07/08 cekilmiyordu.) Yedek yol:
        // eski satir + Sabah kartina dokunus.
        if (!(await kaydirarakDokun(/vakit-duzey-imsak-ozel/, 'sabah ozel parcasi', 'sabah-ozel', { bekle: 2500 }))) {
            if (!(await kaydirarakDokun(/kendim-ayarlayayim|^Kendim ayarlayayım/i, 'kendim ayarlayayim', 'kendim', { bekle: 2000 }))) return;
            if (!(await dokun(await agac('muhafiz'), /sabah vakti hatırlatma/i, 'sabah vakit karti', { bekle: 2500 }))) return;
        }
        if (await getir(/^zaman-seridi(-cumle)?$|ilk hatırlatma/i, 'serit', { ust: 0.3, alt: 0.55 })) cek('07-muhafiz-zaman-seridi');
        if (!(await kaydirarakDokun(/^adim-duzenle-0$|1\. hatırlatma.*düzenleyin/i, 'ilk adim', 'ilk-adim', { bekle: 3000 }))) return;
        cek('08-adim-detay');
        // Gercek alarm "Nasıl" izgarasindaki karodur (Gelişmiş'i acmak gerekmez).
        const anahtar = await getir(/adim-alarm-anahtari/, 'alarm-anahtari', { ust: 0.3, alt: 0.75 });
        cek('09-adim-detay-anahtarlar');
        // "Tekrarla" AÇIK: aralık seçicisi + canlı cümle; sonra şeritte tekrar tikleri.
        const tekrar = await getir(new RegExp(`adim-tekrar-anahtari|^${m('Tekrarla')}$`), 'tekrar-anahtari', { ust: 0.25, alt: 0.6 });
        if (tekrar) {
            await dokun(tekrar.ogeler, new RegExp(`adim-tekrar-anahtari|^${m('Tekrarla')}$`), 'tekrar anahtari', { bekle: 1500 });
            if (!bul(await agac('tekrar-acik-1'), new RegExp(sablon('{ad} artır', { ad: m('Tekrar aralığı') })))) {
                const guncel = bul(await agac('tekrar-anahtari-tekrar'), new RegExp(`adim-tekrar-anahtari|^${m('Tekrarla')}$`));
                if (guncel) await s.anahtariSurukle(guncel);
            }
            await agac('tekrar-acik');
            cek('44-adim-detay-tekrar-acik');
        }
        if (!anahtar) return;
        // `idb ui tap` UISwitch'i toggle ETMEZ: once dokun, olmazsa surukle.
        await dokun(anahtar.ogeler, /adim-alarm-anahtari/, 'alarm anahtari', { bekle: 2000 });
        let onay = bul(await agac('alarm-onay-1'), new RegExp(`^${m('Alarmı açın')}$`));
        if (!onay) {
            const guncel = bul(await agac('alarm-anahtari-tekrar'), /adim-alarm-anahtari/);
            if (guncel) await s.anahtariSurukle(guncel);
            onay = bul(await agac('alarm-onay-2'), new RegExp(`^${m('Alarmı açın')}$`));
        }
        if (onay) {
            cek('10-alarm-onay');
            await dokun(await agac('alarm-onay-kapat'), new RegExp(`^${m('Vazgeç')}$`), 'vazgec');
        } else {
            console.error('  alarm onay modali acilamadi (UISwitch idb ile degismedi)');
        }
        // Detayı kapat: şeritte tekrar tikleri (tekrar yukarıda açıldıysa).
        if (tekrar && (await dokun(await agac('adim-kapat'), new RegExp(`^${m('Kapat')}$`), 'detay kapat', { bekle: 2000 }))) {
            if (await getir(/^zaman-seridi(-cumle)?$|ilk hatırlatma/i, 'serit-tekrar', { ust: 0.3, alt: 0.55 })) cek('45-zaman-seridi-tekrar');
        }
    });

    await bolum('bildirim siniri', async () => {
        await temizAcilis('butce');
        if (!(await hatirlatmalaraGit('butce-hub'))) return;
        const kart = await getir(/bildirim-butce-karti/, 'butce-karti', { ust: 0.1, alt: 0.6 });
        cek('11-muhafiz-butce-karti');
        if (!kart) return;
        await dokun(kart.ogeler, /bildirim-butce-karti/, 'butce karti', { bekle: 3000 });
        await agac('bildirim-siniri');
        cek('12-bildirim-siniri-rehberi');
    });

    await bolum('bildirim ayarlari', async () => {
        // Hatirlatmalar sayfasi + ayrinti sayfalari; her ayrinti temiz acilistan
        // (geri gezinmeye guvenmeden).
        await temizAcilis('ozellik');
        if (!(await hatirlatmalaraGit('hatirlatmalar'))) return;
        cek('13-bildirim-ayarlari');
        if (await ayrintiyaGit('satir-cuma', 'cuma')) cek('14-cuma');
        if (await ayrintiyaGit('satir-yatis', 'yatis')) cek('15-yatis');
        if (await ayrintiyaGit('satir-camiye-git', 'camiye-git')) cek('16-camiye-git');
    });

    await bolum('nafile', async () => {
        await temizAcilis('ozellik');
        if (!(await hatirlatmalaraGit('nafile-hub'))) return;
        if (!(await kaydirarakDokun(new RegExp(`^${m('Nafile namazlar')}\\.`, 'i'), 'nafile satiri', 'nafile', { bekle: 3000 }))) return;
        cek('17-nafile');
        if (await getir(new RegExp(`nafile-kart-teheccud|^${sablon('{ad} hatırlatması', { ad: m('Teheccüd') })}(?: \\||$)`, 'i'), 'teheccud', { ust: 0.15, alt: 0.45 })) {
            cek('18-nafile-teheccud');
        }
    });

    await bolum('kaza', async () => {
        await temizAcilis('ozellik');
        const a = await agac('kaza-oncesi');
        if (!(await dokun(a, SEKME('Kaza'), 'kaza sekmesi', { bekle: 3000 }))) return;
        cek('19-kaza');
        if (await dokun(await agac('kaza-hedef'), /kaza-hedef-ekle/, 'kaza hedef', { bekle: 2500 })) cek('19-kaza-hedef');
        // "Her farzla bir kaza" Dalga 4'ten beri kokte degil: Diger > Kaza ayarlari.
        if (!(await dokun(await agac('kaza-diger'), new RegExp(`^${sablon('Diğer: hedef, geçmiş, ayarlar')}`, 'i'), 'kaza diger menusu', { bekle: 2000 }))) return;
        if (!(await dokun(await agac('kaza-diger-acik'), new RegExp(`^${m('Kaza ayarları')}`, 'i'), 'kaza ayarlari', { bekle: 3000 }))) return;
        if (await getir(new RegExp(`^${m('Her farzdan sonra kaza önerin')}(?: \\||$)`, 'i'), 'her-farzla', { ust: 0.3, alt: 0.65 })) cek('20-kaza-her-farzla');
    });

    await bolum('neler yeni', async () => {
        await temizAcilis('ozellik');
        if (!(await ayarlaraGit())) return;
        if (!(await kaydirarakDokun(new RegExp(`^${m('Yardım')}\\.`, 'i'), 'yardim satiri', 'yardim', { bekle: 3000 }))) return;
        if (!(await kaydirarakDokun(new RegExp(`^${m('Neler yeni')}\\.`, 'i'), 'neler yeni satiri', 'neler-yeni', { bekle: 3000 }))) return;
        cek('21-neler-yeni');
    });

    await bolum('seferilik', async () => {
        await temizAcilis('ozellik');
        if (!(await ayarlaraGit())) return;
        if (!(await kaydirarakDokun(new RegExp(`^${m('Namaz vakitleri')}\\.`, 'i'), 'namaz vakitleri satiri', 'namaz-vakitleri', { bekle: 3000 }))) return;
        if (!(await kaydirarakDokun(new RegExp(`^${m('Yolculuk bilgisi')}\\.`, 'i'), 'yolculuk satiri', 'seferilik', { bekle: 3000 }))) return;
        cek('22-seferilik');
    });

    await bolum('gunun ayeti', async () => {
        await temizAcilis('ozellik');
        if (!(await ayarlaraGit())) return;
        cek('58-ayarlar-ayet-karti');
        const bas = async (kimlik, sure = 2500) => dokun(await agac(kimlik), new RegExp(kimlik), kimlik, { bekle: sure });
        if (!(await bas('ayarlar-gunun-ayeti', 4000))) return;
        // Yavas makinede ekran 4 sn'de gelmeyebiliyor; kare acilmadan cekilmesin.
        for (let i = 0; i < 10 && !bul(await agac(`gunun-ayeti-acilis-${i}`), /gunun-ayeti-siklik-ac/); i++) await bekle(1000);
        cek('59-gunun-ayeti');
        await bas('gunun-ayeti-siklik-ac');
        cek('61-gunun-ayeti-siklik');
        await bas('gunun-ayeti-geri');
        await bas('gunun-ayeti-paylas-ac');
        cek('59g-gunun-ayeti-paylas');
        await bas('gunun-ayeti-geri');
        await bas('gunun-ayeti-kalem');
        cek('61d-gunun-ayeti-kalem');
        await bas('gunun-ayeti-tamam');
        await bas('gunun-ayeti-kur');
        cek('62a-gunun-ayeti-kurulum');
        await bas('gunun-ayeti-nasil-duracak');
        cek('62b-gunun-ayeti-nasil-duracak');
    });

    await bolum('ayet ve bilgi', async () => {
        await temizAcilis('ozellik');
        cek('76-ana-bilgi-satiri');
        const bas = async (kimlik, sure = 2500) => dokun(await agac(kimlik), new RegExp(kimlik), kimlik, { bekle: sure });
        await bas('ana-bilgi-satiri', 6000);
        cek('76a-ana-bilgi-cevap');
        await temizAcilis('ozellik');
        if (!(await ayarlaraGit())) return;
        if (!(await bas('ayarlar-gunun-ayeti', 4000))) return;
        for (let i = 0; i < 10 && !bul(await agac(`ayet-bilgi-acilis-${i}`), /gunun-ayeti-siklik-ac/); i++) await bekle(1000);
        await bas('gunun-ayeti-siklik-ac');
        cek('77-icerik-secimi');
        await bas('gunun-ayeti-icerik-ikisi');
        await bas('gunun-ayeti-geri');
        cek('78-ikisi');
        await bas('gunun-ayeti-kur');
        await bas('gunun-ayeti-nasil-duracak', 900);
        cek('79-ikisi-kilit-onizleme');
        await bekle(5000);
        s.idb('ui', 'button', 'HOME');
        // Ucu de sabit icerik gosterir: ikisi (buyuk), bilgi (orta); ikinci sayfada ayet ve bilgi (kucuk), ikisi (orta).
        await kutulariKoy('large:AyetVeBilgiWidget,medium:GununBilgisiWidget/small:GununAyetiWidget,small:GununBilgisiWidget,medium:AyetVeBilgiWidget');
        for (let i = 0; i < 8 && !yaziBul(/GÜNÜN AYETİ/i); i++) await bekle(15000);
        cek('80-ikisi-kutu-buyuk-orta');
        // Kutu satirinin altindaki bosluktan kaydirilir: kutudan baslayan kaydirma yutuluyor.
        s.idb('ui', 'swipe', '340', '690', '60', '690', '--duration', '0.4');
        await bekle(6000);
        cek('80a-ikisi-kutu-kucuk');
        s.simctl('launch', UDID, BUNDLE);
        await bekle(12000);
        if (!(await ayarlaraGit())) return;
        await bas('ayarlar-gunun-ayeti', 6000);
        await bas('gunun-ayeti-siklik-ac');
        await bas('gunun-ayeti-icerik-bilgi');
        await bas('gunun-ayeti-geri');
        cek('81-bilgi');
        s.idb('ui', 'button', 'HOME');
        await bekle(15000);
        // Uygulamadan cikis uygulamanin sayfasina doner; ikinci HOME ilk sayfaya (buyuk + orta) gider.
        s.idb('ui', 'button', 'HOME');
        await bekle(6000);
        cek('82a-bilgi-kutu-buyuk-orta');
        s.idb('ui', 'swipe', '340', '690', '60', '690', '--duration', '0.4');
        await bekle(6000);
        cek('82-bilgi-kutu-kucuk');
        const soru = yaziBul(/Bunu biliyor/i);
        if (!soru) return;
        s.idb('ui', 'tap', ...soru);
        await bekle(10000);
        cek('83-kutudan-cevap');
    });

    await bolum('namazda sessiz', async () => {
        // iPhone: Odak + Kisayollar kurulum rehberi (Android'deki Camideyim'in karsiligi).
        await temizAcilis('ozellik');
        if (!(await ayarlaraGit())) return;
        if (!(await kaydirarakDokun(new RegExp(`^${m('Namazda sessiz')}\\.`, 'i'), 'namazda sessiz satiri', 'namazda-sessiz', { bekle: 4000 }))) return;
        cek('23-namazda-sessiz');
        const tamam = await getir(/adim-odak-tamam|Namaz odağını oluşturun: tamamladım/i, 'odak-tamam', { ust: 0.3, alt: 0.8 });
        if (tamam) {
            await dokun(tamam.ogeler, /adim-odak-tamam|Namaz odağını oluşturun: tamamladım/i, 'odak tamamladim', { bekle: 1500 });
        }
        if (await getir(/cami-osm:|Haritalar’da görün/i, 'camiler', { ust: 0.15, alt: 0.6 })) cek('24-namazda-sessiz-camiler');
        if (await getir(/kisayollari-ac|Kısayollar'ı açın/i, 'kisayollar', { ust: 0.4, alt: 0.85 })) cek('25-namazda-sessiz-vakit');

        // Cami bildirimi acik, konum izni "Her zaman" degil: neden + "Acin"; "Cami degil" denen yer + "Geri alin".
        try {
            s.simctl('privacy', UDID || 'booted', 'revoke', 'location', BUNDLE);
        } catch {
            /* izin zaten yok */
        }
        await temizAcilis('cami');
        if (!(await ayarlaraGit())) return;
        if (!(await kaydirarakDokun(new RegExp(`^${m('Namazda sessiz')}\\.`, 'i'), 'namazda sessiz satiri', 'namazda-sessiz-cami', { bekle: 4000 }))) return;
        cek('23b-namazda-sessiz-cami-izin');
        // iPhone'da da Camilerim haritasi: kendi yer ekleme, favori, "Cami degil".
        const satir = await getir(/^camilerim$|Camilerim, yakındaki camilerin haritası/i, 'camilerim-satiri', { ust: 0.2, alt: 0.8 });
        if (satir && (await dokun(satir.ogeler, /^camilerim$|Camilerim, yakındaki camilerin haritası/i, 'camilerim', { bekle: 8000 }))) cek('23c-camilerim-harita');
    });

    await bolum('konum', async () => {
        const konumaGit = async (etiket) => {
            await temizAcilis('ozellik');
            if (!(await ayarlaraGit())) return false;
            if (!(await kaydirarakDokun(new RegExp(`^${m('Namaz vakitleri')}\\.`, 'i'), 'namaz vakitleri satiri', etiket, { bekle: 3000 }))) return false;
            return kaydirarakDokun(new RegExp(`^${m('Konum')}\\.`, 'i'), 'konum satiri', etiket, { bekle: 3000 });
        };
        const OTO = new RegExp(`^${m('Otomatik konum seç')}`, 'i');
        // Izin varken: ilce adi telefonun icindeki sinir verisinden gelir (simulator Istanbul Fatih'te).
        if (await konumaGit('konum')) {
            await dokun(await agac('konum-yontem'), OTO, 'otomatik konum', { bekle: 12000 });
            cek('28-konum-otomatik');
        }
        // Izin yokken: sistem sorusundan onceki aciklama.
        s.simctl('privacy', UDID || 'booted', 'reset', 'location', BUNDLE);
        if (!(await konumaGit('konum-izin'))) return;
        await dokun(await agac('konum-izin-yontem'), OTO, 'otomatik konum (izinsiz)', { bekle: 3000 });
        cek('29-konum-izni');
    });

    // Uygulama KAPALIYKEN camiye giris: bolge olayi uygulamayi arka planda uyandirmali, 3 dk sonra
    // "Camidesiniz" gelmeli; bildirimden "Kıldım" uygulamayi acmadan islenmeli. Kayit videoyla saklanir.
    await bolum('cami ani', async () => {
        const MESCIT = '40.9900,28.9900'; // denizde: gercek camilerin bolgelerinden uzak
        s.simctl('privacy', UDID || 'booted', 'grant', 'location-always', BUNDLE);
        s.simctl('location', UDID || 'booted', 'set', '40.9950,28.9750');
        const video = spawn('xcrun', ['simctl', 'io', UDID || 'booted', 'recordVideo', '--codec=h264', '--force', path.join(cikis, 'cami-ani.mp4')], { stdio: 'ignore' });
        try {
            await temizAcilis('cami', ['--kendi-yer', MESCIT]);
            if (!(await ayarlaraGit())) return;
            if (!(await kaydirarakDokun(new RegExp(`^${m('Namazda sessiz')}\\.`, 'i'), 'namazda sessiz satiri', 'cami-ani', { bekle: 4000 }))) return;
            // Tohumda anahtar kapali: kullanici gibi acilir, bolgeler o an kurulur. idb tap UISwitch'i cevirmez.
            const anahtar = bul(await agac('cami-ani-anahtar'), /cami-bildirimi-anahtar/);
            if (anahtar) await s.anahtariSurukle(anahtar);
            const sonra = bul(await agac('cami-ani-anahtar-sonra'), /cami-bildirimi-anahtar/);
            console.log(`  cami anahtari degeri: ${sonra ? sonra.AXValue : 'bulunamadi'}`);
            await bekle(8000);
            cek('90-cami-ani-anahtar');
            // Kurulumdan sonraki ilk dakikanin olaylari bilerek sayilmaz.
            await bekle(75000);
            s.simctl('terminate', UDID || 'booted', BUNDLE);
            s.idb('ui', 'button', 'HOME');
            await bekle(3000);
            s.simctl('location', UDID || 'booted', 'set', MESCIT);
            // Giris bildirimi sessizdir (bant yok) ve 3 dk kalinca duser: yalniz Bildirim Merkezi'nde gorunur.
            await bekle(4 * 60000);
            s.idb('ui', 'swipe', '100', '2', '100', '800', '--duration', '0.6');
            await bekle(2500);
            const yer = yaziBul(/Camidesiniz/i);
            cek('91-cami-ani-giris');
            if (!yer) return console.error('  UYARI: Bildirim Merkezinde Camidesiniz yok');
            s.idb('ui', 'tap', ...yer, '--duration', '1.5');
            await bekle(6000);
            cek('92-cami-ani-dugmeler');
            const kildim = yaziBul(new RegExp(`^${m('Kıldım')}$`, 'i'));
            if (!kildim) return;
            s.idb('ui', 'tap', ...kildim);
            await bildirimiBekle(/kabul etsin/i, 20000, 'kildim onayi', '93-cami-ani-kildim-onayi');
            await bekle(4000);
            cek('94-cami-ani-sonrasi');
        } finally {
            video.kill('SIGINT');
            await bekle(3000);
            const kap = s.simctl('get_app_container', UDID || 'booted', BUNDLE, 'data').trim();
            const tani = path.join(cikis, 'tani-cami');
            fs.cpSync(path.join(kap, 'Library/Application Support', BUNDLE), path.join(tani, 'depo'), { recursive: true });
            fs.writeFileSync(path.join(tani, 'sistem.log'), execFileSync('xcrun', ['simctl', 'spawn', UDID || 'booted', 'log', 'show', '--last', '15m', '--style', 'compact', '--predicate',
                `eventMessage CONTAINS "${BUNDLE}" OR process == "locationd" OR subsystem == "com.apple.locationd.Core"`], { maxBuffer: 1 << 28 }));
            s.simctl('location', UDID || 'booted', 'set', '41.0082,28.9784');
        }
    });

    await bolum('oruc', async () => {
        // iPhone'da iftar/sahur geri sayimi canli etkinliktir; anahtarlar bu sayfadadir.
        if (!(await ayrintiyaGit('satir-oruc', 'oruc'))) return;
        cek('26-oruc');
        if (await getir(/oruc-sayac-iftar/, 'oruc-sayac', { ust: 0.3, alt: 0.8 })) cek('27-oruc-geri-sayim');
    });

    await bolum('canli etkinlikler', async () => {
        await temizAcilis('ozellik');
        if (!(await ayarlaraGit())) return;
        if (!(await kaydirarakDokun(new RegExp(`^${m('Saat ve widget')}\\.`, 'i'), 'saat widget satiri', 'saat-widget', { bekle: 3000 }))) return;
        cek('28-saat-widget');
        if (!(await kaydirarakDokun(new RegExp(`^${m('Canlı etkinlikler')}\\.`, 'i'), 'canli satiri', 'canli', { bekle: 3000 }))) return;
        cek('29-canli-etkinlikler');
    });

    // Dunya kutulari: ana ekran kaydina yazilir (galeri dokunuslari yavas makinede yutuluyor).
    await bolum('dunya kutulari', async () => {
        // Kutunun saat yazisi cihazin saat dilimindedir; simulator onu makineden alir.
        execFileSync('sudo', ['systemsetup', '-settimezone', 'Europe/Istanbul'], { stdio: 'inherit' });
        // Kare her kosuda ayni sahneyi gostersin: ikindi vakti.
        const saat = (...a) => execFileSync('sudo', a, { stdio: 'inherit' });
        saat('systemsetup', '-setusingnetworktime', 'off');
        const gun = execFileSync('date', ['+%m%d'], { encoding: 'utf8' }).trim();
        saat('date', `${gun}1630`);
        await temizAcilis('kildim');
        await bekle(20000);
        await kutulariKoy('NamazDunyaWidget');
        // Acilistan sonra kutu ilk kez cizilir; yuk dusene kadar bos durabilir.
        for (let i = 0; i < 12 && !yaziBul(/kıldım/i); i++) await bekle(15000);
        cek('71-dunya-buyuk-orta');
        s.idb('ui', 'swipe', '340', '640', '60', '640', '--duration', '0.4');
        await bekle(6000);
        cek('72-dunya-kucuk');
        s.idb('ui', 'swipe', '60', '640', '340', '640', '--duration', '0.4');
        await bekle(6000);
        const dugme = yaziBul(/kıldım/i);
        if (!dugme) return;
        s.idb('ui', 'tap', ...dugme);
        await bekle(20000);
        cek('74-dunya-kildim');
    });

    // Ayri bolum: ustteki yarida dusse de makinenin saati duzelir (kareler yuklenebilsin).
    await bolum('dunya kutulari', async () => {
        execFileSync('sudo', ['systemsetup', '-setusingnetworktime', 'on'], { stdio: 'inherit' });
    });

    const kareler = fs.readdirSync(cikis).filter((f) => /\.png$/i.test(f)).sort();
    console.log(`\nToplam ${kareler.length} kare (tema: ${TEMA}): ${kareler.join(', ')}`);
    if (!kareler.length) process.exit(1);
})().catch((e) => {
    console.error('HATA', e.message);
    process.exit(1);
});
