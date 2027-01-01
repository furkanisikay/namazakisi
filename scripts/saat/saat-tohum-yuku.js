#!/usr/bin/env node
/**
 * Wear OS saat ekran goruntuleri icin TOHUM YUKU (issue #269 sozlesmesi).
 *
 * Saat vakitleri telefondan Data Layer ile alir; emulatorde telefon yoktur. Hat bu
 * betikle, telefonun gonderecegi yukun BIREBIR seklini uretir ve saatin kendi
 * deposuna (`YukDeposu`: SharedPreferences `saat_veri`, anahtar `yuk`) `run-as` ile
 * yazar. Saat koduna tohum alicisi EKLENMEDI → uretim davranisi degismez.
 *
 * Hesap telefonun yoluyla ayni: `CalculationMethod.Turkey()` (asr-i evvel), gun
 * bazinda ayri `PrayerTimes`, Istanbul (Fatih) koordinati, dun + 30 gun (31 gun —
 * `WEAR_GUN_SAYISI`). Kilinmislik gercekci: vakti GIRMIS namazlar kilinmis, SU ANKI
 * vakit kilinmamis (ekranda "Kıldım" onayi cekilebilsin). Muhafiz plani BOS:
 * kare cekerken saatin kendi alarmlari bildirim gondermesin.
 *
 * Nobetci: src/core/wear/__tests__/saatTohumYuku.test.ts — `wearYukuGecerliMi`
 * ve `gunVakitleriniHesapla` ile birebir.
 *
 * Kullanim: node scripts/saat/saat-tohum-yuku.js <cikis-xml> [HH:MM | aksam] [--kilindi]
 *   HH:MM = bugunun o saati (Istanbul); --kilindi = su anki vakit de kilinmis.
 *   aksam = bugunun aksami 5 dk once girmis gibi; o an son satira (epoch sn) yazilir.
 */
'use strict';

const fs = require('fs');

const KOORDINAT = { lat: 41.0082, lng: 28.9784 };
const KONUM_ADI = 'Fatih, İstanbul';
const GUN_SAYISI = 31;
const SAAT_DILIMI = 'Europe/Istanbul';
const VAKITLER = ['imsak', 'gunes', 'ogle', 'ikindi', 'aksam', 'yatsi'];
const ADHAN_ALANI = { imsak: 'fajr', gunes: 'sunrise', ogle: 'dhuhr', ikindi: 'asr', aksam: 'maghrib', yatsi: 'isha' };

/** Anin Istanbul takvim gunu ('YYYY-MM-DD'). */
function istanbulGunu(ms) {
    // en-CA bicimi YYYY-MM-DD verir.
    return new Intl.DateTimeFormat('en-CA', {
        timeZone: SAAT_DILIMI,
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
    }).format(new Date(ms));
}

function gunEkle(iso, n) {
    const [y, m, d] = iso.split('-').map(Number);
    const t = new Date(Date.UTC(y, m - 1, d + n));
    return t.toISOString().slice(0, 10);
}

/** Telefonun `gunVakitleriniHesapla` yolu (yerel y/a/g bilesenleriyle `Date`). */
function gunVakitleri(iso) {
    const { Coordinates, CalculationMethod, PrayerTimes } = require('adhan');
    const [y, m, d] = iso.split('-').map(Number);
    const pt = new PrayerTimes(
        new Coordinates(KOORDINAT.lat, KOORDINAT.lng),
        new Date(y, m - 1, d),
        CalculationMethod.Turkey()
    );
    const sonuc = {};
    for (const v of VAKITLER) sonuc[v] = pt[ADHAN_ALANI[v]].getTime();
    return sonuc;
}

/**
 * Yuk nesnesi. Aktif gun telefonla ayni kural: su an < bugunun imsaki ise DUN
 * (yatsi suruyor). Aktif gunde vakti girmis namazlar kilinmis, en son giren
 * (su anki) vakit kilinmamis; aktif gunden onceki gun tamamen kilinmis.
 */
function tohumYuku(simdiMs = Date.now(), simdikiKilindi = false) {
    const bugun = istanbulGunu(simdiMs);
    const dun = gunEkle(bugun, -1);
    const gunler = [];
    for (let i = 0; i < GUN_SAYISI; i++) {
        const tarih = gunEkle(dun, i);
        gunler.push({ tarih, vakitler: gunVakitleri(tarih), kilinan: [] });
    }
    const aktifIndeks = simdiMs < gunler[1].vakitler.imsak ? 0 : 1;
    const farzlar = VAKITLER.filter((v) => v !== 'gunes');
    const girmis = farzlar.filter((v) => gunler[aktifIndeks].vakitler[v] <= simdiMs);
    gunler[aktifIndeks].kilinan = simdikiKilindi ? girmis : girmis.slice(0, -1);
    if (aktifIndeks === 1) gunler[0].kilinan = [...farzlar];

    return {
        surum: 2,
        geriAlinir: true,
        konumAdi: KONUM_ADI,
        // Kible (saat W2): telefonla ayni kural — 1 ondaliga yuvarlanmis yaklasik konum
        // (`wearKonumuOlustur`; testte karsilastirilir).
        konum: { lat: Math.round(KOORDINAT.lat * 10) / 10, lng: Math.round(KOORDINAT.lng * 10) / 10 },
        // KAZA_SABITLERI.MEKRUH_TOLERANS_DK / ISTIVA (testte karsilastirilir).
        kerahatDk: { suruk: 20, istiva: 5, gurub: 20 },
        gunler,
        muhafiz: [],
        rekat: REKAT_PLANI,
        // Sessiz uyandirma ekrani (`UyandirmaAktivite`) karesi icin TEK kayit. Ani ve son
        // ani DUNDE: zincir onu hic calmaz (pencere gecmis); ekran kaydi kimlikle bulup
        // cizer. Metin uygulamanin gercek muhafiz bicimi (basligiOlustur +
        // muhafizMetinYardimcisi). Kare hatti saati dunun 06:51'ine alip ekrani acar;
        // bitis 07:16 → "Güneşe 25 dk" (telefonun alarm karesiyle ayni an).
        uyandirma: [
            {
                id: UYANDIRMA_KARE_KIMLIGI,
                ms: Date.parse(`${dun}T06:16:00+03:00`),
                sonMs: Date.parse(`${dun}T07:16:30+03:00`),
                tarih: gunler[0].tarih,
                tur: 'imsak',
                baslik: 'Sabah · 25 dk kaldı ⏰',
                govde: 'Vakit daralmaya başladı, fırsat varken kıl.',
            },
        ],
    };
}

/** Rekat sayma plani (`rekatPlaniOlustur`, Turkce; kendiliginden baslama kapali). */
const REKAT_PLANI = {
    cihaz: 'saat',
    guc: 'orta',
    sor: false,
    pencereler: [],
    v: {
        imsak: { b: [-2, 2] },
        ogle: { b: [-4, 4, -2], c: [-4, 2, -4] },
        ikindi: { b: [-4, 4] },
        aksam: { b: [3, -2] },
        yatsi: { b: [-4, 4, -2, -3] },
    },
    m: {
        baslik: 'Rekât sayma',
        say: 'Rekât say',
        cebe: 'Telefonu cebinize koyup namaza durun',
        bekliyor: 'Namaza durmanız bekleniyor',
        tekbir: 'Namaza durmanız bekleniyor',
        kilitlendi: 'Ekranı kilitlemeyin, cebinizde kendiliğinden kararır. Uygulamadan çıkınca sayma durur',
        camiBekler: 'Namaza durunca rekâtlar sayılır.',
        camiKapat: 'Saymayı kapat',
        camiEksik: '{n} rekât sayıldı, eksik olabilir',
        camiFarz: '{vakit} farzı: {n} rekât',
        camiCuma: 'Cuma: 2 rekât',
        geriAl: 'Geri al',
        sor: 'Eksik ya da fazla sayılmış olabilir. Namazınız tamamsa “Kıldım”a dokunun',
        sorTamam: 'Namazınız bittiyse “Kıldım”a dokunun',
        rekat: '{n}. rekât',
        farz: 'Farz',
        sunnet: 'Sünnet',
        vitir: 'Vitir',
        soru: '{vakit}: {n} rekât',
        durdur: 'Durdur',
        kildim: 'Kıldım',
    },
    vakit: { imsak: 'Sabah', ogle: 'Öğle', ikindi: 'İkindi', aksam: 'Akşam', yatsi: 'Yatsı' },
};

/** Kare hattinin `UyandirmaAktivite`'yi actigi kimlik (scripts/saat-kare-hatti.sh). */
const UYANDIRMA_KARE_KIMLIGI = 'magaza_karesi_uyandirma';

function xmlKacir(metin) {
    return metin
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&apos;');
}

/** `YukDeposu` SharedPreferences dosyasi (`saat_veri.xml`). */
function tercihXml(yuk) {
    return [
        "<?xml version='1.0' encoding='utf-8' standalone='yes' ?>",
        '<map>',
        `    <string name="yuk">${xmlKacir(JSON.stringify(yuk))}</string>`,
        '    <boolean name="guncelleme_gerekli" value="false" />',
        '</map>',
        '',
    ].join('\n');
}

module.exports = { tohumYuku, tercihXml, istanbulGunu, KOORDINAT, UYANDIRMA_KARE_KIMLIGI, REKAT_PLANI };

if (require.main === module) {
    const cikis = process.argv[2];
    if (!cikis) {
        console.error('Kullanim: saat-tohum-yuku.js <cikis-xml>');
        process.exit(1);
    }
    const saat = process.argv.slice(3).find((a) => /^\d\d:\d\d$/.test(a));
    const aksam = process.argv[3] === 'aksam' ? gunVakitleri(istanbulGunu(Date.now())).aksam + 5 * 60_000 : 0;
    // Istanbul yil boyu UTC+3.
    const an = aksam || (saat ? Date.parse(`${istanbulGunu(Date.now())}T${saat}:00+03:00`) : Date.now());
    const yuk = tohumYuku(an, process.argv.includes('--kilindi'));
    fs.writeFileSync(cikis, tercihXml(yuk), 'utf8');
    const [dun, bugun] = yuk.gunler;
    console.log(
        `tohum yuku: ${yuk.gunler.length} gun, dun=${dun.tarih} [${dun.kilinan.join(',')}], ` +
            `bugun=${bugun.tarih} [${bugun.kilinan.join(',')}]`
    );
    if (aksam) console.log(Math.floor(aksam / 1000));
}
