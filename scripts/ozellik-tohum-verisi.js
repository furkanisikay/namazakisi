/**
 * "Ozellik turu" ekran goruntuleri icin tohum verisi.
 *
 * Magaza tohumunun (`magaza-tohum-verisi.js`) USTUNE kurulur ve onu DEGISTIRMEZ:
 * magaza kareleri birebir ayni kalmali. Ozellik turu yeni ekranlarin DOLU
 * gorunmesi icin ek anahtarlar yazar (nafile acik, yatis acik, camiye git acik,
 * cuma acik, kaza onerisi acik...). Now Bar bilincli olarak YAZILMAZ: ekran
 * varsayilan secimi gostersin.
 *
 * Varyantlar (her akis kendi varyantini dosyasinin basindaki `# tohum:` satiriyla
 * secer; hat her akistan ONCE yeniden tohumlar):
 *   - `ozellik`: varsayilan zengin tohum.
 *   - `sade`   : ozellik + sade gorunum ACIK (ana ekran yerine tek ekran).
 *   - `kildim` : ozellik + o anki vakit KILINMAMIS (samimiyet karesi: Kıldım → dua).
 *   - `duneksik`: ozellik + DUNUN yatsisi isaretsiz (sabah sorusu); bugun yalniz sabah kilinmis.
 *   - `yatsieksik`: ozellik + BUGUNUN yalniz yatsisi isaretsiz (gece sorusu ve gun sonu bildirimi).
 *   - `sahur`  : her gun oruc, imsaktan 60 dk once kaldirir; muhafiz kapali (panelde yalniz sahur).
 *   - `sehir`  : ev Istanbul, otomatik konum takibi acik.
 *   - `guncelleme`: ozellik + onbellekte bekleyen yeni surum (guncelleme penceresi).
 *   - `cami`   : ozellik + iPhone cami bildirimi acik, bir yer "Cami degil" isaretli.
 *   - `bildirim`: kildim + vakit girdikten 5 dk sonra HER DAKIKA hatirlatma (gunun her saatinde
 *                gercek bildirim gelsin).
 *   - `rekat`  : bugun aksam kilinmamis, son 14 gunun izi aksami girisinden 45 dk sonra kilmis gosterir;
 *                kendiliginden sayma ACIK (`# hazirlik: rekat-ani` saati aksama alir).
 *   - `koc*`   : son 30 gunun kaydi ve izleri bir onerinin sebebini tasir; cihaz saati onumuzdeki
 *                pazar 08.30'a alinir (`# hazirlik: koc-ani`), `boylam` verilirse bugundur.
 *   - `butce`  : ozellik + YOGUN hatirlatmalar — bildirim siniri kartinin
 *                gorunmesi icin. Android'de kart yalniz 400+ bekleyen bildirimde
 *                cikar (iOS'ta daima). Sayi gunun saatine baglidir: muhafiz
 *                yalniz bugunu kurar ve gecen vakitler sayilmaz. Cuma (4 hafta,
 *                periyodik), nafile (3 gun, Android payi 60) ve camiye gitme
 *                (7 gun) gunun saatinden bagimsiz bir taban saglar; yatsinin son
 *                saati imsaga kadar bekledigi icin muhafiz da hep ~120 ekler.
 *
 * Tema: `acik` | `koyu` — `tema_tercihleri` (TemaContext) ACIKCA yazilir; sistem
 * temasina birakilmaz, yoksa emulator/simulatorun gorunumu kareyi belirler.
 *
 * Anahtar adlari ve sekiller `src/core/constants/UygulamaSabitleri.ts` +
 * ilgili normalize fonksiyonlarina baglidir; nobetci test
 * (`src/core/types/__tests__/ozellikTohumu.test.ts`) her degerin uygulamanin
 * kendi normalizasyonundan DEGISMEDEN gectigini dogrular — betik TS'yi
 * yukleyemedigi icin ayrisma ancak orada yakalanir.
 */
const { CalculationMethod, Coordinates, PrayerTimes } = require('adhan');
const { tohumVerisi, gun, GECMIS_GUN } = require('./magaza-tohum-verisi');

/** Rozetlerin hepsi (`ROZET_TANIMLARI`) kazanilmis: kutlama penceresi kareyi ortmesin. */
const BUTUN_ROZETLER = JSON.stringify(
    ['ilk_adim', 'aliskanlik_ustasi', 'kararlilik', 'efsane', 'toparlanma_ustasi', 'mukemmeliyetci', 'yuz_namaz', 'bin_namaz'].map(
        (rozetId) => ({ rozetId, kazanildiMi: true, kazanilmaTarihi: new Date().toISOString() })
    )
);

/** Kocun onerileri (`koc<oneri>`): her biri kendi sebebinin gecmisini tasir. */
const KOC_VARYANTLARI = ['kocsabah', 'kocsesli', 'kocerken', 'kockildim', 'kockusluk', 'kockutu', 'kocgun', 'kocyatsi', 'kocbayram', 'kocyoklama'];

const VARYANTLAR = [...KOC_VARYANTLARI, 'ozellik', 'sade', 'butce', 'ses', 'esitleme', 'kildim', 'dunya', 'jakim', 'baku', 'gecmis', 'duneksik', 'yatsieksik', 'sahur', 'sehir', 'guncelleme', 'bildirim', 'ikindi', 'cami', 'rekat'];

/**
 * `ses` varyantinda sabaha secilmis sesin adi. Bu UYGULAMA METNI DEGIL: kullanicinin sectigi
 * dosyanin/sesin adidir (uygulama `sesAdi`'ni oldugu gibi gosterir). Kare turu Turkce disi dilde
 * de inandirici olsun diye kare dili (`TOHUM_DIL`) adina gore secilir; adlar her dilin sozlugundeki
 * sabah vakti adi (`vakit.adlar.imsak`) ve ezan sozcugunden (`hatirlatma.sesSecim.dosyaIpucu`) turetildi.
 */
const SABAH_SESI_ADLARI = {
    tr: 'Sabah ezanı',
    en: 'Fajr adhan',
    id: 'Azan Subuh',
    de: 'Fajr-Adhan',
    fr: 'Adhan du Fajr',
    bs: 'Sabahski ezan',
    ru: 'Азан Фаджр',
    ms: 'Azan Subuh',
    ar: 'أذان الفجر',
    ur: 'فجر کی اذان',
    es: 'Adhan del Fajr',
    nl: 'Fajr-adhan',
    sq: 'Ezani i sabahut',
    hi: 'फ़ज्र की अज़ान',
    bn: 'ফজরের আযান',
    fa: 'اذان صبح',
    ps: 'د سهار اذان',
    ckb: 'بانگی بەیانی',
    ug: 'بامدات ئەزانى',
    az: 'Sübh azanı',
    uz: 'Бомдод азони',
    kk: 'Таң азаны',
    ky: 'Багымдат азаны',
    tg: 'Азони бомдод',
    sw: 'Adhana ya Alfajiri',
    ha: 'Kiran sallar Asuba',
    am: 'የፈጅር አዛን',
    om: 'Azaana Subhii',
    so: 'Aadaanka Subax',
    ff: 'Ewnaango Subaka',
    yo: 'Ìpè ìrun Subh',
    zh: '晨礼宣礼',
    ta: 'ஃபஜ்ர் பாங்கு',
    ml: 'സുബ്‌ഹ് ബാങ്ക്',
    th: 'อะซานซุบฮ์',
    ko: '새벽 아잔',
    vi: 'Azan Fajr',
    // Avrupa (dalga 10): sözlük henüz İngilizce iskelet; adlar o dilin yerleşik yazımıyla (yerli okuyucuyla DOĞRULANMADI).
    pt: 'Adhan do Fajr',
    it: 'Adhan del Fajr',
    sv: 'Fajr-adhan',
    uk: 'Азан Фаджр',
    ro: 'Ezanul de Fajr',
    hr: 'Sabahski ezan',
    sr: 'Сабахски езан',
    el: 'Αζάν Φατζρ',
    // Dalga 11: sözlük henüz İngilizce iskelet; adlar o dilin yerleşik yazımıyla (yerli okuyucuyla DOĞRULANMADI).
    ku: 'Banga sibê',
    tk: 'Ertir azany',
    tt: 'Иртәнге азан',
    sd: 'فجر جي اذان',
    pl: 'Adhan Fadżr',
    ja: 'ファジュルのアザーン',
    gu: 'ફજરની અઝાન',
    bg: 'Сутрешен езан',
    mk: 'Сабахски езан',
    // Dalga 12: sözlük henüz İngilizce iskelet; adlar o dilin yerleşik yazımıyla (yerli okuyucuyla DOĞRULANMADI).
    fil: 'Adhan ng Fajr',
    te: 'ఫజ్ర్ అజాన్',
    kn: 'ಫಜ್ರ್ ಅಜಾನ್',
    mr: 'फजरची अजान',
    pa: 'فجر دی اذان',
    as: 'ফজৰৰ আজান',
    ne: 'फज्रको अजान',
    si: 'ෆජ්ර් අදාන්',
    km: 'អាហ្សានហ្វាជរ៍',
    // Dalga 13: sözlük İngilizce iskelet; adlar o dilin yerleşik yazımıyla (yerli okuyucuyla DOĞRULANMADI). Yazımı
    // kaynakla doğrulanamayan Dagbani, Mooré, Afar ve N'Ko İngilizce kalır (kare dili Türkçeye düşmesin).
    he: 'אזאן הפג׳ר',
    ka: 'ფაჯრის აზანი',
    lt: 'Fadžro azanas',
    mg: 'Adhan Fajr',
    lg: 'Adhana ya Fajr',
    rw: 'Adhana ya Fajr',
    rn: 'Adhana ya Fajr',
    ln: 'Adhan ya Fajr',
    dag: 'Fajr adhan',
    mos: 'Fajr adhan',
    aa: 'Fajr adhan',
    mdh: 'Adhan sa Fajr',
    ak: 'Fajr Adhan',
    ceb: 'Adhan sa Fajr',
    nqo: 'Fajr adhan',
};

/** Kare dilindeki sabah sesi adi (bilinmeyen dil → Turkce). */
function sabahSesiAdi(dil = process.env.TOHUM_DIL || 'tr') {
    return SABAH_SESI_ADLARI[dil] || SABAH_SESI_ADLARI.tr;
}

/** `dunya*` varyantlarinin konumu: Kuala Lumpur, elle secilmis dunya sehri. */
const DUNYA_KONUMU = {
    konumModu: 'manuel',
    seciliSehirId: '',
    seciliIlId: null,
    seciliIlceId: null,
    seciliIlAdi: 'Kuala Lumpur',
    seciliIlceAdi: '',
    gpsAdres: null,
    koordinatlar: { lat: 3.1412, lng: 101.6865 },
    sonGpsGuncellemesi: null,
    akilliTakipAktif: false,
    takipHassasiyeti: 'dengeli',
    ulkeKodu: 'MY',
    dunyaSehri: { ad: 'Kuala Lumpur', ulke: 'MY', bolge: 'Kuala Lumpur', saatDilimi: 'Asia/Kuala_Lumpur' },
};

/** `baku` varyantinin konumu: Baki (Azerbaycan; iki takvim esit secenek, varsayilan yok). */
const BAKU_KONUMU = {
    ...DUNYA_KONUMU,
    seciliIlAdi: 'Bakı',
    koordinatlar: { lat: 40.4093, lng: 49.8671 },
    ulkeKodu: 'AZ',
    dunyaSehri: { ad: 'Bakı', ulke: 'AZ', bolge: 'Bakı', saatDilimi: 'Asia/Baku' },
};

/** `ses` varyantindaki OLU URI: "kendi dosyamiz" olarak kayitli ama MediaStore satiri yok. */
const OLU_SES_URI = 'content://media/external_primary/audio/media/999999';
const TEMALAR = ['acik', 'koyu'];

/** Nafile adimi — `nafileAdimlari.nafileAdimi` ile AYNI sekil (normalize degistirmesin). */
const nafileAdimi = (esikDk, siklik = 'birkez') => ({
    kademe: 'nazik',
    kanallar: { bildirim: true },
    esikDk,
    siklik,
    bildirimSesi: 'varsayilan',
    acilKanal: false,
    anonsMetni: '',
});

function nafileAyarlari(yogun) {
    const tekrar = yogun ? { herDk: 10 } : 'birkez';
    return {
        // Ana ekranda zincir satirlari (kusluk/evvabin/teheccud) gorunsun.
        // Gosterge nafile BASINADIR; `gostergeAktif` "en az biri" turevidir.
        gostergeAktif: true,
        gosterge: { kusluk: true, evvabin: true, teheccud: true },
        hatirlatmalar: {
            kusluk: {
                aktif: true,
                yon: 'girisindenItibaren',
                adimlar: yogun
                    ? [nafileAdimi(5, tekrar), nafileAdimi(60, tekrar), nafileAdimi(120, tekrar)]
                    : [nafileAdimi(5), nafileAdimi(60)],
            },
            evvabin: {
                aktif: true,
                yon: 'girisindenItibaren',
                adimlar: yogun ? [nafileAdimi(15, tekrar), nafileAdimi(30, tekrar)] : [nafileAdimi(15)],
            },
        },
        teheccud: {
            aktif: true,
            yon: 'girisindenItibaren',
            adimlar: yogun ? [nafileAdimi(5, tekrar), nafileAdimi(30, tekrar)] : [nafileAdimi(5), nafileAdimi(30)],
            pencere: 'sonUcteBir',
            uyandirma: false,
        },
    };
}

/** Yogun muhafiz: vakit basina 6 adim, her dakika, bildirim + sesli anons. */
function yogunMuhafizMatrisi() {
    // Segmentler 10'ar dk: seviye basi butce (min(15, 60/6) = 10) hic seyreltmez,
    // yani her adim her dakika konusur (vakit basina ~59 bildirim + ~59 anons).
    // En buyuk esik 60: Istanbul'da en kisa pencere (aksam ~87 dk) icine sigar.
    const esikler = [60, 50, 40, 30, 20, 10];
    const tonlar = ['nazik', 'nazik', 'uyari', 'uyari', 'sert', 'acil'];
    const vakit = () => ({
        yon: 'cikisaDogru',
        seviyeler: esikler.map((esikDk, i) => ({
            kademe: tonlar[i],
            kanallar: { bildirim: true, sesli: true },
            esikDk,
            siklik: { herDk: 1 },
            bildirimSesi: 'varsayilan',
            acilKanal: false,
            anonsMetni: '{vakit} vakti çıkıyor, son {süre} dakika.',
        })),
    });
    return { imsak: vakit(), ogle: vakit(), ikindi: vakit(), aksam: vakit(), yatsi: vakit() };
}

/**
 * AsyncStorage anahtar -> ham string deger.
 * @param {{ varyant?: string, tema?: string, boylam?: number, kendiYer?: string }} [secenek]
 */
/** Istanbul tohumunda su anki farz vaktinin kayit adi ('Sabah'…'Yatsı'); gunes vaktinde null. */
function suankiVakitAdi(simdi = new Date()) {
    const { Coordinates, CalculationMethod, PrayerTimes } = require('adhan');
    const v = new PrayerTimes(new Coordinates(41.0082, 28.9784), simdi, CalculationMethod.Turkey());
    const sira = [
        ['Yatsı', v.isha],
        ['Akşam', v.maghrib],
        ['İkindi', v.asr],
        ['Öğle', v.dhuhr],
        ['Güneş', v.sunrise],
        ['Sabah', v.fajr],
    ];
    const bulunan = sira.find(([, t]) => t.getTime() <= simdi.getTime());
    if (!bulunan) return 'Yatsı'; // gece yarisindan sonra: dunun yatsisi (kayit dune ait)
    return bulunan[0] === 'Güneş' ? null : bulunan[0];
}

/**
 * Imsagi (ya da `vakit`: adhan alan adi) simdiden `dk` dakika sonra giren yer (iOS simulatorunde saat ileri alinamaz, yer kaydirilir).
 * Doner: boylam + o yerin saatini Istanbul gibi gosteren saat dilimi.
 */
function imsagaKalanYer(dk, vakit = 'fajr') {
    const hedef = Date.now() + dk * 6e4;
    let en = null;
    for (let lng = -180; lng < 180; lng += 0.1) {
        for (const g of [-1, 0, 1]) {
            const imsak = new PrayerTimes(new Coordinates(41.0082, lng), new Date(Date.now() + g * 864e5), CalculationMethod.Turkey())[vakit].getTime();
            const fark = Math.abs(imsak - hedef);
            if (!en || fark < en.fark) en = { fark, lng, imsak };
        }
    }
    // Sarmalanmaz (-11..+13): gun degisirse uygulama yanlis gunun imsagini hesaplar.
    const saat = 3 + Math.round((en.lng - 28.9784) / 15);
    return { lng: en.lng, imsak: en.imsak, dilim: `Etc/GMT${saat > 0 ? '-' : '+'}${Math.abs(saat)}` };
}

/** Tohumun oneri gunu: onumuzdeki pazar (bugunse bugun); ikisinin mevsimi bellidir. */
function kocGunu(varyant) {
    const g = new Date();
    if (varyant === 'kocbayram') return new Date(2027, 2, 11, 12); // Ramazan Bayrami'nin son gunu (`ozelGunler.ts`)
    if (varyant === 'kocgun') g.setFullYear(g.getFullYear() + (g.getMonth() >= 9 ? 1 : 0), 9, 20);
    g.setDate(g.getDate() + ((7 - g.getDay()) % 7));
    return g;
}
const gunFarki = (a, b) => Math.round((new Date(a).setHours(12, 0, 0, 0) - new Date(b).setHours(12, 0, 0, 0)) / 864e5);

const vakitleri = (g, boylam = 28.9784) => new PrayerTimes(new Coordinates(41.0082, boylam), g, CalculationMethod.Turkey());
/** `kocyoklama`: hep ogle girisinden 20 dk sonra basilir (namaz 10 dk once) → soru 42. dakikada. */
const kocYoklamaAni = () => vakitleri(kocGunu('kocyoklama')).dhuhr.getTime() + 42 * 6e4;

/** `kocgun`: vaktin ciktigi saat her gun one gelir; alisilan saat persembenin cikisindan hemen sonradir. */
function kocCikisi() {
    const persembe = kocGunu('kocgun');
    persembe.setDate(persembe.getDate() + 4);
    return vakitleri(persembe).maghrib;
}

function kocTohumu(depo, varyant, boylam) {
    const bugundeMi = boylam !== undefined;
    const kayma = bugundeMi ? 0 : gunFarki(kocGunu(varyant), new Date());
    const tarih = (i) => gun(i - kayma);
    const EKSIK = {
        kocsabah: ['Sabah', [1, 3, 4, 6, 8, 11, 13]],
        kocsesli: ['İkindi', [1, 3, 5, 8, 10]],
        kocerken: ['Öğle', [2, 3, 5, 9, 10, 12]],
        // Uc hafta tam olmasin, yoksa kusluk onerilir.
        kockutu: ['Yatsı', [6]],
    }[varyant] ?? [null, []];
    const izler = {};
    const hatirlatmalar = {};
    const aksamDk = (t) => t.getUTCHours() * 60 + t.getUTCMinutes();
    // Yatsi bes gecenin ucunde 23.00'te, ikisinde gece yarisini gecince isaretlenir.
    const gecMi = (i) => i % 5 > 2;
    const alisilanDk = aksamDk(kocCikisi()) + 1;
    for (let i = 1; i <= (varyant === 'kocbayram' ? 55 : 34); i++) {
        const kayit = { Sabah: true, 'Öğle': true, 'İkindi': true, 'Akşam': true, 'Yatsı': true };
        if (EKSIK[1].includes(i)) delete kayit[EKSIK[0]];
        // Ramazan oncesi sabahlar bos; gec yatilan gecelerin sabahi bos.
        if (varyant === 'kocbayram' && tarih(i) < '2027-02-08') delete kayit.Sabah;
        if (varyant === 'kocyatsi' && (gecMi(i + 1) || i === 10)) delete kayit.Sabah;
        depo[`namaz_gun_${tarih(i)}`] = JSON.stringify(kayit);
        const g = new Date();
        g.setDate(g.getDate() - i + kayma);
        const v = vakitleri(g, boylam);
        const topluMu = varyant === 'kockildim' || varyant === 'kockutu';
        const anlar = topluMu ? Array(5).fill(v.isha.getTime() + 90 * 6e4) : [v.fajr, v.dhuhr, v.asr, v.maghrib, v.isha].map((t) => t.getTime() + 20 * 6e4);
        if (varyant === 'kocgun') anlar[2] += (alisilanDk - aksamDk(new Date(anlar[2])) + 10) * 6e4;
        if (varyant === 'kocyatsi') anlar[4] = Date.UTC(g.getFullYear(), g.getMonth(), g.getDate(), 20, gecMi(i) ? 80 : 0);
        izler[tarih(i)] = Object.fromEntries(
            ['Sabah', 'Öğle', 'İkindi', 'Akşam', 'Yatsı'].map((ad, n) => [ad, { an: anlar[n] + n * 2000, kaynak: 'uygulama' }]).filter(([ad]) => kayit[ad])
        );
        if (varyant === 'kocsesli' && EKSIK[1].includes(i)) hatirlatmalar[tarih(i)] = { ikindi: { ilk: v.maghrib.getTime() - 60 * 6e4, son: v.maghrib.getTime() - 5 * 6e4 } };
    }
    depo[`namaz_gun_${tarih(0)}`] = JSON.stringify({ Sabah: true });
    depo['@namaz_akisi/kildim_izi'] = JSON.stringify(izler);
    depo['@namaz_akisi/hatirlatma_izi'] = JSON.stringify(hatirlatmalar);
    // Alarm iki kez istenmemis: sirasi yatsi hatirlatmasinindir.
    if (varyant === 'kocyatsi') depo['@namaz_akisi/koc_onerileri'] = JSON.stringify({ gosterimler: { sabahAlarmi: [tarih(50), tarih(12)] }, kabuller: {} });
    if (varyant === 'kockutu') depo['@namaz_akisi/koc_onerileri'] = JSON.stringify({ gosterimler: { kildimDugmesi: [tarih(10)] }, kabuller: {} });
    depo.rozet_verileri = BUTUN_ROZETLER;
    depo.seri_durumu = JSON.stringify({ ...JSON.parse(depo.seri_durumu), sonTamGun: tarih(1), seriBaslangici: tarih(GECMIS_GUN) });
    // Cihaz saati ileri gidince onbellek bayatlar, guncelleme penceresi kareyi orter.
    const kontrol = new Date();
    kontrol.setDate(kontrol.getDate() + kayma);
    depo['@namaz_akisi/guncelleme_durumu'] = JSON.stringify({ ...JSON.parse(depo['@namaz_akisi/guncelleme_durumu']), sonKontrolZamani: kontrol.setHours(22, 0) });
}

function ozellikTohumVerisi({ varyant = 'ozellik', tema = 'acik', boylam, kendiYer } = {}) {
    if (!VARYANTLAR.includes(varyant)) throw new Error(`Bilinmeyen tohum varyanti: ${varyant}`);
    if (!TEMALAR.includes(tema)) throw new Error(`Bilinmeyen tema: ${tema}`);
    const yogun = varyant === 'butce';

    const depo = tohumVerisi();

    depo.tema_tercihleri = JSON.stringify({ mod: tema, paletId: 'zumrut' });
    depo.nafile_ayarlari = JSON.stringify(nafileAyarlari(yogun));
    // Ek hatirlatma yuzeyleri ortak modelde (plan 5.1-5.3): adim dizisi. Sekil uygulamanin
    // normalize ciktisiyla AYNI (nobetci ozellikTohumu.test); cumada TUREV `oncedenDk`/`siklik`.
    const cumaAdimi = (esikDk, siklik) => ({
        kademe: 'nazik',
        kanallar: { bildirim: true },
        esikDk,
        siklik,
        bildirimSesi: 'varsayilan',
        acilKanal: false,
        anonsMetni: '',
    });
    depo.yatis_hatirlatma_ayarlari = JSON.stringify({
        aktif: true,
        saat: 23,
        dakika: 0,
        yatsiHatirlatmasi: true,
        muhasebe: true,
        adimlar: [cumaAdimi(45, { herDk: 15 }), cumaAdimi(10, 'birkez')],
        onceDk: 45,
    });
    depo.camiye_git_ayarlari = JSON.stringify({
        aktif: true,
        vakitler: { imsak: true, ogle: true, ikindi: true, aksam: true, yatsi: true },
        yurumeDk: 12,
        hazirlikDk: 5,
        yurumeKaynagi: 'elle',
        adimlar: [cumaAdimi(30, { herDk: 10 }), cumaAdimi(17, 'birkez')],
    });
    depo.cuma_hatirlatma_ayarlari = JSON.stringify(
        yogun
            ? { aktif: true, adimlar: [cumaAdimi(180, { herDk: 5 })], oncedenDk: 180, siklik: { herDk: 5 } }
            : { aktif: true, adimlar: [cumaAdimi(90, 'birkez'), cumaAdimi(30, 'birkez')], oncedenDk: 90, siklik: 'birkez' }
    );
    // Oruc ve sahur (#426): pazartesi/persembe + iki secilen gun; sekil normalize ciktisiyla AYNI.
    depo.oruc_ayarlari = JSON.stringify({
        aktif: true,
        gunler: { ramazan: true, haftaGunleri: [1, 4], tarihler: [gun(-3), gun(-9)].sort(), haric: [] },
        adimlar: [cumaAdimi(45, { herDk: 10 }), cumaAdimi(15, 'birkez')],
    });
    // Geri sayim (#427): sahur sayaci acik, iftar kapali — iki durum yan yana gorunsun.
    depo.sahur_sayac_ayarlari = JSON.stringify({ aktif: true });
    depo.iftar_sayac_ayarlari = JSON.stringify({ aktif: false });
    // Kaza defteri "Her farzla bir kaza" anahtari acik gorunsun (borc magaza tohumunda).
    depo.kaza_oneri_ayarlari = JSON.stringify({ farzSonrasiOner: true });
    // Bitis gunu: bir aydir gunde iki ya da uc kaza, hedef belirlenmemis.
    depo['@namaz_akisi/kaza_durumu'] = JSON.stringify({ ...JSON.parse(depo['@namaz_akisi/kaza_durumu']), gunlukHedef: 0 });
    depo['@namaz_akisi/kaza_tempo_gecmis'] = JSON.stringify(Object.fromEntries(Array.from({ length: 30 }, (_, i) => [gun(i), 2 + (i % 2)])));

    if (varyant === 'ses') {
        // "Vakit girince" sesi: bes vakit acik, sabaha ozel ses. URI emulatorde HER ZAMAN
        // cozulen sistem alarm sesidir (`RingtoneManager` adini verir) → kanal dogrulamasi
        // gecer ve `vakit_bildirim_<hash8>` kanali kurulur (hat `dumpsys` ile doker).
        depo.vakit_bildirim_ayarlari = JSON.stringify({ imsak: true, ogle: true, ikindi: true, aksam: true, yatsi: true });
        depo['@namaz_akisi/vakit_bildirim_sesleri'] = JSON.stringify({
            imsak: { bildirimSesi: 'content://settings/system/alarm_alert', sesAdi: sabahSesiAdi() },
            // OLU URI (kayitli "kendi dosyamiz" ama MediaStore satiri yok): olu-URI
            // dogrulamasinin kaniti — dokumde bunun `vakit_bildirim_<hash8>` kanali
            // CIKMAMALI (ogle taban kanala duser). Kayit: `sesIceAktarimTercihXml`.
            ogle: { bildirimSesi: OLU_SES_URI, sesAdi: 'Silinmiş kayıt' },
        });
    }

    if (varyant === 'kildim' || varyant === 'bildirim' || varyant === 'ikindi' || (varyant === 'cami' && kendiYer)) {
        // Samimiyet karesi: o anki vakit KILINMAMIS olsun ki akis "Kıldım"a basip duayi
        // ("Allah kabul etsin") ve gerekiyorsa gun tamam kartini cekebilsin.
        // `ikindi`: cihaz saati sonradan ikindiye alinir (dunya kutusu).
        const suanki = varyant === 'ikindi' ? 'İkindi' : suankiVakitAdi();
        // Imsaktan once suren yatsi DUNUN kaydindadir; orada kilinmis kalirsa dugme ve hatirlatma gelmez.
        const anahtar = `namaz_gun_${gun(suanki === 'Yatsı' && new Date().getHours() < 12 ? 1 : 0)}`;
        const bugun = JSON.parse(depo[anahtar] || '{}');
        if (suanki) delete bugun[suanki];
        depo[anahtar] = JSON.stringify(bugun);
        // Kare duayi gostersin: kaza onerisi (1,6 sn sonra acilir) bu tohumda KAPALI —
        // yavas emulator/simulatorde dokunus + kare 1,6 sn'yi asip modal duayi ortuyordu.
        depo.kaza_oneri_ayarlari = JSON.stringify({ farzSonrasiOner: false });
    }

    // Hutbe agdan iner; kareler agsiz ve gunu belli olsun diye birikim elle konur (yalniz Turkce: `en` bos hâldir).
    // Son bakis akisin saatinden (25 Aralik ikindi) az once: gunluk tazeleme gercek hutbeyi indirmesin.
    depo.hutbe_arsivi_tr = JSON.stringify({ ...require('./ornek-hutbe.json'), sonDeneme: Date.UTC(2026, 11, 25, 10) });

    const kocMu = KOC_VARYANTLARI.includes(varyant);
    if (varyant === 'sahur' || varyant === 'sehir' || kocMu) {
        const kapali = (anahtar) => { depo[anahtar] = JSON.stringify({ ...JSON.parse(depo[anahtar]), aktif: false }); };
        [...(kocMu ? [] : ['muhafiz_ayarlari']), 'yatis_hatirlatma_ayarlari', 'camiye_git_ayarlari', 'cuma_hatirlatma_ayarlari', 'sahur_sayac_ayarlari'].forEach(kapali);
        delete depo.nafile_ayarlari;
        depo.kaza_oneri_ayarlari = JSON.stringify({ farzSonrasiOner: false });
        depo.oruc_ayarlari = JSON.stringify({
            ...JSON.parse(depo.oruc_ayarlari),
            aktif: varyant === 'sahur',
            gunler: { ramazan: true, haftaGunleri: [0, 1, 2, 3, 4, 5, 6], tarihler: [], haric: [] },
            adimlar: [cumaAdimi(60, 'birkez')],
        });
    }
    if (kocMu) kocTohumu(depo, varyant, boylam);
    if (boylam !== undefined) {
        depo['@namaz_akisi/konum_ayarlari'] = JSON.stringify({
            ...JSON.parse(depo['@namaz_akisi/konum_ayarlari']),
            koordinatlar: { lat: 41.0082, lng: boylam },
        });
    }
    if (varyant === 'sehir') {
        depo['@namazakisi:debug_enabled'] = 'true';
        depo['@namaz_akisi/konum_takip_ayarlari'] = JSON.stringify({ aktif: true, sonKoordinatlar: { lat: 41.0082, lng: 28.9784 }, sonGuncellemeTarihi: null });
        depo['@namaz_akisi/konum_ayarlari'] = JSON.stringify({
            ...JSON.parse(depo['@namaz_akisi/konum_ayarlari']),
            konumModu: 'oto',
            gpsAdres: { semt: '', ilce: 'Fatih', il: 'İstanbul' },
            akilliTakipAktif: true,
            ulkeKodu: 'TR',
        });
        depo.seferilik_ayarlari = JSON.stringify({ kartAcik: false, mezhep: 'hanefi', ikamet: { lat: 41.0082, lng: 28.9784, ad: 'Fatih, İstanbul', kaynak: 'kullanici' } });
    }

    if (varyant === 'duneksik') {
        // Hat saati 09:30'a alir (`# hazirlik: sabah`): ogleden sonra bu soru sorulmaz.
        const dun = JSON.parse(depo[`namaz_gun_${gun(1)}`]);
        delete dun['Yatsı'];
        depo[`namaz_gun_${gun(1)}`] = JSON.stringify(dun);
        depo[`namaz_gun_${gun(0)}`] = JSON.stringify({ Sabah: true });
        // Dun tamamlanirsa seri 6'dan 7'ye gecer; rozet kutlamasi kartin cevabini ortmesin.
        depo.rozet_verileri = BUTUN_ROZETLER;
        depo[`namaz_gun_${gun(8)}`] = JSON.stringify({ Sabah: true });
        depo.seri_durumu = JSON.stringify({ ...JSON.parse(depo.seri_durumu), mevcutSeri: 6, sonTamGun: gun(2), seriBaslangici: gun(7) });
        depo.kaza_oneri_ayarlari = JSON.stringify({ farzSonrasiOner: false });
    }

    if (varyant === 'yatsieksik') {
        depo[`namaz_gun_${gun(0)}`] = JSON.stringify({ Sabah: true, 'Öğle': true, 'İkindi': true, 'Akşam': true });
        // Gece sessizligi acik: yatsi uyarilari 23:00'ten once biter, gece sorusu ardindan gelir.
        depo.muhafiz_ayarlari = JSON.stringify({
            ...JSON.parse(depo.muhafiz_ayarlari),
            geceSessizligi: { aktif: true, baslangicSaat: 23, baslangicDakika: 0 },
        });
        depo.kaza_oneri_ayarlari = JSON.stringify({ farzSonrasiOner: false });
    }

    if (varyant === 'guncelleme') {
        // Not metni `degisiklikNotlariniDuzenle` ciktisidir (0.82.0 surum notu).
        depo['@namaz_akisi/guncelleme_durumu'] = JSON.stringify({
            ...JSON.parse(depo['@namaz_akisi/guncelleme_durumu']),
            sonSonuc: {
                guncellemeMevcut: true,
                bilgi: {
                    yeniVersiyon: '99.0.0',
                    mevcutVersiyon: '0.0.0',
                    degisiklikNotlari: 'Yeni Özellikler:\n• kılınıp işaretlenmeyen vakit seriyi bozmaz',
                    indirmeBaglantisi: 'https://github.com/furkanisikay/namazakisi/releases/latest',
                    yayinTarihi: new Date().toISOString(),
                    kaynak: 'github',
                    zorunluMu: false,
                },
            },
        });
    }

    if (varyant === 'dunya' || varyant === 'jakim') {
        // Turkiye disi elle secilmis sehir (Kuala Lumpur). `dunya`: hesap ayari YOK → ana
        // ekranda "bolgenizin takvimi" karti acilir. `jakim`: JAKIM secilmis, kart
        // sorulmus sayilir. Kaza onerisi kapali: iki modal ust uste binmesin.
        depo['@namaz_akisi/konum_ayarlari'] = JSON.stringify(DUNYA_KONUMU);
        depo.kaza_oneri_ayarlari = JSON.stringify({ farzSonrasiOner: false });
        if (varyant === 'jakim') {
            depo.hesap_ayari = JSON.stringify({ profil: 'jakim', secildi: true, sorulanUlkeler: ['MY'] });
        }
    }

    if (varyant === 'baku') {
        // Azerbaycan: hesap ayari YOK → ana ekranda iki takvimi (MWL, QMİ) esit soran kart.
        depo['@namaz_akisi/konum_ayarlari'] = JSON.stringify(BAKU_KONUMU);
        depo.kaza_oneri_ayarlari = JSON.stringify({ farzSonrasiOner: false });
    }

    if (varyant === 'gecmis') {
        // Ilerleme gecmis ay gezintisi: seri tohumunun (son 25 gun tam) gerisine ~4 ay
        // DETERMINISTIK karisik kayit (0-5 vakit) — eski aylarin gok paneli bos gorunmesin.
        const VAKITLER = ['Sabah', 'Öğle', 'İkindi', 'Akşam', 'Yatsı'];
        for (let i = 26; i <= 130; i++) {
            const n = [5, 4, 5, 3, 5, 0, 2, 5, 5, 1][(i * 7) % 10];
            depo[`namaz_gun_${gun(i)}`] = JSON.stringify(Object.fromEntries(VAKITLER.map((v, k) => [v, k < n])));
        }
    }

    if (varyant === 'rekat') {
        depo[`namaz_gun_${gun(0)}`] = JSON.stringify({ Sabah: true, 'Öğle': true, 'İkindi': true });
        const izler = {};
        for (let i = 1; i <= 14; i++) {
            const g = new Date();
            g.setDate(g.getDate() - i);
            const v = new PrayerTimes(new Coordinates(41.0082, boylam ?? 28.9784), g, CalculationMethod.Turkey());
            const iz = (t, dk) => ({ an: t.getTime() + dk * 6e4, kaynak: 'uygulama' });
            // Isaret namazdan 10 dk sonra sayilir (`aliskanlik.ts`).
            izler[gun(i)] = { Sabah: iz(v.fajr, 40), 'Öğle': iz(v.dhuhr, 40), 'Akşam': iz(v.maghrib, 55) };
        }
        depo['@namaz_akisi/kildim_izi'] = JSON.stringify(izler);
        depo['@namaz_akisi/rekat_ayarlari'] = JSON.stringify({ oto: true, alisilan: true, cami: false, cihaz: 'telefon', sunnet: true, yanilinca: false, guc: 'orta', sor: false, cuma: true, seferi: true, vakitler: { ikindi: { yanilinca: true } } });
        depo.muhafiz_ayarlari = JSON.stringify({ ...JSON.parse(depo.muhafiz_ayarlari), aktif: false });
        depo.kaza_oneri_ayarlari = JSON.stringify({ farzSonrasiOner: false });
        depo.rozet_verileri = BUTUN_ROZETLER;
    }

    if (varyant === 'sade') {
        depo.sade_gorunum_ayarlari = JSON.stringify({ aktif: true });
    }

    if (varyant === 'esitleme') {
        // Eşitleme ACIK (Drive) + güç tasarrufu beklemesi: hat cihazı pil tasarrufuna alır
        // ve şarjdan çıkarır (`# hazirlik: guc-tasarrufu`) → açılıştaki otomatik tur ağa
        // çıkmadan "güç tasarrufu" nedeniyle bekler, sayfa bekleme satırını gösterir.
        // Parola/oturum (güvenli depo) tohumlanmaz: elle tur denenmez.
        const iso = new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString();
        depo['@namaz_akisi/esitleme_durumu'] = JSON.stringify({
            aktif: true,
            saglayici: 'googleDrive',
            sonEtiket: '1',
            sonOzet: 'tohum',
            sonZarfSurumu: 1,
            sonEsitleme: iso,
            sonHata: null,
            sonDeneme: iso,
            sonBekleme: 'gucTasarrufu',
        });
        depo['@namaz_akisi/esitleme_tercihleri'] = JSON.stringify({
            siklik: 'degisince',
            yalnizWifi: true,
            yalnizSarjda: false,
        });
    }

    if (yogun) {
        // `sesliOnayi` BURADA uydurulmuyor: bu bir ekran goruntusu cihazi, kullanici
        // verisi degil. Olmadan yukleme thunk'i sesli hucreleri acmaz ve kart dolmaz.
        // `alarmOnayi` YAZILMAZ: alarm onay modali karesi o kayda bagli.
        depo.muhafiz_ayarlari = JSON.stringify({
            aktif: true,
            yogunluk: 'ozel',
            gelismisMod: false,
            presetGocuYapildi: true,
            sesliOnayi: true,
            matris: yogunMuhafizMatrisi(),
        });
    }

    if (varyant === 'cami') {
        // iPhone camiye giris/cikis bildirimi ACIK + bir yer "Cami degil" isaretli (kartin geri alma satiri).
        depo['@namaz_akisi/ios_cami_bildirimi'] = JSON.stringify({ aktif: true });
        const yerler = { 'osm:n1': { durum: 'haric', ad: 'Sitenin mescidi' } };
        // `kendiYer` ("enlem,boylam"): uygulama kapaliyken camiye giris denemesinin hedefi.
        if (kendiYer) {
            const [lat, lng] = kendiYer.split(',').map(Number);
            yerler['kullanici:deneme'] = { durum: 'normal', ad: 'Deneme mescidi', lat, lng, kendi: true };
            // Deneme gunlugu tani klasorune duser (bolge kuruldu mu, olay geldi mi).
            depo['@namazakisi:debug_enabled'] = 'true';
            // Anahtar KAPALI baslar: deneme onu kullanici gibi acar, bolgeler o an kurulur.
            depo['@namaz_akisi/ios_cami_bildirimi'] = JSON.stringify({ aktif: false });
        }
        depo['@namaz_akisi/ios_cami_yerleri'] = JSON.stringify(yerler);
    }

    if (varyant === 'bildirim') {
        // Adim basina en cok 15 hatirlatma kurulur (planButcesi), uzun vakitte aralik ~15 dk'ya acilir.
        // → konum oglenin ~25 dk once girdigi boylama tasinir, 10'ar dakikalik alti adim 5-65. dk arasini
        // dakikada bir doldurur (zaman denklemi ±16 dk oynatir, pay birakildi).
        const konum = JSON.parse(depo['@namaz_akisi/konum_ayarlari']);
        const saat = new Date().getUTCHours() + new Date().getUTCMinutes() / 60;
        const boylam = ((12 + 25 / 60 - saat) * 15 + 540) % 360 - 180;
        depo['@namaz_akisi/konum_ayarlari'] = JSON.stringify({ ...konum, koordinatlar: { lat: 30, lng: boylam } });
        depo[`namaz_gun_${gun(0)}`] = '{}';
        depo['@namazakisi:debug_enabled'] = 'true';
        const adim = (esikDk) => ({
            kademe: 'uyari',
            kanallar: { bildirim: true },
            esikDk,
            siklik: { herDk: 1 },
            bildirimSesi: 'varsayilan',
            acilKanal: false,
            anonsMetni: '',
        });
        depo.muhafiz_ayarlari = JSON.stringify({
            ...JSON.parse(depo.muhafiz_ayarlari),
            aktif: true,
            yogunluk: 'ozel',
            matris: Object.fromEntries(
                ['imsak', 'ogle', 'ikindi', 'aksam', 'yatsi'].map((v) => [v, { yon: 'girisindenItibaren', seviyeler: [5, 15, 25, 35, 45, 55].map(adim) }])
            ),
        });
    }

    return depo;
}

/**
 * Camideyim (yalniz Android) ayarlari AsyncStorage'da DEGIL, native
 * SharedPreferences'tadir (`CamiDepo`: dosya `namazakisi_cami`, anahtar `ayarlar`,
 * JSON dize). Ozellik turu harita ve sinir ayari karelerini alabilsin diye ACIK
 * tohumlanir; sekil `camideyimAyarlariniNormalize`'dan DEGISMEDEN gecmeli
 * (nobetci `ozellikTohumu.test.ts`).
 */
function camideyimNativeAyarlari() {
    return {
        aktif: true,
        beklemeDk: 3,
        vakitKapisi: true,
        namazModu: true,
        sessiz: true,
        kildimSor: true,
        izlemeKapsami: 'yakindakiler',
        acilisBicimi: 'akilli',
        yerler: {},
    };
}

const xmlKacis = (s) =>
    s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** `shared_prefs/namazakisi_cami.xml` icerigi (Android SharedPreferences bicimi). */
function camideyimTercihXml() {
    return [
        "<?xml version='1.0' encoding='utf-8' standalone='yes' ?>",
        '<map>',
        `    <string name="ayarlar">${xmlKacis(JSON.stringify(camideyimNativeAyarlari()))}</string>`,
        '</map>',
        '',
    ].join('\n');
}

/**
 * `SesIceAktarici` kaydi (native SharedPreferences `namazakisi_ses_ice_aktarim`,
 * StringSet `bizim_uriler`): olu-satir denetimi yalniz bu kumedeki URI'lerde yapilir.
 */
function sesIceAktarimTercihXml() {
    return [
        "<?xml version='1.0' encoding='utf-8' standalone='yes' ?>",
        '<map>',
        '    <set name="bizim_uriler">',
        `        <string>${OLU_SES_URI}</string>`,
        '    </set>',
        '</map>',
        '',
    ].join('\n');
}

module.exports = {
    kocGunu,
    kocYoklamaAni,
    kocCikisi,
    ozellikTohumVerisi,
    imsagaKalanYer,
    VARYANTLAR,
    KOC_VARYANTLARI,
    TEMALAR,
    yogunMuhafizMatrisi,
    camideyimNativeAyarlari,
    camideyimTercihXml,
    sesIceAktarimTercihXml,
    OLU_SES_URI,
    SABAH_SESI_ADLARI,
    sabahSesiAdi,
};

// Hat betigi: `node scripts/ozellik-tohum-verisi.js --ses-xml > /tmp/namazakisi_ses_ice_aktarim.xml`
if (require.main === module && process.argv.includes('--ses-xml')) {
    process.stdout.write(sesIceAktarimTercihXml());
}

// Hat betigi: `node scripts/ozellik-tohum-verisi.js --cami-xml > /tmp/namazakisi_cami.xml`
if (require.main === module && process.argv.includes('--cami-xml')) {
    process.stdout.write(camideyimTercihXml());
}
