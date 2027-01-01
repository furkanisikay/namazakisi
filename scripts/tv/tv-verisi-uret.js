#!/usr/bin/env node
/**
 * Android TV panosu (issue #286) — TV'nin TEK KAYNAKTAN beslenen verisini üretir.
 *
 *  1. `tv/app/src/main/assets/iller.json`  ← `TURKIYE_ILLERI_OFFLINE`
 *     (src/domain/services/TurkiyeKonumServisi.ts; telefonun manuel konum listesi).
 *  2. `tv/app/src/test/resources/vakit-fiksturu.json` ← telefonun hesap yolu
 *     (`adhan` JS, `CalculationMethod.Turkey()`, madhab VERİLMEZ = Şafiî/asr-ı evvel)
 *     + kerahat sabitleri (`KAZA_SABITLERI.MEKRUH_TOLERANS_DK`, `ISTIVA_TOLERANS_DK`).
 *
 *  3. `tv/app/src/test/resources/vakit-fiksturu-dunya.json` ← Türkiye dışı yöntemler: telefonun
 *     `hesapParametreleriOlustur` çıktısı + TV'ye giden özet (`tvHesapOzeti`). TS kaynağı
 *     `sucrase/register` ile doğrudan okunur (kopya mantık yok).
 *
 *  4. `tv/app/src/main/assets/tv-tablo.json` ← Ramazan aralıkları, bayramın ilk günleri, dinî günler, Türkçe
 *     sûre adları; `tv/app/src/test/resources/tv-ayet-fiksturu.json` ← günün ayeti ve bayram
 *     namazı örnekleri.
 *
 *  5. `tv/app/src/main/assets/ilceler.txt` ← ilçe merkezleri (OSM, ODbL) ve
 *     `tv/app/src/main/assets/ulke-hesap.json` ← ülke → hesap özeti: telefon bağlanmadan seçilen
 *     şehrin vakti telefonun ülke varsayılanıyla çıksın.
 *
 *  6. `tv/app/src/main/assets/tv-okuma.json` ← ezan, teşrik tekbiri, ezberlenen kısa sûreler, namaz
 *     sözleri (Arapça + üç okunuş: Türkçe el yazımı, Latin, Kiril) ve Türkçe bilgi havuzu.
 *
 * İki taraf da kilitli: Kotlin `VakitHesabiTest` fikstürü kendi adhan2 hesabıyla,
 * jest `TvVakitParitesi.test.ts` aynı fikstürü telefonun servisiyle doğrular.
 * Telefon hesabı/kerahat sabiti değişirse bu betiği yeniden koşun:
 *
 *   node scripts/tv/tv-verisi-uret.js
 */
'use strict';

const fs = require('fs');
const path = require('path');
const { Coordinates, CalculationMethod, PrayerTimes } = require('adhan');

const KOK = path.resolve(__dirname, '..', '..');

// Telefonla AYNI sabitler — jest testi KAZA_SABITLERI ile karşılaştırır.
const KERAHAT = { surukDk: 20, istivaDk: 5, gurubDk: 20 };

function illeriOku() {
  const kaynak = fs.readFileSync(
    path.join(KOK, 'src/domain/services/TurkiyeKonumServisi.ts'),
    'utf8',
  );
  const desen =
    /\{\s*id:\s*(\d+),\s*ad:\s*'([^']+)',\s*plakaKodu:\s*'(\d{2})',\s*lat:\s*([\d.]+),\s*lng:\s*([\d.]+)\s*\}/g;
  const iller = [];
  let m;
  while ((m = desen.exec(kaynak)) !== null) {
    iller.push({ plaka: m[3], ad: m[2], lat: Number(m[4]), lng: Number(m[5]) });
  }
  if (iller.length !== 81) {
    throw new Error(`81 il bekleniyordu, ${iller.length} bulundu (desen eskidi mi?)`);
  }
  return iller;
}

/** Telefonun `NamazVaktiHesaplayiciServisi.prayerTimesAl` yolunun birebiri. */
function gunlukVakitler(lat, lng, yil, ay, gun) {
  const pt = new PrayerTimes(
    new Coordinates(lat, lng),
    new Date(yil, ay - 1, gun),
    CalculationMethod.Turkey(),
  );
  return {
    imsak: pt.fajr.getTime(),
    gunes: pt.sunrise.getTime(),
    ogle: pt.dhuhr.getTime(),
    ikindi: pt.asr.getTime(),
    aksam: pt.maghrib.getTime(),
    yatsi: pt.isha.getTime(),
  };
}

const DK = 60_000;

function kerahatPencereleri(v) {
  return [
    { tur: 'suruk', baslangic: v.gunes, bitis: v.gunes + KERAHAT.surukDk * DK },
    { tur: 'istiva', baslangic: v.ogle - KERAHAT.istivaDk * DK, bitis: v.ogle },
    { tur: 'gurub', baslangic: v.aksam - KERAHAT.gurubDk * DK, bitis: v.aksam },
  ];
}

function main() {
  const iller = illeriOku();
  const assetYolu = path.join(KOK, 'tv/app/src/main/assets/iller.json');
  fs.writeFileSync(assetYolu, JSON.stringify(iller, null, 1) + '\n');

  // Batı/doğu/kuzey/güney uçları + mevsim dönümleri + artık gün.
  const plakalar = ['34', '06', '65', '22', '30', '57', '07', '25'];
  const tarihler = ['2026-03-20', '2026-06-21', '2026-10-13', '2026-12-21', '2028-02-29'];
  const ornekler = [];
  for (const plaka of plakalar) {
    const il = iller.find((i) => i.plaka === plaka);
    for (const tarih of tarihler) {
      const [yil, ay, gun] = tarih.split('-').map(Number);
      const vakitler = gunlukVakitler(il.lat, il.lng, yil, ay, gun);
      ornekler.push({
        plaka,
        il: il.ad,
        lat: il.lat,
        lng: il.lng,
        tarih,
        vakitler,
        kerahat: kerahatPencereleri(vakitler),
      });
    }
  }
  const fikstur = {
    aciklama:
      'Telefonun adhan JS hesabi (CalculationMethod.Turkey, madhab verilmez). Uretici: scripts/tv/tv-verisi-uret.js',
    kerahat: KERAHAT,
    ornekler,
  };
  const fiksturYolu = path.join(KOK, 'tv/app/src/test/resources/vakit-fiksturu.json');
  fs.writeFileSync(fiksturYolu, JSON.stringify(fikstur, null, 1) + '\n');
  console.log(`iller: ${iller.length}, ornek: ${ornekler.length}`);
  dunyaFiksturu();
  tabloVeAyet();
  fs.writeFileSync(path.join(KOK, 'tv/app/src/main/assets/ilceler.txt'), ilceMetni());
  fs.writeFileSync(path.join(KOK, 'tv/app/src/main/assets/ulke-hesap.json'), JSON.stringify(ulkeHesaplari()) + '\n');
  fs.writeFileSync(path.join(KOK, 'tv/app/src/main/assets/tv-okuma.json'), JSON.stringify(okumalar(), null, 1) + '\n');
}

const EZAN = [
  ['اَللَّهُ أَكْبَرُ، اَللَّهُ أَكْبَرُ', 'Allâhü ekber, Allâhü ekber'],
  ['أَشْهَدُ أَنْ لَا إِلٰهَ إِلَّا اللَّهُ', 'Eşhedü en lâ ilâhe illallâh'],
  ['أَشْهَدُ أَنَّ مُحَمَّدًا رَسُولُ اللَّهِ', 'Eşhedü enne Muhammeden Resûlullâh'],
  ['حَيَّ عَلَى الصَّلَاةِ', 'Hayye ale’s-salâh'],
  ['حَيَّ عَلَى الْفَلَاحِ', 'Hayye ale’l-felâh'],
  ['اَلصَّلَاةُ خَيْرٌ مِنَ النَّوْمِ', 'es-Salâtü hayrun mine’n-nevm'],
  ['لَا إِلٰهَ إِلَّا اللَّهُ', 'Lâ ilâhe illallâh'],
];
/** Buhârî, Ezân 8. */
const EZAN_DUASI = [
  'اَللَّهُمَّ رَبَّ هٰذِهِ الدَّعْوَةِ التَّامَّةِ وَالصَّلَاةِ الْقَائِمَةِ آتِ مُحَمَّدًا الْوَسِيلَةَ وَالْفَضِيلَةَ وَابْعَثْهُ مَقَامًا مَحْمُودًا الَّذِي وَعَدْتَهُ',
  'Allâhümme Rabbe hâzihi’d-da‘veti’t-tâmme, ve’s-salâti’l-kâimeh, âti Muhammedeni’l-vesîlete ve’l-fazîleh, veb‘ashü makâmen Mahmûdeni’llezî va‘adteh',
];
/** Ailece ezberlenen sûreler: Fâtiha ve en kısalar. */
const EZBER = ['fatiha', 'kevser', 'kafirun', 'ihlas', 'felak', 'nas'];

/** Her metin [Arapça, Türkçe okunuş, Latin okunuş, Kiril okunuş]. */
function okumalar() {
  require('sucrase/register/ts');
  const { OKUMALAR, OKUMA_ADLARI, SURE_NO } = require('../../src/core/rehber/okumalar.ts');
  const { okunusLatin, okunusKiril } = require('../../src/core/rehber/okunus.ts');
  const { SOZLER } = require('../../src/core/icerik/gununBilgisi.ts');
  const { BILGI_HAVUZU } = require('../../src/core/data/bilgiHavuzu.ts');
  const pencere = {};
  require('vm').runInNewContext(fs.readFileSync(path.join(KOK, 'assets/rehber/ayetler.bin'), 'utf8'), { window: pencere });
  const ayetler = JSON.parse(require('zlib').gunzipSync(Buffer.from(pencere.V3B.ayetler, 'base64'))).ar;
  // Virgülde durulur: okunuş iki parçayı birbirine bağlamasın ("ekberullâhu" olmasın).
  const durakli = (ar, okunus) => ar.split('، ').map(okunus).join(', ');
  const satir = (ar, tr) => [ar, tr, durakli(ar, okunusLatin), durakli(ar, okunusKiril)];
  const birlesik = (satirlar) => satir(satirlar.map((x) => x.ar).join(' '), satirlar.map((x) => x.tr).join(' '));
  return {
    ezan: EZAN.map(([ar, tr]) => satir(ar, tr)),
    ezanDuasi: satir(...EZAN_DUASI),
    tesrik: OKUMALAR.tesrik.map((x) => satir(x.ar, x.tr)),
    sureler: EZBER.map((id) => ({
      no: SURE_NO[id],
      ad: satir(OKUMA_ADLARI[id][1], OKUMA_ADLARI[id][0]),
      ayetler: OKUMALAR[id].map((x) => satir(ayetler[x.ayet], x.tr)),
    })),
    sozler: SOZLER.map(([anahtar, satirlar]) => [anahtar, ...birlesik(satirlar)]),
    bilgiler: BILGI_HAVUZU.map((k) => [k.soru, k.cevap, k.kunye ?? 'TDV İslâm Ansiklopedisi']),
  };
}

/** Satır: plaka, ilçe, enlem, boylam. İl merkezinin kendisi (`Merkez` ya da ille aynı ad) yazılmaz. */
function ilceMetni() {
  require('sucrase/register/ts');
  const { ILCE_MERKEZLERI } = require('../../src/core/konum/ilceMerkezleriVerisi.ts');
  return illeriOku()
    .flatMap((il) =>
      ILCE_MERKEZLERI[String(Number(il.plaka))]
        .filter(([, ad]) => ad !== 'Merkez' && ad !== il.ad)
        .map(([, ad, lat, lng]) => `${il.plaka}\t${ad}\t${lat}\t${lng}\n`),
    )
    .join('');
}

/** `ulkeler[kod]` = [özet sırası, yüksek enlemdeki özet sırası]; -1 = Diyanet (TV'nin Türkiye yolu). */
function ulkeHesaplari() {
  require('sucrase/register/ts');
  const { tvHesapOzeti } = require('../../src/core/vakit/tvHesapOzeti.ts');
  const { UMMUL_KURA_RAMAZAN, YUKSEK_ENLEM_ESIGI } = require('../../src/core/vakit/hesapProfilleri.ts');
  const { ulkeVarsayilani, ULKE_ALTERNATIFLERI } = require('../../src/core/vakit/ulkeProfilleri.ts');
  const ozetler = [];
  const sira = (ayar, enlem) => {
    const ozet = tvHesapOzeti(ayar, enlem, new Date(2026, 0, 1));
    if (!ozet) return -1;
    if (ozet.rmz) ozet.rmz = UMMUL_KURA_RAMAZAN.map(([b, s]) => ({ b, s, dk: ozet.rmz.dk }));
    const metin = JSON.stringify(ozet);
    if (!ozetler.includes(metin)) ozetler.push(metin);
    return ozetler.indexOf(metin);
  };
  const ikisi = (ayar) => [sira(ayar, 0), sira(ayar, YUKSEK_ENLEM_ESIGI + 1)];
  const kodlar = new Set(
    fs.readFileSync(path.join(KOK, 'assets/konum/dunya.bin'), 'utf8').split('\n')
      .filter((s) => s && !s.startsWith('#')).map((s) => s.split('\t')[4]),
  );
  const ulkeler = {};
  for (const kod of [...kodlar].filter((k) => /^[A-Z]{2}$/.test(k)).sort()) {
    const { profil, ikindi } = ulkeVarsayilani(kod);
    ulkeler[kod] = ikisi(ikindi ? { profil, ikindi } : { profil });
  }
  const esit = {};
  for (const [kod, profil] of Object.entries(ULKE_ALTERNATIFLERI)) esit[kod] = ikisi({ profil });
  return { esik: YUKSEK_ENLEM_ESIGI, ulkeler, esit, ozetler: ozetler.map((o) => JSON.parse(o)) };
}

function tabloVeAyet() {
  require('sucrase/register/ts');
  const { OZEL_GUNLER, RAMAZAN_ARALIKLARI } = require('../../src/core/samimiyet/ozelGunler.ts');
  const { bayramNamaziGunuMu, bayramNamaziSaati } = require('../../src/core/ozelGun/bayramNamazi.ts');
  const { SURE_ADLARI_TR } = require('../../src/core/data/sureAdlari.ts');
  const { gununAyetiKaydi, ayetMealiOku } = require('../../src/core/icerik/gununAyeti.ts');
  const bayramlar = OZEL_GUNLER.map((g) => g.tarih).filter(bayramNamaziGunuMu);
  const tablo = { ramazanlar: RAMAZAN_ARALIKLARI.map((r) => [r.baslangic, r.bitis]), bayramlar, gunler: Object.fromEntries(OZEL_GUNLER.map((g) => [g.tarih, g.tur])), sureler: SURE_ADLARI_TR };
  fs.writeFileSync(path.join(KOK, 'tv/app/src/main/assets/tv-tablo.json'), JSON.stringify(tablo, null, 1) + '\n');

  const ayetler = [];
  for (const gun of ['2026-12-29', '2027-03-09', '2028-02-29']) {
    for (const dil of ['tr', 'en', 'ar', 'ff', 'nqo']) {
      const k = gununAyetiKaydi(gun, dil);
      ayetler.push({ gun, dil, ref: k.ref, meal: ayetMealiOku(k, dil) });
    }
  }
  const iller = illeriOku().filter((i) => ['34', '65', '22', '57', '31'].includes(i.plaka));
  const bayram = bayramlar.flatMap((gun) =>
    iller.map((il) => ({ gun, lat: il.lat, lng: il.lng, ms: bayramNamaziSaati(il, gun).getTime() })),
  );
  fs.writeFileSync(path.join(KOK, 'tv/app/src/test/resources/tv-ayet-fiksturu.json'), JSON.stringify({ ayetler, bayram }, null, 1) + '\n');
  console.log(`bayram: ${bayramlar.join(', ')}, ayet ornegi: ${ayetler.length}`);
}

/** Türkiye dışı yöntemler: her profil kendi bölgesinde + elle düzeltme/açı + yüksek enlem + Ramazan. */
const DUNYA_ORNEKLERI = [
  { ad: 'Kuala Lumpur', lat: 3.139, lng: 101.687, ayar: { profil: 'jakim' } },
  { ad: 'Jakarta', lat: -6.2, lng: 106.817, ayar: { profil: 'kemenag' } },
  { ad: 'Singapur', lat: 1.29, lng: 103.85, ayar: { profil: 'muis' } },
  { ad: 'Mekke', lat: 21.389, lng: 39.858, ayar: { profil: 'ummulKura' } },
  { ad: 'Kahire', lat: 30.044, lng: 31.236, ayar: { profil: 'misir' } },
  { ad: 'Lahor', lat: 31.558, lng: 74.351, ayar: { profil: 'karachi' } },
  { ad: 'Londra', lat: 51.507, lng: -0.128, ayar: { profil: 'moonsighting' } },
  { ad: 'Oslo', lat: 59.913, lng: 10.752, ayar: { profil: 'mwl' } },
  { ad: 'New York', lat: 40.713, lng: -74.006, ayar: { profil: 'isna' } },
  { ad: 'Toronto', lat: 43.651, lng: -79.383, ayar: { profil: 'kanada' } },
  { ad: 'Dubai', lat: 25.276, lng: 55.296, ayar: { profil: 'dubai' } },
  { ad: 'Doha', lat: 25.286, lng: 51.533, ayar: { profil: 'katar' } },
  { ad: 'Amman', lat: 31.954, lng: 35.911, ayar: { profil: 'urdun' } },
  { ad: 'Saraybosna', lat: 43.856, lng: 18.413, ayar: { profil: 'bosna' } },
  { ad: 'Kazablanka', lat: 33.573, lng: -7.59, ayar: { profil: 'fas' } },
  { ad: 'Tahran', lat: 35.689, lng: 51.389, ayar: { profil: 'tahran' } },
  { ad: 'Necef', lat: 32.0, lng: 44.336, ayar: { profil: 'caferi' } },
  { ad: 'Taşkent', lat: 41.311, lng: 69.24, ayar: { profil: 'mwl', ikindi: 'sani' } },
  { ad: 'Berlin', lat: 52.52, lng: 13.405, ayar: { profil: 'mwl', ofsetler: { imsak: -3, aksam: 2, yatsi: 5 }, aci: { fecr: 15, yatsi: 15 } } },
  { ad: 'İstanbul', lat: 41.008, lng: 28.978, ayar: { profil: 'diyanet', ofsetler: { ogle: 1, ikindi: -2 } } },
];
// Ramazan (Ümmü'l-Kurâ 2026: 18 Şubat–19 Mart), yaz ve kış dönümü.
const DUNYA_TARIHLERI = ['2026-03-01', '2026-06-21', '2026-12-21'];

function dunyaFiksturu() {
  require('sucrase/register/ts');
  const { Coordinates, PrayerTimes } = require('adhan');
  const { hesapParametreleriOlustur } = require('../../src/core/vakit/hesapProfilleri.ts');
  const { tvHesapOzeti } = require('../../src/core/vakit/tvHesapOzeti.ts');
  const ornekler = [];
  for (const o of DUNYA_ORNEKLERI) {
    for (const tarih of DUNYA_TARIHLERI) {
      const [yil, ay, gun] = tarih.split('-').map(Number);
      const gunTarihi = new Date(yil, ay - 1, gun);
      const hesap = tvHesapOzeti(o.ayar, o.lat, gunTarihi);
      if (!hesap) throw new Error(`${o.ad}: özet bekleniyordu`);
      const pt = new PrayerTimes(
        new Coordinates(o.lat, o.lng),
        gunTarihi,
        hesapParametreleriOlustur(o.ayar, { tarih: gunTarihi, enlem: o.lat }),
      );
      ornekler.push({
        ad: o.ad,
        lat: o.lat,
        lng: o.lng,
        tarih,
        ayar: o.ayar,
        hesap,
        vakitler: {
          imsak: pt.fajr.getTime(),
          gunes: pt.sunrise.getTime(),
          ogle: pt.dhuhr.getTime(),
          ikindi: pt.asr.getTime(),
          aksam: pt.maghrib.getTime(),
          yatsi: pt.isha.getTime(),
        },
      });
    }
  }
  const fikstur = {
    aciklama:
      'Telefonun Turkiye disi hesap yolu (hesapParametreleriOlustur) + TV ozeti (tvHesapOzeti). Uretici: scripts/tv/tv-verisi-uret.js',
    ornekler,
  };
  const yol = path.join(KOK, 'tv/app/src/test/resources/vakit-fiksturu-dunya.json');
  fs.writeFileSync(yol, JSON.stringify(fikstur, null, 1) + '\n');
  console.log(`dunya ornek: ${ornekler.length}`);
}

if (require.main === module) main();

module.exports = { ilceMetni, ulkeHesaplari, okumalar };
