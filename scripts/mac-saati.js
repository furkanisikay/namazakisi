#!/usr/bin/env node
/**
 * Magaza karelerinin ORTAK ANI: telefon, iPad ve saat kareleri televizyonunkiyle
 * (`tv-kare-hatti.sh > IKINDI`) ayni anda durur; yan yana cizilen cihazlar ayni saati ve
 * kalan sureyi gosterir. Mac'in saatini degistirir: yalniz CI'da (gecici makine) calisir.
 *
 * Kullanim: node scripts/mac-saati.js kur [HH:MM[:SS]]  -> stdout: geri almak icin fark (sn)
 *           node scripts/mac-saati.js geri <fark>
 */
const { execFileSync } = require('child_process');

const MAGAZA_GUNU = '2026-12-29';
const MAGAZA_SAATI = '16:12';
/** Sabah alarmi ornegi 06:51 / 07:16 der: Istanbul'da gunesin 07:16'da dogdugu gun. */
const SABAH_GUNU = '2026-10-22';

/** BSD `date -u` bicimi: aaggSSddYYYY.ss */
function macTarihi(ms) {
    const [, y, a, g, sa, dk, sn] = new Date(ms).toISOString().match(/(\d+)-(\d+)-(\d+)T(\d+):(\d+):(\d+)/);
    return `${a}${g}${sa}${dk}${y}.${sn}`;
}

function ayarla(ms) {
    if (process.env.GITHUB_ACTIONS !== 'true' || process.platform !== 'darwin') return false;
    execFileSync('sudo', ['date', '-u', macTarihi(ms)], { stdio: ['ignore', 'ignore', 'inherit'] });
    return true;
}

/** Saati magaza gununun verilen Istanbul saatine alir; gercek saate donmek icin farki (sn) verir. */
function kur(saat = MAGAZA_SAATI) {
    const hedef = Date.parse(`${MAGAZA_GUNU}T${saat.length === 5 ? `${saat}:00` : saat}+03:00`);
    const once = Date.now();
    return ayarla(hedef) ? Math.round((once - hedef) / 1000) : 0;
}

function geriAl(farkSn) {
    if (farkSn) ayarla(Date.now() + farkSn * 1000);
}

module.exports = { kur, geriAl, macTarihi, MAGAZA_GUNU, MAGAZA_SAATI, SABAH_GUNU };

if (require.main === module) {
    const [is, deger] = process.argv.slice(2);
    if (is === 'kur') console.log(kur(deger));
    else if (is === 'geri') geriAl(Number(deger));
    else process.exit(2);
}
