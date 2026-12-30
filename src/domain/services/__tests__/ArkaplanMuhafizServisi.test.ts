/**
 * ArkaplanMuhafizServisi bildirim çakışma testi
 */
import * as Notifications from 'expo-notifications';

// Mock expo-notifications
jest.mock('expo-notifications', () => ({
    scheduleNotificationAsync: jest.fn(),
    cancelScheduledNotificationAsync: jest.fn(),
    getAllScheduledNotificationsAsync: jest.fn().mockResolvedValue([]),
    setNotificationCategoryAsync: jest.fn().mockResolvedValue(null),
    AndroidNotificationPriority: {
        MAX: 'max',
        HIGH: 'high',
    },
    SchedulableTriggerInputTypes: {
        DATE: 'date',
    },
}));

// Mock BildirimServisi (MUHAFIZ_KATEGORISI icin)
jest.mock('../BildirimServisi', () => ({
    MUHAFIZ_KATEGORISI: 'muhafiz_category',
}));

// Mock AsyncStorage
jest.mock('@react-native-async-storage/async-storage', () => ({
    getItem: jest.fn().mockResolvedValue(null),
    setItem: jest.fn().mockResolvedValue(null),
}));

// Native sesli-anons koprusu (Faz 4). Gercek modul `requireNativeModule` cagirir
// -> jest ortaminda yoktur; koprunun cagrilip cagrilmadigini burada gozleriz.
const mockPlanlaAnons = jest.fn();
const mockIptalEtAnons = jest.fn();
const mockIptalEtTumAnonslar = jest.fn();
jest.mock('../../../../modules/expo-countdown-notification/src', () => ({
    planlaAnons: (...args: unknown[]) => mockPlanlaAnons(...args),
    iptalEtAnons: (...args: unknown[]) => mockIptalEtAnons(...args),
    iptalEtTumAnonslar: (...args: unknown[]) => mockIptalEtTumAnonslar(...args),
    trDestekleniyorMu: jest.fn().mockResolvedValue(true),
    muhafizKanaliniGarantile: jest.fn(),
    muhafizKanallariniTemizle: jest.fn(),
}));

// Kanal hazirligi: gercek native cagri yerine SIRAYI gozlemek istiyoruz —
// kanal planlamadan ONCE hazirlanmali, yoksa Android 8+ bildirimi hic gostermez.
const mockKanallariHazirla = jest.fn();
jest.mock('../MuhafizKanalServisi', () => ({
    MuhafizKanalServisi: {
        hazirla: (...args: unknown[]) => mockKanallariHazirla(...args),
        nafileSesleriniDogrula: async (a: unknown) => a,
    },
}));

// Mock adhan
//
// Vakit zaman cizelgesi (su an = now):
//   imsak.cikis  = sunrise = now - 3 saat   (gecmis)
//   ogle.cikis   = asr     = now - 1 saat   (gecmis)
//   ikindi.cikis = maghrib = now            (gecmis/su an)
//   aksam.cikis  = isha    = now + 30 dk    (GELECEK -> tek planlanabilir vakit)
//   yatsi.cikis  = yarinin fajr = now - 4 saat (gecmis -> elenir)
//
// Bu yuzden TUM bildirim planlamasi 'aksam' vakti uzerinden olur ve cikisa
// tam 30 dk kala baslar. Esik/siklik kombinasyonlarini bu 30 dk'lik
// pencerede deterministik olarak test edebiliriz.
jest.mock('adhan', () => {
    const now = new Date();
    // Vakit çıkışı şu andan 30 dakika sonra olsun
    const cikis = new Date(now.getTime() + 30 * 60 * 1000);

    return {
        Coordinates: jest.fn(),
        CalculationMethod: {
            Turkey: jest.fn().mockReturnValue({}),
        },
        PrayerTimes: jest.fn().mockImplementation(() => ({
            fajr: new Date(now.getTime() - 4 * 60 * 60 * 1000),
            sunrise: new Date(now.getTime() - 3 * 60 * 60 * 1000),
            dhuhr: new Date(now.getTime() - 2 * 60 * 60 * 1000),
            asr: new Date(now.getTime() - 1 * 60 * 60 * 1000),
            maghrib: now,
            isha: cikis, // Aksam vakti su an girdi, 30 dk sonra cikiyor
        })),
    };
});

const mockYoklamalariOku = jest.fn(async (..._a: unknown[]): Promise<Record<string, { an: number; alisilan: number }>> => ({}));
jest.mock('../../../data/local/LocalYoklamaOkuyucu', () => ({ yoklamalariOku: (...a: unknown[]) => mockYoklamalariOku(...a) }));

import { ArkaplanMuhafizServisi } from '../ArkaplanMuhafizServisi';
import { PrayerTimes } from 'adhan';
import { bugunuAl, dunuAl, gunEkle } from '../../../core/utils/TarihYardimcisi';
import type { MuhafizMatrisi, MuhafizVakti, SeviyeAyari, UyariKanallari } from '../../../core/muhafiz/matrisTipleri';
import { MUHAFIZ_VAKITLERI, SEVIYE_KADEMELERI, VARSAYILAN_SES } from '../../../core/muhafiz/matrisTipleri';
import { muhafizKanalIdOlustur } from '../../../core/muhafiz/sesKimligi';
import { TITRESIM_DESENI } from '../../../core/muhafiz/titresimDeseni';


// TESLIMCIYI ACIKCA ANDROID YAP.
//
// Bu repoda jest'in VARSAYILAN `Platform.OS` degeri **'ios'**
// (`preset: "react-native"` → `haste.defaultPlatform: 'ios'`). Teslimci secimi
// platformdan turetildigi icin, acikca soylenmezse bu suite SESSIZCE iOS
// teslimcisine duser ve Android davranis sozlesmesini olcmeyi birakir —
// YESIL KALARAK. `MuhafizTeslimcisi` bu yuzden enjekte edilebilir.
import { muhafizTeslimcisiniAyarla } from '../MuhafizTeslimcisi';
import { AndroidMuhafizTeslimcisi } from '../AndroidMuhafizTeslimcisi';
import { muhafizPlaniDinleyicisiniAyarla } from '../muhafizPlaniGozlemcisi';

beforeEach(() => {
    muhafizTeslimcisiniAyarla(new AndroidMuhafizTeslimcisi());
});

afterAll(() => {
    // Modul duzeyi durumu diger suite'lere sizdirma.
    muhafizTeslimcisiniAyarla(null);
});

/** Tek bir seviye hucresi (kademe SEVIYE_KADEMELERI sirasindan gelir). */
interface SeviyeTanimi {
    esikDk: number;
    siklikDk: number;
    kanallar?: UyariKanallari;
    ses?: string;
    anons?: string;
    /** Aciliyet — sesten BAGIMSIZ eksen (bkz. muhafizAcilKanalMi) */
    acilKanal?: boolean;
}

const seviyeKur = (indeks: number, t: SeviyeTanimi): SeviyeAyari => ({
    kademe: SEVIYE_KADEMELERI[indeks],
    kanallar: t.kanallar ?? { bildirim: true },
    esikDk: t.esikDk,
    siklik: { herDk: t.siklikDk },
    bildirimSesi: t.ses ?? VARSAYILAN_SES,
    acilKanal: t.acilKanal,
    anonsMetni: t.anons ?? '',
});

/**
 * TUM vakitlere AYNI 4 seviyeyi veren matris — eski global esik/siklik
 * testlerinin birebir karsiligi (o testler global ayar varsayardi).
 */
const tekDuzeMatris = (seviyeler: SeviyeTanimi[]): MuhafizMatrisi => {
    const matris = {} as MuhafizMatrisi;
    for (const vakit of MUHAFIZ_VAKITLERI) {
        matris[vakit] = { seviyeler: seviyeler.map((t, i) => seviyeKur(i, t)) };
    }
    return matris;
};

/** Vakit bazli matris: her vakit kendi satirini alir (Faz 3'un asil yetenegi). */
const vakitBazliMatris = (
    varsayilan: SeviyeTanimi[],
    ozel: Partial<Record<MuhafizVakti, SeviyeTanimi[]>>
): MuhafizMatrisi => {
    const matris = tekDuzeMatris(varsayilan);
    for (const [vakit, seviyeler] of Object.entries(ozel)) {
        matris[vakit as MuhafizVakti] = { seviyeler: seviyeler!.map((t, i) => seviyeKur(i, t)) };
    }
    return matris;
};

/**
 * Planlanan bir bildirim cagrisindan dakika son-ekini (_dk_N) cikarir.
 * Uretim ID formati: muhafiz_{tarih}_vakit_{vakit}_seviye_{seviye}_dk_{kalanDk}
 */
const dkSonEkiniAl = (identifier: string): number => {
    const eslesme = identifier.match(/_dk_(\d+)$/);
    return eslesme ? parseInt(eslesme[1], 10) : NaN;
};

/**
 * adhan PrayerTimes mock'unun varsayilan davranisini (modul yuklenirken kurulan)
 * yeniden uretir. Bir test ozel vakitler kurduktan sonra bu helper ile geri donulur
 * (jest.clearAllMocks implementasyonu SIFIRLAMAZ, yalniz cagri kayitlarini temizler).
 *
 * Varsayilan cizelge (su an = now):
 *   fajr=now-4s, sunrise=now-3s, dhuhr=now-2s, asr=now-1s, maghrib=now, isha=now+30dk
 * => yalniz 'aksam' (cikis=isha) gelecekte; tum planlama onun uzerinden olur.
 */
const varsayilanVakitleriKur = (): void => {
    (PrayerTimes as jest.Mock).mockImplementation(() => {
        const now = new Date();
        return {
            fajr: new Date(now.getTime() - 4 * 60 * 60 * 1000),
            sunrise: new Date(now.getTime() - 3 * 60 * 60 * 1000),
            dhuhr: new Date(now.getTime() - 2 * 60 * 60 * 1000),
            asr: new Date(now.getTime() - 1 * 60 * 60 * 1000),
            maghrib: now,
            isha: new Date(now.getTime() + 30 * 60 * 1000),
        };
    });
};

/**
 * jest.clearAllMocks() yalniz cagri kayitlarini temizler; bir onceki testin
 * KURDUGU mockImplementation/mockResolvedValue'lar SIZAR. Bu helper, paylasilan
 * AsyncStorage ve bildirim mock'larini temiz varsayilanlara dondurur:
 *   - getItem -> null (hicbir vakit kilinmamis, hicbir kilinan-listesi yok)
 *   - getAllScheduledNotificationsAsync -> [] (planli bildirim yok)
 */
const varsayilanMocklariSifirla = (): void => {
    const AsyncStorage = require('@react-native-async-storage/async-storage');
    (AsyncStorage.getItem as jest.Mock).mockReset().mockResolvedValue(null);
    (AsyncStorage.setItem as jest.Mock).mockReset().mockResolvedValue(null);
    (Notifications.getAllScheduledNotificationsAsync as jest.Mock).mockReset().mockResolvedValue([]);
};

describe('ArkaplanMuhafizServisi - Bildirim Çakışma Testi', () => {
    let servis: ArkaplanMuhafizServisi;

    beforeEach(() => {
        jest.clearAllMocks();
        // Singleton'ı resetle
        (ArkaplanMuhafizServisi as any).instance = undefined;
        servis = ArkaplanMuhafizServisi.getInstance();
    });

    test('Aynı dakikaya düşen bildirimler birleştirilmeli', async () => {
        // Tum esikler ayni dakikaya (10) ve sikligi pencereden buyuk (30) ayarlanir.
        // Boylece dort seviye de YALNIZ 10. dakikada aktif olur ve uretim bunlari
        // tek bildirime indirgemeli (cakisan dakikada en yuksek seviye kazanir).
        // 10 dk: acil ton yalniz son 15 dakikada gecerli (issue #274).
        await servis.yapilandirVePlanla({
            aktif: true,
            koordinatlar: { lat: 41.0, lng: 29.0 },
            matris: tekDuzeMatris([{ esikDk: 10, siklikDk: 30 }, { esikDk: 10, siklikDk: 30 }, { esikDk: 10, siklikDk: 30 }, { esikDk: 10, siklikDk: 30 }]),
        });

        const scheduleCalllari = (Notifications.scheduleNotificationAsync as jest.Mock).mock.calls;

        // Ayni dakikaya dusen 4 seviye TEK bildirime indirgenmeli.
        // (Birlestirme bozulursa burada 4 cagri olur ve test FAIL eder.)
        expect(scheduleCalllari.length).toBe(1);

        // Birlesen tek bildirim, cakisan en yuksek seviyeyi (seviye 4) tasimali
        const tekBildirim = scheduleCalllari[0][0];
        expect(tekBildirim.content.data.seviye).toBe(4);
        expect(tekBildirim.content.title).toBe('AKŞAM · 10 dk · VAKİT ÇIKIYOR 🚨');
        // Cakisma 10. dakikada oldugu icin ID son-eki _dk_10 olmali
        expect(dkSonEkiniAl(tekBildirim.identifier)).toBe(10);
        // Seviye 4 acil kanala baglanmali (ses/titresim ayarlari icin)
        expect(tekBildirim.trigger.channelId).toBe('muhafiz_acil');
    });

    test('Çakışan dakikada en yüksek seviye kazanmalı (override)', async () => {
        // Seviye3 (15/siklik5) ve Seviye4 (10/siklik5) AYNI 10. dakikaya dusecek
        // sekilde secildi: seviye3 icin (15-10)%5===0, seviye4 icin (10-10)%5===0.
        // Uretim, ayni dakikada en yuksek seviyeyi (4) tutmali; ikinci (seviye3)
        // bir bildirim olusturmamali.
        await servis.yapilandirVePlanla({
            aktif: true,
            koordinatlar: { lat: 41.0, lng: 29.0 },
            matris: tekDuzeMatris([{ esikDk: 25, siklikDk: 15 }, { esikDk: 20, siklikDk: 10 }, { esikDk: 15, siklikDk: 5 }, { esikDk: 10, siklikDk: 5 }]),
        });

        const scheduleCalllari = (Notifications.scheduleNotificationAsync as jest.Mock).mock.calls;

        // 10. dakikadaki bildirimleri bul
        const onDkBildirimleri = scheduleCalllari
            .map((c) => c[0])
            .filter((b) => dkSonEkiniAl(b.identifier) === 10);

        // Ayni dakika icin yalnizca TEK bildirim olmali (cakisma birlestirildi)
        expect(onDkBildirimleri.length).toBe(1);
        // Ve bu bildirim cakismada kazanan en yuksek seviyeyi (4) tasimali
        expect(onDkBildirimleri[0].content.data.seviye).toBe(4);
        expect(onDkBildirimleri[0].content.title).toBe('AKŞAM · 10 dk · VAKİT ÇIKIYOR 🚨');
    });

    test('Farklı dakikalara düşen bildirimler ayrı planlanmalı', async () => {
        // Esikler: sv1=25/15, sv2=20/10, sv3=15/5, sv4=10/2
        // Bu degerlerle 'aksam' vakti (cikisa 30 dk) icin uretim mantigi:
        //   k=25 -> seviye1 baslangici            -> seviye 1
        //   k=20 -> seviye2 baslangici            -> seviye 2
        //   k=15 -> seviye3 baslangici            -> seviye 3
        //   k=10 -> seviye4 baslangici            -> seviye 4
        //   k=8,6,4,2 -> seviye4 sikligi (10-k)%2===0 -> seviye 4
        // Bagimsiz olarak BEKLENEN dakika seti tam olarak budur:
        const beklenenDakikalar = [25, 20, 15, 10, 8, 6, 4, 2];

        await servis.yapilandirVePlanla({
            aktif: true,
            koordinatlar: { lat: 41.0, lng: 29.0 },
            matris: tekDuzeMatris([{ esikDk: 25, siklikDk: 15 }, { esikDk: 20, siklikDk: 10 }, { esikDk: 15, siklikDk: 5 }, { esikDk: 10, siklikDk: 2 }]),
        });

        const scheduleCalllari = (Notifications.scheduleNotificationAsync as jest.Mock).mock.calls;
        const bildirimler = scheduleCalllari.map((c) => c[0]);

        // 1) Planlanan tam dakika seti uretim mantigiyla bagimsiz turetilen sete esit olmali.
        //    (Esik/siklik aritmetigi bozulursa bu set degisir ve test FAIL eder.)
        const planlananDakikalar = bildirimler.map((b) => dkSonEkiniAl(b.identifier)).sort((a, b) => b - a);
        expect(planlananDakikalar).toEqual([...beklenenDakikalar].sort((a, b) => b - a));

        // 2) Her dakika icin TEK bildirim olmali (cakisma yok) — eski zayif assertion'in koruyup
        //    guclendirilmis hali: dakika sayisi = unique dakika sayisi.
        const uniqueDakikalar = new Set(planlananDakikalar);
        expect(uniqueDakikalar.size).toBe(planlananDakikalar.length);

        // 3) Dakika -> seviye/baslik eslemesi fiziki kurala uymali.
        const dkToBildirim = new Map<number, any>();
        for (const b of bildirimler) {
            dkToBildirim.set(dkSonEkiniAl(b.identifier), b);
        }
        expect(dkToBildirim.get(25)!.content.data.seviye).toBe(1);
        expect(dkToBildirim.get(25)!.content.title).toBe('Akşam · 25 dk kaldı ⏰');
        expect(dkToBildirim.get(20)!.content.data.seviye).toBe(2);
        expect(dkToBildirim.get(20)!.content.title).toBe('Akşam · 20 dk · vakit daralıyor ⚠️');
        expect(dkToBildirim.get(15)!.content.data.seviye).toBe(3);
        expect(dkToBildirim.get(15)!.content.title).toBe('Akşam · 15 dk · vakit kaçıyor 🔥');
        // k=10,8,6,4,2 tamamen seviye 4 olmali
        for (const k of [10, 8, 6, 4, 2]) {
            expect(dkToBildirim.get(k)!.content.data.seviye).toBe(4);
            expect(dkToBildirim.get(k)!.content.title).toBe(`AKŞAM · ${k} dk · VAKİT ÇIKIYOR 🚨`);
        }

        // 4) ID'deki dakika son-eki gercek planlanan zamanla TUTARLI olmali.
        //    Tum bildirimler ayni vaktin cikisini referans aldigi icin
        //    (triggerZamani + k*60sn) tum cagrilarda SABIT olmali. Aksi halde
        //    ID'deki dakika ile gercek tetiklenme zamani uyumsuzdur (regresyon).
        const referansCikislar = bildirimler.map((b) => {
            const k = dkSonEkiniAl(b.identifier);
            const triggerZamani = new Date(b.trigger.date).getTime();
            return triggerZamani + k * 60 * 1000;
        });
        expect(new Set(referansCikislar).size).toBe(1);
    });

    test('Kılınmış vakitler için bildirim planlanmamalı', async () => {
        const AsyncStorage = require('@react-native-async-storage/async-storage');

        const bugun = new Date();
        const tarih = `${bugun.getFullYear()}-${String(bugun.getMonth() + 1).padStart(2, '0')}-${String(bugun.getDate()).padStart(2, '0')}`;
        const kilinanAnahtar = `muhafiz_ayarlari_kilinan_${tarih}`;
        const matris = tekDuzeMatris([
            { esikDk: 25, siklikDk: 15 },
            { esikDk: 20, siklikDk: 10 },
            { esikDk: 15, siklikDk: 5 },
            { esikDk: 10, siklikDk: 2 },
        ]);

        // (a) BASELINE: 'aksam' KILINMAMIŞ iken bildirim olusmali.
        //     Bu kıyas olmadan, kılınmış filtresinin etkisi "sadece-gecmis-eleme"
        //     ile karistirilabilir. Once filtre yokken sayinin > 0 oldugunu kanitla.
        AsyncStorage.getItem.mockResolvedValue(null);
        await servis.yapilandirVePlanla({
            aktif: true,
            koordinatlar: { lat: 41.0, lng: 29.0 },
            matris,
        });
        const aksamOnce = (Notifications.scheduleNotificationAsync as jest.Mock).mock.calls.filter(
            (c) => c[0].identifier?.includes('_vakit_aksam')
        ).length;
        expect(aksamOnce).toBeGreaterThan(0);

        // (b) 'aksam' KILINMIŞ iken AYNI esiklerle hicbir aksam bildirimi olmamali.
        jest.clearAllMocks();
        (ArkaplanMuhafizServisi as any).instance = undefined;
        servis = ArkaplanMuhafizServisi.getInstance();
        AsyncStorage.getItem.mockImplementation((key: string) =>
            Promise.resolve(key === kilinanAnahtar ? JSON.stringify(['aksam']) : null)
        );
        await servis.yapilandirVePlanla({
            aktif: true,
            koordinatlar: { lat: 41.0, lng: 29.0 },
            matris,
        });
        const aksamSonra = (Notifications.scheduleNotificationAsync as jest.Mock).mock.calls.filter(
            (c) => c[0].identifier?.includes('_vakit_aksam')
        ).length;
        expect(aksamSonra).toBe(0);
    });
});

// ============================================================
// Matris: tek planlanabilir vakit (aksam) icin standart 4 seviye.
// Cogu icerik/zamanlama testi bu sabiti paylasir. Tum vakitlerde ayni satir
// oldugu icin eski global-esik testleriyle birebir ayni dakikalari uretir.
// ============================================================
const STANDART_MATRIS = tekDuzeMatris([
    { esikDk: 25, siklikDk: 15 },
    { esikDk: 20, siklikDk: 10 },
    { esikDk: 15, siklikDk: 5 },
    { esikDk: 10, siklikDk: 2 },
]);

describe('ArkaplanMuhafizServisi - Bildirim icerigi (oncelik/kanal/data)', () => {
    let servis: ArkaplanMuhafizServisi;

    beforeEach(() => {
        jest.clearAllMocks();
        varsayilanMocklariSifirla();
        varsayilanVakitleriKur();
        (ArkaplanMuhafizServisi as any).instance = undefined;
        servis = ArkaplanMuhafizServisi.getInstance();
    });

    afterEach(() => {
        // Bir sonraki suite'in varsayilanla baslamasi icin implementasyonu geri al.
        varsayilanVakitleriKur();
    });

    test('Seviye>=3 bildirimleri MAX oncelik + acil kanala, seviye<3 HIGH + normal kanala baglanir', async () => {
        await servis.yapilandirVePlanla({
            aktif: true,
            koordinatlar: { lat: 41.0, lng: 29.0 },
            matris: STANDART_MATRIS,
        });

        const bildirimler = (Notifications.scheduleNotificationAsync as jest.Mock).mock.calls.map((c) => c[0]);
        expect(bildirimler.length).toBeGreaterThan(0);

        // Her bildirim icin seviye -> oncelik/kanal kontrati DOGRU olmali.
        for (const b of bildirimler) {
            const seviye: number = b.content.data.seviye;
            if (seviye >= 3) {
                expect(b.content.priority).toBe(Notifications.AndroidNotificationPriority.MAX);
                expect(b.trigger.channelId).toBe('muhafiz_acil');
            } else {
                expect(b.content.priority).toBe(Notifications.AndroidNotificationPriority.HIGH);
                expect(b.trigger.channelId).toBe('muhafiz');
            }
        }

        // En az bir seviye<3 ve bir seviye>=3 ornegi gercekten uretilmis olmali
        // (aksi halde dallardan biri hic dogrulanmamis sayilir).
        const seviyeler = bildirimler.map((b) => b.content.data.seviye);
        expect(seviyeler.some((s) => s < 3)).toBe(true);
        expect(seviyeler.some((s) => s >= 3)).toBe(true);
    });

    test('Bildirim data alanlari (tip/seviye/vakit/tarih) ve kategori dogru doldurulur', async () => {
        await servis.yapilandirVePlanla({
            aktif: true,
            koordinatlar: { lat: 41.0, lng: 29.0 },
            matris: STANDART_MATRIS,
        });

        const bildirimler = (Notifications.scheduleNotificationAsync as jest.Mock).mock.calls.map((c) => c[0]);
        expect(bildirimler.length).toBeGreaterThan(0);

        const bugun = bugunuAl();
        for (const b of bildirimler) {
            // Yalnız "Kıldım" — ERTELE YOK (sahip kararı 2026-10-19).
            expect(b.content.categoryIdentifier).toBe('muhafiz_category');
            expect(b.content.data.tip).toBe('muhafiz');
            // Tek planlanabilir vakit 'aksam' ve bugune ait.
            expect(b.content.data.vakit).toBe('aksam');
            expect(b.content.data.tarih).toBe(bugun);
            // data.seviye, identifier'daki _seviye_N ile tutarli olmali.
            const seviyeEslesme = b.identifier.match(/_seviye_(\d+)_/);
            expect(seviyeEslesme).not.toBeNull();
            expect(b.content.data.seviye).toBe(parseInt(seviyeEslesme![1], 10));
        }
    });

    test('Bildirim tetik zamani sayisal olarak (cikis - kalanDk*60s) ile birebir eslesir', async () => {
        // 'aksam' cikisi (isha) = now + 30dk. Her bildirimin trigger.date'i
        // tam olarak cikis - kalanDk*60sn olmali. Iki bildirimin (25dk ve 10dk)
        // mutlak zaman farki tam (25-10)=15 dk olmali.
        await servis.yapilandirVePlanla({
            aktif: true,
            koordinatlar: { lat: 41.0, lng: 29.0 },
            matris: STANDART_MATRIS,
        });

        const bildirimler = (Notifications.scheduleNotificationAsync as jest.Mock).mock.calls.map((c) => c[0]);
        const zamanlar = new Map<number, number>();
        for (const b of bildirimler) {
            zamanlar.set(dkSonEkiniAl(b.identifier), new Date(b.trigger.date).getTime());
        }

        // cikis = trigger.date + kalanDk*60sn => her bildirim icin SABIT cikis turetilir.
        const turetilenCikislar = [...zamanlar.entries()].map(([dk, ts]) => ts + dk * 60 * 1000);
        const benzersizCikis = new Set(turetilenCikislar);
        expect(benzersizCikis.size).toBe(1);

        // 25dk ve 10dk bildirimleri arasindaki fark tam 15 dakika (900000 ms) olmali.
        expect(zamanlar.has(25)).toBe(true);
        expect(zamanlar.has(10)).toBe(true);
        expect(zamanlar.get(25)! - zamanlar.get(10)!).toBe(-15 * 60 * 1000);
        // (25dk kala olan, 10dk kala olandan 15 dk ONCE tetiklenir.)
        expect(zamanlar.get(10)! - zamanlar.get(25)!).toBe(15 * 60 * 1000);
    });
});

describe('ArkaplanMuhafizServisi - Aktif/pasif ve siklik savunmasi', () => {
    let servis: ArkaplanMuhafizServisi;

    beforeEach(() => {
        jest.clearAllMocks();
        varsayilanMocklariSifirla();
        varsayilanVakitleriKur();
        (ArkaplanMuhafizServisi as any).instance = undefined;
        servis = ArkaplanMuhafizServisi.getInstance();
    });

    afterEach(() => {
        varsayilanVakitleriKur();
    });

    test('aktif:false iken hicbir yeni bildirim planlanmaz, mevcut muhafiz bildirimleri iptal edilir', async () => {
        // Onceden planlanmis 1 muhafiz + 1 alakasiz bildirim simule et.
        (Notifications.getAllScheduledNotificationsAsync as jest.Mock).mockResolvedValue([
            { identifier: 'muhafiz_2026-06-07_vakit_aksam_seviye_2_dk_20' },
            { identifier: 'baska_bir_bildirim' },
        ]);

        await servis.yapilandirVePlanla({
            aktif: false,
            koordinatlar: { lat: 41.0, lng: 29.0 },
            matris: STANDART_MATRIS,
        });

        // Hicbir yeni bildirim planlanmamali.
        expect((Notifications.scheduleNotificationAsync as jest.Mock).mock.calls.length).toBe(0);

        // Yalniz muhafiz onekli eski bildirim iptal edilmeli; alakasiz olan KORUNMALI.
        const iptalEdilenler = (Notifications.cancelScheduledNotificationAsync as jest.Mock).mock.calls.map(
            (c) => c[0]
        );
        expect(iptalEdilenler).toContain('muhafiz_2026-06-07_vakit_aksam_seviye_2_dk_20');
        expect(iptalEdilenler).not.toContain('baska_bir_bildirim');
    });

    test('siklik=0 iken (fark % 0 = NaN) hic bildirim atilmaz ve crash olmaz', async () => {
        // Tum sikliklar 0 => uretimdeki `aktifSiklik > 0` kapisi her dakikada kapanir.
        // Beklenti: cagri patlamaz ve 0 bildirim planlanir (baslangic dakikasi dahil).
        await expect(
            servis.yapilandirVePlanla({
                aktif: true,
                koordinatlar: { lat: 41.0, lng: 29.0 },
                matris: tekDuzeMatris([{ esikDk: 25, siklikDk: 0 }, { esikDk: 20, siklikDk: 0 }, { esikDk: 15, siklikDk: 0 }, { esikDk: 10, siklikDk: 0 }]),
            })
        ).resolves.toBeUndefined();

        expect((Notifications.scheduleNotificationAsync as jest.Mock).mock.calls.length).toBe(0);
    });

    test('Wear (#280): plan dinleyicisi aktif VE pasif turda DOGRULANMIS matrisle haber alir; hatasi planlamayi dusurmez', async () => {
        const dinleyici = jest.fn(() => {
            throw new Error('saat');
        });
        muhafizPlaniDinleyicisiniAyarla(dinleyici);
        try {
            await expect(
                servis.yapilandirVePlanla({ aktif: true, koordinatlar: { lat: 41.0, lng: 29.0 }, matris: STANDART_MATRIS })
            ).resolves.toBeUndefined();
            await servis.yapilandirVePlanla({ aktif: false, koordinatlar: { lat: 41.0, lng: 29.0 }, matris: STANDART_MATRIS });
            expect(dinleyici).toHaveBeenNthCalledWith(1, { aktif: true, matris: expect.any(Object) });
            expect(dinleyici).toHaveBeenNthCalledWith(2, { aktif: false, matris: STANDART_MATRIS });
        } finally {
            muhafizPlaniDinleyicisiniAyarla(null);
        }
    });
});

// ============================================================
// FAZ 3 — MATRIS MOTORU
// Ekranda kurulan vakit x seviye matrisi artik gercekten uygulanmali:
// sessiz seviye atlanir, esik/siklik VAKIT BAZLI okunur, hucrenin sesi
// kanal secimine ve veriye yansir.
// ============================================================
describe('ArkaplanMuhafizServisi - Faz 3 matris motoru', () => {
    let servis: ArkaplanMuhafizServisi;

    beforeEach(() => {
        jest.clearAllMocks();
        varsayilanMocklariSifirla();
        varsayilanVakitleriKur();
        (ArkaplanMuhafizServisi as any).instance = undefined;
        servis = ArkaplanMuhafizServisi.getInstance();
    });

    afterEach(() => {
        varsayilanVakitleriKur();
    });

    const planlananDakikalar = (vakit: string): number[] =>
        (Notifications.scheduleNotificationAsync as jest.Mock).mock.calls
            .map((c) => c[0])
            .filter((b) => b.identifier.includes(`_vakit_${vakit}_`))
            .map((b) => dkSonEkiniAl(b.identifier))
            .sort((a, b) => b - a);

    test('KAPALI adim HIC planlanmaz (pencere de saglamaz -> ust seviye devralir)', async () => {
        // acil (10dk/2dk) SESSIZ. Eski motorda 10..2 arasi seviye-4 bildirimleri olurdu.
        // Yeni motorda o pencereyi bir ust seviye (sert 15/5) devralmali:
        //   k=25 -> nazik(1), k=20 -> uyari(2), k=15 -> sert(3), k=10,5 -> sert(3)
        // ve HICBIR seviye-4 bildirimi olmamali.
        await servis.yapilandirVePlanla({
            aktif: true,
            koordinatlar: { lat: 41.0, lng: 29.0 },
            matris: tekDuzeMatris([
                { esikDk: 25, siklikDk: 15 },
                { esikDk: 20, siklikDk: 10 },
                { esikDk: 15, siklikDk: 5 },
                { esikDk: 10, siklikDk: 2, kanallar: {} },
            ]),
        });

        const bildirimler = (Notifications.scheduleNotificationAsync as jest.Mock).mock.calls.map((c) => c[0]);
        const seviyeler = bildirimler.map((b) => b.content.data.seviye);

        // Sessiz seviye hicbir bildirim uretmemeli
        expect(seviyeler).not.toContain(4);
        // Ama pencere bosa dusmemeli: sert (3) devralmali
        expect(planlananDakikalar('aksam')).toEqual([25, 20, 15, 10, 5]);
        const dkToSeviye = new Map(bildirimler.map((b) => [dkSonEkiniAl(b.identifier), b.content.data.seviye]));
        expect(dkToSeviye.get(10)).toBe(3);
        expect(dkToSeviye.get(5)).toBe(3);
    });

    test('TUM seviyeleri sessiz olan vakit icin hic bildirim planlanmaz', async () => {
        await servis.yapilandirVePlanla({
            aktif: true,
            koordinatlar: { lat: 41.0, lng: 29.0 },
            matris: tekDuzeMatris([
                { esikDk: 25, siklikDk: 15, kanallar: {} },
                { esikDk: 20, siklikDk: 10, kanallar: {} },
                { esikDk: 15, siklikDk: 5, kanallar: {} },
                { esikDk: 10, siklikDk: 2, kanallar: {} },
            ]),
        });

        expect((Notifications.scheduleNotificationAsync as jest.Mock).mock.calls.length).toBe(0);
    });

    test('esik/siklik VAKIT BAZLI okunur: aksam kendi satirini kullanir, baska vaktin satiri onu etkilemez', async () => {
        // 'aksam' satiri: yalniz nazik aktif, 15 dk kala baslar, 5 dk'da bir.
        // Diger vakitler cok farkli (60/1) — aksam'in plani ONLARDAN etkilenmemeli.
        // Global-esik regresyonu olursa (or. 60 dk okunursa) dakika seti degisir.
        await servis.yapilandirVePlanla({
            aktif: true,
            koordinatlar: { lat: 41.0, lng: 29.0 },
            matris: vakitBazliMatris(
                [
                    { esikDk: 60, siklikDk: 1 },
                    { esikDk: 40, siklikDk: 1 },
                    { esikDk: 30, siklikDk: 1 },
                    { esikDk: 20, siklikDk: 1 },
                ],
                {
                    aksam: [
                        { esikDk: 15, siklikDk: 5 },
                        { esikDk: 8, siklikDk: 4, kanallar: {} },
                        { esikDk: 6, siklikDk: 4, kanallar: {} },
                        { esikDk: 4, siklikDk: 4, kanallar: {} },
                    ],
                }
            ),
        });

        // aksam: 15,10,5 (kendi satiri) — diger vakitlerin 60/40/30/20 esikleri sizmamali
        expect(planlananDakikalar('aksam')).toEqual([15, 10, 5]);
        const seviyeler = (Notifications.scheduleNotificationAsync as jest.Mock).mock.calls
            .map((c) => c[0].content.data.seviye);
        // Tamami nazik (1): aksam satirinda digerleri sessiz
        expect(new Set(seviyeler)).toEqual(new Set([1]));
    });

    test("siklik='birkez' yalniz tam esik aninda tetiklenir", async () => {
        await servis.yapilandirVePlanla({
            aktif: true,
            koordinatlar: { lat: 41.0, lng: 29.0 },
            matris: vakitBazliMatris([{ esikDk: 25, siklikDk: 15 }, { esikDk: 20, siklikDk: 10 }, { esikDk: 15, siklikDk: 5 }, { esikDk: 10, siklikDk: 2 }], {
                aksam: [
                    { esikDk: 20, siklikDk: 1 },
                    { esikDk: 12, siklikDk: 1 },
                    { esikDk: 8, siklikDk: 1 },
                    { esikDk: 4, siklikDk: 1 },
                ],
            }),
        });
        const tekrarli = planlananDakikalar('aksam');

        // Ayni esiklerle hepsi 'birkez' olursa yalniz 4 esik dakikasi kalmali
        jest.clearAllMocks();
        (ArkaplanMuhafizServisi as any).instance = undefined;
        servis = ArkaplanMuhafizServisi.getInstance();
        const birkezMatris = vakitBazliMatris([{ esikDk: 25, siklikDk: 15 }, { esikDk: 20, siklikDk: 10 }, { esikDk: 15, siklikDk: 5 }, { esikDk: 10, siklikDk: 2 }], {
            aksam: [
                { esikDk: 20, siklikDk: 1 },
                { esikDk: 12, siklikDk: 1 },
                { esikDk: 8, siklikDk: 1 },
                { esikDk: 4, siklikDk: 1 },
            ],
        });
        for (const seviye of birkezMatris.aksam.seviyeler) seviye.siklik = 'birkez';

        await servis.yapilandirVePlanla({
            aktif: true,
            koordinatlar: { lat: 41.0, lng: 29.0 },
            matris: birkezMatris,
        });

        // Tekrarli (herDk:1) her dakikayi uretir; 'birkez' YALNIZ esik dakikalarini
        expect(tekrarli.length).toBeGreaterThan(4);
        expect(planlananDakikalar('aksam')).toEqual([20, 12, 8, 4]);
    });

    test("hucrenin bildirimSesi kanal secimine yansir ('alarm' -> acil kanal) ve kanallar/anons veriye yazilir", async () => {
        // nazik (seviye 1) normalde 'muhafiz' kanalina duser; 'alarm' sesi secilirse
        // acil kanala baglanmali (kanal enflasyonu yok, mevcut palet kullanilir).
        await servis.yapilandirVePlanla({
            aktif: true,
            koordinatlar: { lat: 41.0, lng: 29.0 },
            matris: vakitBazliMatris([{ esikDk: 25, siklikDk: 15 }, { esikDk: 20, siklikDk: 10 }, { esikDk: 15, siklikDk: 5 }, { esikDk: 10, siklikDk: 2 }], {
                aksam: [
                    // 14 dk: acil kanal yalnız son 15 dk'da kullanılabilir (issue #274).
                    { esikDk: 14, siklikDk: 30, ses: 'alarm', kanallar: { bildirim: true, sesli: true }, anons: '{vakit} vakti çıkıyor, son {süre} dakika.' },
                    { esikDk: 12, siklikDk: 30, ses: 'melodi' },
                    { esikDk: 8, siklikDk: 30, kanallar: {} },
                    { esikDk: 4, siklikDk: 30, kanallar: {} },
                ],
            }),
        });

        const bildirimler = (Notifications.scheduleNotificationAsync as jest.Mock).mock.calls
            .map((c) => c[0])
            .filter((b) => b.identifier.includes('_vakit_aksam_'));

        const nazik = bildirimler.find((b) => dkSonEkiniAl(b.identifier) === 14)!;
        expect(nazik).toBeDefined();
        // 'alarm' sesi -> seviye 1 olmasina ragmen acil kanal
        expect(nazik.trigger.channelId).toBe('muhafiz_acil');
        // Faz 4 kancasi: kanallar/ses/TTS bayragi/anons metni veriye tasinmali
        expect(nazik.content.data.kanallar).toEqual({ bildirim: true, sesli: true });
        expect(nazik.content.data.bildirimSesi).toBe('alarm');
        expect(nazik.content.data.sesliAnons).toBe(true);
        expect(nazik.content.data.anonsMetni).toBe('{vakit} vakti çıkıyor, son {süre} dakika.');

        // 'melodi' sesli seviye 2 -> normal muhafiz kanali, TTS bayragi kapali
        const uyari = bildirimler.find((b) => dkSonEkiniAl(b.identifier) === 12)!;
        expect(uyari).toBeDefined();
        expect(uyari.trigger.channelId).toBe('muhafiz');
        expect(uyari.content.data.bildirimSesi).toBe('melodi');
        expect(uyari.content.data.sesliAnons).toBe(false);
    });

    test("yalniz SESLI kanal Faz 4'e kadar bildirim gibi davranir ama TTS bayragini tasir", async () => {
        await servis.yapilandirVePlanla({
            aktif: true,
            koordinatlar: { lat: 41.0, lng: 29.0 },
            matris: vakitBazliMatris([{ esikDk: 25, siklikDk: 15 }, { esikDk: 20, siklikDk: 10 }, { esikDk: 15, siklikDk: 5 }, { esikDk: 10, siklikDk: 2 }], {
                aksam: [
                    { esikDk: 20, siklikDk: 30, kanallar: { sesli: true }, anons: '{vakit} namazını kaçırma.' },
                    { esikDk: 12, siklikDk: 30, kanallar: {} },
                    { esikDk: 8, siklikDk: 30, kanallar: {} },
                    { esikDk: 4, siklikDk: 30, kanallar: {} },
                ],
            }),
        });

        const aksam = (Notifications.scheduleNotificationAsync as jest.Mock).mock.calls
            .map((c) => c[0])
            .filter((b) => b.identifier.includes('_vakit_aksam_'));

        // Bildirim YINE planlanir (Faz 4'te TTS eklenecek), bayrak veride
        expect(aksam.length).toBe(1);
        expect(aksam[0].content.data.kanallar).toEqual({ sesli: true });
        expect(aksam[0].content.data.sesliAnons).toBe(true);
    });
});

describe('ArkaplanMuhafizServisi - Gece yarisi: dun-yatsi gecisi', () => {
    let servis: ArkaplanMuhafizServisi;

    beforeEach(() => {
        jest.clearAllMocks();
        varsayilanMocklariSifirla();
        (ArkaplanMuhafizServisi as any).instance = undefined;
        servis = ArkaplanMuhafizServisi.getInstance();
    });

    afterEach(() => {
        // Ozel (fajr=gelecek) vakitleri kurdugumuz icin varsayilana don.
        varsayilanVakitleriKur();
    });

    test('imsak vaktinden ONCE iken dunun yatsisi DUN tarihine planlanir', async () => {
        // Su an imsaktan once: fajr = now + 30dk (gelecek). Boylece uretim
        // `simdi < bugunPrayerTimes.fajr` dalina girer ve dunun yatsisini
        // (cikis = bugunun fajr'i) DUN tarihiyle ekler.
        (PrayerTimes as jest.Mock).mockImplementation(() => {
            const now = new Date();
            return {
                // imsak henuz girmedi: fajr gelecekte.
                fajr: new Date(now.getTime() + 30 * 60 * 1000),
                sunrise: new Date(now.getTime() + 90 * 60 * 1000),
                dhuhr: new Date(now.getTime() + 5 * 60 * 60 * 1000),
                asr: new Date(now.getTime() + 8 * 60 * 60 * 1000),
                maghrib: new Date(now.getTime() + 11 * 60 * 60 * 1000),
                // dunun yatsisi (giris) gecmiste olmali ki pencere makul olsun.
                isha: new Date(now.getTime() - 2 * 60 * 60 * 1000),
            };
        });

        await servis.yapilandirVePlanla({
            aktif: true,
            koordinatlar: { lat: 41.0, lng: 29.0 },
            // fajr'a 30 dk var; bu pencerede en az birkac bildirim dussun diye genis esik.
            matris: STANDART_MATRIS,
        });

        const bildirimler = (Notifications.scheduleNotificationAsync as jest.Mock).mock.calls.map((c) => c[0]);
        const dun = dunuAl();

        // Dun-yatsi bildirimleri: hem data.tarih hem identifier DUN tarihini tasimali.
        const dunYatsiBildirimleri = bildirimler.filter(
            (b) => b.content.data.vakit === 'yatsi' && b.content.data.tarih === dun
        );
        expect(dunYatsiBildirimleri.length).toBeGreaterThan(0);
        for (const b of dunYatsiBildirimleri) {
            // ID, dun tarihini ve yatsi vaktini icermeli (yanlislikla bugune yazilirsa FAIL).
            expect(b.identifier).toContain(`muhafiz_${dun}_vakit_yatsi`);
            // Tetik zamani gelecekte (henuz girmemis fajr'a dogru) olmali.
            expect(new Date(b.trigger.date).getTime()).toBeGreaterThan(Date.now());
        }

        // Bugun tarihine yazilmis bir 'yatsi' bildirimi varsa bile, dun olani ayri
        // identifier tasidigi icin karismamali: en az bir dun-yatsi mutlaka var.
        const bugun = bugunuAl();
        const yanlisTarihliDunYatsi = bildirimler.filter(
            (b) => b.identifier.includes('_vakit_yatsi') && b.content.data.tarih === dun && b.identifier.includes(`muhafiz_${bugun}_`)
        );
        expect(yanlisTarihliDunYatsi.length).toBe(0);
    });

    /**
     * NÖBETÇİ — GECE SESSİZLİĞİ servis katmanında: servis ayarı DİSKTEN okuyup üreticiye
     * (`vakitTeslimAdaylari`) geçirmeli. Parametre düşerse saf testler yeşil kalır ama
     * telefon gece konuşur.
     */
    test('gece sessizliği açıkken dünün yatsısının gece uyarıları KURULMAZ', async () => {
        (PrayerTimes as jest.Mock).mockImplementation(() => {
            const now = new Date();
            return {
                fajr: new Date(now.getTime() + 30 * 60 * 1000),
                sunrise: new Date(now.getTime() + 90 * 60 * 1000),
                dhuhr: new Date(now.getTime() + 5 * 60 * 60 * 1000),
                asr: new Date(now.getTime() + 8 * 60 * 60 * 1000),
                maghrib: new Date(now.getTime() + 11 * 60 * 60 * 1000),
                isha: new Date(now.getTime() - 2 * 60 * 60 * 1000),
            };
        });
        const AsyncStorage = require('@react-native-async-storage/async-storage');
        (AsyncStorage.getItem as jest.Mock).mockImplementation(async (anahtar: string) =>
            anahtar === 'muhafiz_ayarlari'
                ? JSON.stringify({ geceSessizligi: { aktif: true, baslangicSaat: 23, baslangicDakika: 0 } })
                : null
        );
        try {
            await servis.yapilandirVePlanla({ aktif: true, koordinatlar: { lat: 41.0, lng: 29.0 }, matris: STANDART_MATRIS });
        } finally {
            (AsyncStorage.getItem as jest.Mock).mockResolvedValue(null);
        }
        const dunYatsi = (Notifications.scheduleNotificationAsync as jest.Mock).mock.calls
            .map((c) => c[0])
            .filter((b) => b.content.data.vakit === 'yatsi' && b.content.data.tarih === dunuAl());
        expect(dunYatsi).toHaveLength(0);
    });
});

describe('ArkaplanMuhafizServisi - Kullanici tetikli akislar (kildim/kilmadim)', () => {
    let servis: ArkaplanMuhafizServisi;
    const AsyncStorage = require('@react-native-async-storage/async-storage');

    beforeEach(() => {
        jest.clearAllMocks();
        varsayilanMocklariSifirla();
        varsayilanVakitleriKur();
        (ArkaplanMuhafizServisi as any).instance = undefined;
        servis = ArkaplanMuhafizServisi.getInstance();
    });

    afterEach(() => {
        varsayilanVakitleriKur();
    });

    test('vakitBildirimleriniIptalEt: o vaktin bildirimlerini iptal eder ve kilinani BUGUN tarihine yazar', async () => {
        // Once muhafizi yapilandir ki this.ayarlar dolsun (vakitIcinDogruTarihiAl
        // ayarsizken bugunuAl() doner; aksam zaten her durumda bugun).
        await servis.yapilandirVePlanla({
            aktif: true,
            koordinatlar: { lat: 41.0, lng: 29.0 },
            matris: STANDART_MATRIS,
        });

        // Planlanmis 2 aksam + 1 alakasiz bildirim simule et.
        // Servis yalniz bugun/dun tarihli ID'leri eslestirdiginden tarih sabit
        // yazilamaz (testi yazildigi gunden sonra patlatir) — bugunuAl() kullan.
        const bugunTarihi = bugunuAl();
        (Notifications.getAllScheduledNotificationsAsync as jest.Mock).mockResolvedValue([
            { identifier: `muhafiz_${bugunTarihi}_vakit_aksam_seviye_2_dk_20` },
            { identifier: `muhafiz_${bugunTarihi}_vakit_aksam_seviye_4_dk_10` },
            { identifier: `muhafiz_${bugunTarihi}_vakit_ogle_seviye_1_dk_25` },
        ]);
        // setItem cagrisini gozlemlemek icin temizle (yapilandir asamasindaki cagrilar sayilmasin).
        (AsyncStorage.setItem as jest.Mock).mockClear();
        (Notifications.cancelScheduledNotificationAsync as jest.Mock).mockClear();
        // kilinan listesi bos baslasin.
        (AsyncStorage.getItem as jest.Mock).mockResolvedValue(null);

        await servis.vakitBildirimleriniIptalEt('aksam');

        // Yalniz 'aksam' bildirimleri iptal edilmeli, 'ogle' korunmali.
        const iptalEdilenler = (Notifications.cancelScheduledNotificationAsync as jest.Mock).mock.calls.map(
            (c) => c[0]
        );
        expect(iptalEdilenler).toContain(`muhafiz_${bugunTarihi}_vakit_aksam_seviye_2_dk_20`);
        expect(iptalEdilenler).toContain(`muhafiz_${bugunTarihi}_vakit_aksam_seviye_4_dk_10`);
        expect(iptalEdilenler).not.toContain(`muhafiz_${bugunTarihi}_vakit_ogle_seviye_1_dk_25`);

        // Kilinan 'aksam', BUGUN tarihli anahtara yazilmali (gece-yarisi disindaki vakit).
        const bugun = bugunuAl();
        const beklenenAnahtar = `muhafiz_ayarlari_kilinan_${bugun}`;
        const setItemCagrilari = (AsyncStorage.setItem as jest.Mock).mock.calls;
        const kayit = setItemCagrilari.find((c: any[]) => c[0] === beklenenAnahtar);
        expect(kayit).toBeDefined();
        expect(JSON.parse(kayit![1])).toContain('aksam');
    });

    test('ayni anda isaretlenen iki vaktin IKISI de kaydedilir (kayip yazma yok)', async () => {
        const bugun = bugunuAl();
        const kilinanAnahtar = `muhafiz_ayarlari_kilinan_${bugun}`;
        const depo: Record<string, string> = { [kilinanAnahtar]: JSON.stringify(['imsak']) };
        (AsyncStorage.getItem as jest.Mock).mockImplementation((key: string) => Promise.resolve(depo[key] ?? null));
        (AsyncStorage.setItem as jest.Mock).mockImplementation((key: string, deger: string) => {
            depo[key] = deger;
            return Promise.resolve(null);
        });

        await Promise.all([
            servis.vakitBildirimleriniIptalEt('ogle', bugun),
            servis.vakitBildirimleriniIptalEt('ikindi', bugun),
            servis.vakitKilindisiniGeriAl('imsak', bugun),
        ]);

        expect(JSON.parse(depo[kilinanAnahtar]).sort()).toEqual(['ikindi', 'ogle']);
    });

    describe('ust uste binen turlar', () => {
        const AYAR = { koordinatlar: { lat: 41.0, lng: 29.0 }, matris: STANDART_MATRIS };
        /** Durum tutan sahte plan ve depo: gercek cihazda ne kaldigi olculur. */
        const cihazKur = () => {
            const kurulu = new Set<string>();
            const depo: Record<string, string> = {};
            (Notifications.scheduleNotificationAsync as jest.Mock).mockImplementation(async (i: { identifier: string }) => {
                kurulu.add(i.identifier);
                return i.identifier;
            });
            (Notifications.cancelScheduledNotificationAsync as jest.Mock).mockImplementation(async (id: string) => {
                kurulu.delete(id);
            });
            (Notifications.getAllScheduledNotificationsAsync as jest.Mock).mockImplementation(async () =>
                [...kurulu].map((identifier) => ({ identifier }))
            );
            (AsyncStorage.getItem as jest.Mock).mockImplementation(async (k: string) => depo[k] ?? null);
            (AsyncStorage.setItem as jest.Mock).mockImplementation(async (k: string, v: string) => {
                depo[k] = v;
            });
            return kurulu;
        };
        afterEach(() => {
            (Notifications.scheduleNotificationAsync as jest.Mock).mockReset().mockResolvedValue('id');
            (Notifications.cancelScheduledNotificationAsync as jest.Mock).mockReset().mockResolvedValue(undefined);
            (Notifications.getAllScheduledNotificationsAsync as jest.Mock).mockReset().mockResolvedValue([]);
        });

        test('suren tur, ardindan kapatilan muhafizi geri kuramaz', async () => {
            const kurulu = cihazKur();
            await Promise.all([
                servis.yapilandirVePlanla({ ...AYAR, aktif: true }),
                servis.yapilandirVePlanla({ ...AYAR, aktif: false }),
                servis.yenidenPlanla(),
            ]);
            expect([...kurulu]).toEqual([]);
        });

        test('tur surerken kilinan vaktin uyarisi kalmaz', async () => {
            const kurulu = cihazKur();
            const tur = servis.yapilandirVePlanla({ ...AYAR, aktif: true });
            while (kurulu.size === 0) await Promise.resolve();
            await Promise.all([tur, servis.vakitBildirimleriniIptalEt('aksam', bugunuAl())]);
            expect([...kurulu].filter((id) => id.includes('_vakit_aksam'))).toEqual([]);
        });
    });

    test('vakitKilindisiniGeriAl: kilinan listesinden cikarir ve bildirimleri YENIDEN planlar', async () => {
        // this.ayarlar dolsun ki geri-alma sonrasi yeniden planlama tetiklensin.
        await servis.yapilandirVePlanla({
            aktif: true,
            koordinatlar: { lat: 41.0, lng: 29.0 },
            matris: STANDART_MATRIS,
        });

        const bugun = bugunuAl();
        const kilinanAnahtar = `muhafiz_ayarlari_kilinan_${bugun}`;

        // STATEFUL mock: geri-alma once `['aksam']` okur, sonra `[]` yazar; YENIDEN
        // planlama sirasinda ayni anahtari tekrar OKUYUNCA artik bos donmeli ki
        // 'aksam' tekrar planlanabilsin. Statik mock bunu yakalamaz; depo simule et.
        const depo: Record<string, string> = { [kilinanAnahtar]: JSON.stringify(['aksam']) };
        (AsyncStorage.getItem as jest.Mock).mockImplementation((key: string) =>
            Promise.resolve(key in depo ? depo[key] : null)
        );
        (AsyncStorage.setItem as jest.Mock).mockImplementation((key: string, deger: string) => {
            depo[key] = deger;
            return Promise.resolve(null);
        });
        (Notifications.scheduleNotificationAsync as jest.Mock).mockClear();

        await servis.vakitKilindisiniGeriAl('aksam');

        // 1) 'aksam' kilinan listesinden cikarilmali (bos diziyle setItem).
        const setItemCagrilari = (AsyncStorage.setItem as jest.Mock).mock.calls;
        const geriAlmaKaydi = setItemCagrilari.find((c: any[]) => c[0] === kilinanAnahtar);
        expect(geriAlmaKaydi).toBeDefined();
        expect(JSON.parse(geriAlmaKaydi![1])).not.toContain('aksam');

        // 2) Geri alma yeniden planlama tetikledigi icin (kilinan artik bos),
        //    aksam bildirimleri TEKRAR planlanmali (>0).
        const yenidenPlanlanan = (Notifications.scheduleNotificationAsync as jest.Mock).mock.calls.filter(
            (c) => c[0].identifier?.includes('_vakit_aksam')
        ).length;
        expect(yenidenPlanlanan).toBeGreaterThan(0);
    });

    describe('NOBETCI: kilinmislik GOSTERILEN gunun (namaz gunu) tarihine yazilir', () => {
        /** Bellek-ici depo: okuma/yazma ayni anahtar uzayini gorsun. */
        const depoKur = (baslangic: Record<string, string> = {}) => {
            const depo: Record<string, string> = { ...baslangic };
            (AsyncStorage.getItem as jest.Mock).mockImplementation((key: string) =>
                Promise.resolve(key in depo ? depo[key] : null)
            );
            (AsyncStorage.setItem as jest.Mock).mockImplementation((key: string, deger: string) => {
                depo[key] = deger;
                return Promise.resolve(null);
            });
            return depo;
        };
        const anahtar = (tarih: string) => `muhafiz_ayarlari_kilinan_${tarih}`;

        beforeEach(async () => {
            await servis.yapilandirVePlanla({
                aktif: true,
                koordinatlar: { lat: 41.0, lng: 29.0 },
                matris: STANDART_MATRIS,
            });
            (Notifications.cancelScheduledNotificationAsync as jest.Mock).mockClear();
        });

        test('gecmis bir gunu isaretlemek BUGUNUN kilinmisligini yazmaz, bugunun uyarilarini iptal etmez', async () => {
            const bugun = bugunuAl();
            const ikiGunOnce = gunEkle(bugun, -2);
            (Notifications.getAllScheduledNotificationsAsync as jest.Mock).mockResolvedValue([
                { identifier: `muhafiz_${bugun}_vakit_ogle_seviye_2_dk_20` },
            ]);
            const depo = depoKur();

            await servis.vakitBildirimleriniIptalEt('ogle', ikiGunOnce);

            expect(JSON.parse(depo[anahtar(ikiGunOnce)])).toEqual(['ogle']);
            expect(depo[anahtar(bugun)]).toBeUndefined();
            expect(Notifications.cancelScheduledNotificationAsync).not.toHaveBeenCalledWith(
                `muhafiz_${bugun}_vakit_ogle_seviye_2_dk_20`
            );
        });

        test('gece yarisi dali: aktif gun DUN iken yatsi DUNE yazilir ve dunun yatsi uyarisi iptal edilir', async () => {
            const dun = dunuAl();
            (Notifications.getAllScheduledNotificationsAsync as jest.Mock).mockResolvedValue([
                { identifier: `muhafiz_${dun}_vakit_yatsi_seviye_4_dk_3` },
            ]);
            const depo = depoKur();

            await servis.vakitBildirimleriniIptalEt('yatsi', dun);

            expect(JSON.parse(depo[anahtar(dun)])).toEqual(['yatsi']);
            expect(depo[anahtar(bugunuAl())]).toBeUndefined();
            expect(Notifications.cancelScheduledNotificationAsync).toHaveBeenCalledWith(
                `muhafiz_${dun}_vakit_yatsi_seviye_4_dk_3`
            );
        });

        test('gecmis gunu GERI ALMAK bugunun kilinmisligini silmez', async () => {
            const bugun = bugunuAl();
            const dun = dunuAl();
            const depo = depoKur({
                [anahtar(bugun)]: JSON.stringify(['ogle']),
                [anahtar(dun)]: JSON.stringify(['ogle']),
            });

            await servis.vakitKilindisiniGeriAl('ogle', dun);

            expect(JSON.parse(depo[anahtar(dun)])).toEqual([]);
            expect(JSON.parse(depo[anahtar(bugun)])).toEqual(['ogle']);
        });
    });
});

// ============================================================
// FAZ 4 — Sesli anons (native TTS) baglantisi
//
// Native taraf Foreground Service KULLANMAZ: exact alarm -> BroadcastReceiver
// -> goAsync() penceresinde konusma. Buradaki testler JS tarafinin sozlesmesini
// dogrular: dogru modlarda planlanir, metin COZULMUS gider, iptal zinciri
// bildirimle simetriktir.
// ============================================================
describe('ArkaplanMuhafizServisi - Faz 4 sesli anons kancasi', () => {
    let servis: ArkaplanMuhafizServisi;

    beforeEach(() => {
        jest.clearAllMocks();
        varsayilanMocklariSifirla();
        varsayilanVakitleriKur();
        (ArkaplanMuhafizServisi as unknown as { instance?: ArkaplanMuhafizServisi }).instance = undefined;
        servis = ArkaplanMuhafizServisi.getInstance();
    });

    afterEach(() => {
        varsayilanVakitleriKur();
    });

    /** Aksam vaktinde tek tetikli (esik=20, siklik pencereden buyuk) bir seviye kurar. */
    const aksamTekSeviye = (t: SeviyeTanimi): MuhafizMatrisi =>
        vakitBazliMatris(
            [{ esikDk: 25, siklikDk: 15 }, { esikDk: 20, siklikDk: 10 }, { esikDk: 15, siklikDk: 5 }, { esikDk: 10, siklikDk: 2 }],
            {
                aksam: [
                    t,
                    { esikDk: 12, siklikDk: 30, kanallar: {} },
                    { esikDk: 8, siklikDk: 30, kanallar: {} },
                    { esikDk: 4, siklikDk: 30, kanallar: {} },
                ],
            }
        );

    test("bildirim+sesli -> anons bildirimle AYNI id ve AYNI zamana planlanir, metin cozulmus gider", async () => {
        await servis.yapilandirVePlanla({
            aktif: true,
            koordinatlar: { lat: 41.0, lng: 29.0 },
            matris: aksamTekSeviye({
                esikDk: 20,
                siklikDk: 30,
                kanallar: { bildirim: true, sesli: true },
                anons: '{vakit} vakti çıkıyor, son {süre} dakika.',
            }),
        });

        const aksamBildirimi = (Notifications.scheduleNotificationAsync as jest.Mock).mock.calls
            .map((c) => c[0])
            .find((b) => b.identifier.includes('_vakit_aksam_'));
        expect(aksamBildirimi).toBeDefined();

        // Yalniz aksam icin anons planlanmali (diger vakitler gecmiste).
        expect(mockPlanlaAnons).toHaveBeenCalledTimes(1);
        const [anonsId, anonsZamanMs, anonsMetni] = mockPlanlaAnons.mock.calls[0];

        // 1) id bildirim id'siyle AYNI -> iptal zinciri simetrik
        expect(anonsId).toBe(aksamBildirimi.identifier);
        // 2) zaman bildirimin tetik zamaniyla AYNI
        expect(anonsZamanMs).toBe(aksamBildirimi.trigger.date.getTime());
        // 3) {vakit}/{süre} COZULMUS gitmeli (native'e ham sablon gonderilmez)
        expect(anonsMetni).toBe('Akşam vakti çıkıyor, son 20 dakika.');
        expect(anonsMetni).not.toContain('{vakit}');
        expect(anonsMetni).not.toContain('{süre}');
    });

    test('yalniz SESLI kanal da anons planlar (bildirim ayrica cikmaya devam eder)', async () => {
        await servis.yapilandirVePlanla({
            aktif: true,
            koordinatlar: { lat: 41.0, lng: 29.0 },
            matris: aksamTekSeviye({
                esikDk: 20,
                siklikDk: 30,
                kanallar: { sesli: true },
                anons: '{vakit} namazını kaçırma, {süre} dakika kaldı.',
            }),
        });

        expect(mockPlanlaAnons).toHaveBeenCalledTimes(1);
        expect(mockPlanlaAnons.mock.calls[0][2]).toBe('Akşam namazını kaçırma, 20 dakika kaldı.');
    });

    test('yalniz BILDIRIM kanali acikken HIC anons planlanmaz', async () => {
        await servis.yapilandirVePlanla({
            aktif: true,
            koordinatlar: { lat: 41.0, lng: 29.0 },
            matris: STANDART_MATRIS,
        });

        // Bildirimler planlandi ama TTS'e hic gidilmedi.
        expect((Notifications.scheduleNotificationAsync as jest.Mock).mock.calls.length).toBeGreaterThan(0);
        expect(mockPlanlaAnons).not.toHaveBeenCalled();
    });

    test('sesli kanal acik ama anons metni BOS -> anons planlanmaz (bildirim yine cikar)', async () => {
        await servis.yapilandirVePlanla({
            aktif: true,
            koordinatlar: { lat: 41.0, lng: 29.0 },
            matris: aksamTekSeviye({ esikDk: 20, siklikDk: 30, kanallar: { bildirim: true, sesli: true }, anons: '   ' }),
        });

        const aksamBildirimleri = (Notifications.scheduleNotificationAsync as jest.Mock).mock.calls
            .map((c) => c[0])
            .filter((b) => b.identifier.includes('_vakit_aksam_'));
        expect(aksamBildirimleri.length).toBe(1);
        expect(mockPlanlaAnons).not.toHaveBeenCalled();
    });

    test('yeniden planlama oncesi TUM anonslar iptal edilir (bayat alarm kalmaz)', async () => {
        await servis.yapilandirVePlanla({
            aktif: true,
            koordinatlar: { lat: 41.0, lng: 29.0 },
            matris: aksamTekSeviye({ esikDk: 20, siklikDk: 30, kanallar: { bildirim: true, sesli: true }, anons: '{vakit} vakti.' }),
        });

        // Temizlik planlamadan ONCE calismali; aksi halde yeni kurulan alarm silinir.
        expect(mockIptalEtTumAnonslar).toHaveBeenCalled();
        const temizlemeSirasi = mockIptalEtTumAnonslar.mock.invocationCallOrder[0];
        const planlamaSirasi = mockPlanlaAnons.mock.invocationCallOrder[0];
        expect(temizlemeSirasi).toBeLessThan(planlamaSirasi);
    });

    test('aktif:false iken anonslar da temizlenir ve hicbiri planlanmaz', async () => {
        await servis.yapilandirVePlanla({
            aktif: false,
            koordinatlar: { lat: 41.0, lng: 29.0 },
            matris: aksamTekSeviye({ esikDk: 20, siklikDk: 30, kanallar: { bildirim: true, sesli: true }, anons: '{vakit} vakti.' }),
        });

        expect(mockIptalEtTumAnonslar).toHaveBeenCalled();
        expect(mockPlanlaAnons).not.toHaveBeenCalled();
    });

    test('vakitBildirimleriniIptalEt: o vaktin anonslari da AYNI id ile iptal edilir', async () => {
        const bugunTarihi = bugunuAl();
        (Notifications.getAllScheduledNotificationsAsync as jest.Mock).mockResolvedValue([
            { identifier: `muhafiz_${bugunTarihi}_vakit_aksam_seviye_1_dk_20` },
            { identifier: `muhafiz_${bugunTarihi}_vakit_aksam_seviye_4_dk_10` },
            { identifier: `muhafiz_${bugunTarihi}_vakit_ogle_seviye_1_dk_25` },
        ]);
        mockIptalEtAnons.mockClear();

        await servis.vakitBildirimleriniIptalEt('aksam');

        const iptalEdilenAnonslar = mockIptalEtAnons.mock.calls.map((c) => c[0]);
        expect(iptalEdilenAnonslar).toContain(`muhafiz_${bugunTarihi}_vakit_aksam_seviye_1_dk_20`);
        expect(iptalEdilenAnonslar).toContain(`muhafiz_${bugunTarihi}_vakit_aksam_seviye_4_dk_10`);
        // Baska vaktin anonsu susturulmamali
        expect(iptalEdilenAnonslar).not.toContain(`muhafiz_${bugunTarihi}_vakit_ogle_seviye_1_dk_25`);
    });
});

/**
 * SES SECIMI — kanal id artik SESIN FONKSIYONU.
 *
 * Bu blok mimarinin iki kritik sozunu bekcilendirir:
 *  1. Planlamadan ONCE kanallar hazirlanir (yoksa Android 8+ bildirimi hic gostermez).
 *  2. Planlanan bildirimin `channelId`'si hucrenin sectigi sesten TURETILIR — elle
 *     yazilmis/bayat bir id kalirsa kullanici SESSIZCE yanlis sesi duyar.
 */
describe('ArkaplanMuhafizServisi — bildirim sesi ve kanal secimi', () => {
    const OZEL_SES = 'content://media/internal/audio/media/42';
    let servis: ArkaplanMuhafizServisi;

    beforeEach(() => {
        jest.clearAllMocks();
        varsayilanVakitleriKur();
        servis = ArkaplanMuhafizServisi.getInstance();
    });

    const planla = async (ses: string, acilKanal?: boolean) =>
        servis.yapilandirVePlanla({
            aktif: true,
            koordinatlar: { lat: 41.0, lng: 29.0 },
            matris: vakitBazliMatris(
                [
                    { esikDk: 25, siklikDk: 15 },
                    { esikDk: 20, siklikDk: 10 },
                    { esikDk: 15, siklikDk: 5 },
                    { esikDk: 10, siklikDk: 2 },
                ],
                {
                    aksam: [
                        // 14 dk: acil kanal yalnız son 15 dk'da kullanılabilir (issue #274).
                        { esikDk: 14, siklikDk: 30, ses, acilKanal },
                        { esikDk: 12, siklikDk: 30, kanallar: {} },
                        { esikDk: 8, siklikDk: 30, kanallar: {} },
                        { esikDk: 4, siklikDk: 30, kanallar: {} },
                    ],
                }
            ),
        });

    const aksamBildirimleri = () =>
        (Notifications.scheduleNotificationAsync as jest.Mock).mock.calls
            .map((c) => c[0])
            .filter((b) => b.identifier.includes('_vakit_aksam_'));

    test('L7: bildirim KATEGORİLERİ planlamadan ÖNCE kaydedilir (eski ertele kategorileri yalnız Kıldım ile yeniden tanımlanır), süreçte BİR kez', async () => {
        (ArkaplanMuhafizServisi as unknown as { instance?: unknown }).instance = undefined;
        servis = ArkaplanMuhafizServisi.getInstance();
        await planla(OZEL_SES);

        const kategoriCagrilari = Notifications.setNotificationCategoryAsync as jest.Mock;
        expect(kategoriCagrilari.mock.calls.map((c) => c[0])).toEqual(
            expect.arrayContaining(['muhafiz_category', 'muhafiz_ertele1_category', 'muhafiz_ertele2_category'])
        );
        const ilkPlanlama = (Notifications.scheduleNotificationAsync as jest.Mock).mock.invocationCallOrder[0];
        expect(Math.max(...kategoriCagrilari.mock.invocationCallOrder)).toBeLessThan(ilkPlanlama);

        kategoriCagrilari.mockClear();
        await planla(OZEL_SES);
        expect(kategoriCagrilari).not.toHaveBeenCalled();
    });

    test('kanallar planlamadan ÖNCE hazırlanır (var olmayan kanala bildirim gitmez)', async () => {
        await planla(OZEL_SES);

        expect(mockKanallariHazirla).toHaveBeenCalledTimes(1);
        // Sıra kanıtı: hazırlama çağrısının invocation order'ı ilk planlamadan küçük.
        const hazirlamaSirasi = mockKanallariHazirla.mock.invocationCallOrder[0];
        const ilkPlanlamaSirasi = (Notifications.scheduleNotificationAsync as jest.Mock)
            .mock.invocationCallOrder[0];
        expect(hazirlamaSirasi).toBeLessThan(ilkPlanlamaSirasi);
    });

    test('ÖZEL ses seçilince kanal id ses hash\'inden türetilir (taban kanal DEĞİL)', async () => {
        await planla(OZEL_SES);

        const bildirim = aksamBildirimleri().find((b) => dkSonEkiniAl(b.identifier) === 14)!;
        expect(bildirim).toBeDefined();
        expect(bildirim.trigger.channelId).toBe(muhafizKanalIdOlustur(OZEL_SES, false));
        expect(bildirim.trigger.channelId).not.toBe('muhafiz');
    });

    test('VARSAYILAN ses taban kanalda kalır (mevcut kurulumlarla birebir uyum)', async () => {
        await planla(VARSAYILAN_SES);

        const bildirim = aksamBildirimleri().find((b) => dkSonEkiniAl(b.identifier) === 14)!;
        expect(bildirim.trigger.channelId).toBe('muhafiz');
    });

    /**
     * FAZ 6 — titreşim kanalı açık bir adım TABAN kanalda KALAMAZ: taban kanalın
     * titreşimi mevcut cihazlarda zaten kurulu ve sonradan değiştirilemez.
     */
    test('TİTREŞİM açıkken kanal id değişir (varsayılan ses bile taban kanaldan çıkar)', async () => {
        await servis.yapilandirVePlanla({
            aktif: true,
            koordinatlar: { lat: 41.0, lng: 29.0 },
            matris: vakitBazliMatris([{ esikDk: 25, siklikDk: 15 }], {
                aksam: [
                    {
                        esikDk: 20,
                        siklikDk: 30,
                        kanallar: { bildirim: true, titresim: true },
                    },
                    { esikDk: 12, siklikDk: 30, kanallar: {} },
                    { esikDk: 8, siklikDk: 30, kanallar: {} },
                    { esikDk: 4, siklikDk: 30, kanallar: {} },
                ],
            }),
        });

        const bildirim = aksamBildirimleri().find((b) => dkSonEkiniAl(b.identifier) === 20)!;
        expect(bildirim).toBeDefined();
        expect(bildirim.trigger.channelId).toBe(
            muhafizKanalIdOlustur(VARSAYILAN_SES, false, true)
        );
        expect(bildirim.trigger.channelId).not.toBe('muhafiz');
        // Android 8 ONCESI icin bildirimin kendi deseni de tasinir (8+'ta kanal kazanir).
        expect(bildirim.content.vibrate).toEqual(TITRESIM_DESENI);
    });

    test('titreşim KAPALIYKEN bildirim kendi desenini TAŞIMAZ (davranış birebir eski)', async () => {
        await planla(VARSAYILAN_SES);

        const bildirim = aksamBildirimleri().find((b) => dkSonEkiniAl(b.identifier) === 14)!;
        expect(bildirim.content.vibrate).toBeUndefined();
    });

    test('acilKanal bayrağı SESİ değiştirmeden aciliyeti yükseltir', async () => {
        await planla(OZEL_SES, true);

        const bildirim = aksamBildirimleri().find((b) => dkSonEkiniAl(b.identifier) === 14)!;
        // Aynı ses hash'i, acil taban → ses ile önem BAĞIMSIZ eksenler.
        expect(bildirim.trigger.channelId).toBe(muhafizKanalIdOlustur(OZEL_SES, true));
    });

    test('muhafız kapalıyken kanal OLUŞTURULMAZ ama ÖKSÜZ kanallar toplanır', async () => {
        // Kanal GC yalnız `hazirla(matris)` yolunda çalışsaydı, muhafızı kapatan
        // kullanıcının özel sesli kanalları bildirim ayarlarında SONSUZA KADAR
        // öksüz kalırdı. Matrissiz çağrı = "hiçbir kanal gerekmiyor" → hepsi toplanır.
        await servis.yapilandirVePlanla({
            aktif: false,
            koordinatlar: { lat: 41.0, lng: 29.0 },
            matris: vakitBazliMatris([{ esikDk: 25, siklikDk: 15 }], {}),
        });

        expect(mockKanallariHazirla).toHaveBeenCalledWith();
    });
});

// ── Faz 1: GİRİŞ yönü (pencere uzunluğu + olcuDk) ────────────────────────────
//
// Varsayılan takvim mock'unda akşam vakti TAM ŞU AN girer (maghrib = now) ve
// 30 dk sonra çıkar (isha = now + 30 dk) → pencere uzunluğu 30 dk, ölçü ise
// "girişten geçen dakika"dır. Bu fikstür giriş yönünü deterministik yapar:
// tarama 1'den başlar (olcuDk = 0 → max(0,1)), duvar saati kayması etkilemez.
describe('ArkaplanMuhafizServisi — giriş yönü (Faz 1)', () => {
    let servis: ArkaplanMuhafizServisi;

    beforeEach(() => {
        jest.clearAllMocks();
        varsayilanMocklariSifirla();
        varsayilanVakitleriKur();
        (ArkaplanMuhafizServisi as unknown as { instance?: ArkaplanMuhafizServisi }).instance = undefined;
        servis = ArkaplanMuhafizServisi.getInstance();
        mockKanallariHazirla.mockImplementation((m?: MuhafizMatrisi) => m);
    });

    afterEach(() => {
        varsayilanVakitleriKur();
    });

    /**
     * Akşam giriş yönlü: tek açık adım (nazik, girişten 5 dk sonra, her 10 dk).
     * Giriş yönünde eşik sırası ARTAN olmalı → kapalı adımlar 5'in üstünde.
     */
    const aksamGirisMatrisi = (t: Partial<SeviyeTanimi> = {}): MuhafizMatrisi => {
        const matris = vakitBazliMatris(
            [{ esikDk: 25, siklikDk: 15 }, { esikDk: 20, siklikDk: 10 }, { esikDk: 15, siklikDk: 5 }, { esikDk: 10, siklikDk: 2 }],
            {
                aksam: [
                    { esikDk: 5, siklikDk: 10, ...t },
                    { esikDk: 10, siklikDk: 30, kanallar: {} },
                    { esikDk: 15, siklikDk: 30, kanallar: {} },
                    { esikDk: 20, siklikDk: 30, kanallar: {} },
                ],
            }
        );
        matris.aksam.yon = 'girisindenItibaren';
        return matris;
    };

    const aksamBildirimleri = () =>
        (Notifications.scheduleNotificationAsync as jest.Mock).mock.calls
            .map((c) => c[0])
            .filter((b) => b.identifier.includes('_vakit_aksam_'));

    test('uyarılar GİRİŞTEN itibaren ölçülür: 5/15/25. dakikalarda planlanır', async () => {
        // Çıkış yönünde AYNI ayar (eşik 5, her 10 dk) yalnız "5 dk kala" tek bir
        // uyarı üretirdi. Giriş yönünde pencere sonuna kadar sürer.
        await servis.yapilandirVePlanla({
            aktif: true,
            koordinatlar: { lat: 41.0, lng: 29.0 },
            matris: aksamGirisMatrisi(),
        });

        // kalanDk = pencere - olcuDk → 25, 15, 5
        const dakikalar = aksamBildirimleri().map((b) => dkSonEkiniAl(b.identifier)).sort((a, b) => b - a);
        expect(dakikalar).toEqual([25, 15, 5]);
    });

    test('pencere uzunluğu GEÇİLMEZSE giriş yönü hiç planlanmaz (sessizce yanlış dakika yerine hiç)', async () => {
        // Nöbetçi: servis `pencereUzunluguDkHesapla(giris, cikis)` sonucunu plan
        // üreticisine geçirmeyi bırakırsa motor boş plan döndürür ve bu test,
        // "5/15/25" testiyle birlikte regresyonu iki yönden kıstırır.
        await servis.yapilandirVePlanla({
            aktif: true,
            koordinatlar: { lat: 41.0, lng: 29.0 },
            matris: aksamGirisMatrisi(),
        });
        expect(aksamBildirimleri().length).toBeGreaterThan(0);
    });

    test('başlık ve gövde GİRİŞ dilindedir ("çıkıyor" demez)', async () => {
        await servis.yapilandirVePlanla({
            aktif: true,
            koordinatlar: { lat: 41.0, lng: 29.0 },
            matris: aksamGirisMatrisi(),
        });

        for (const bildirim of aksamBildirimleri()) {
            expect(bildirim.content.title).toMatch(/dk oldu/u);
            expect(bildirim.content.title).not.toMatch(/ÇIKIYOR|kaçıyor|daralıyor/u);
        }
        // İlk uyarı girişin 5. dakikasında → başlık "5 dk oldu" demeli,
        // "25 dk" (kalan) DEĞİL.
        const ilk = aksamBildirimleri().find((b) => dkSonEkiniAl(b.identifier) === 25);
        expect(ilk.content.title).toContain('5 dk oldu');
    });

    test('DEVİR NOTU: anons metnindeki {süre} olcuDk ile çözülür (kalanDk DEĞİL)', async () => {
        // Bug: `anonsMetniniCoz(uyari.anonsMetni, vakit, uyari.kalanDk)` çağrısı
        // çıkış yönünde zararsızdı (olcuDk === kalanDk) ama giriş yönünde vakit
        // yeni girmişken "üzerinden 25 dakika geçti" okunurdu. Parametre
        // opsiyonel varsayılanlı olduğu için typecheck bunu YAKALAMAZ.
        await servis.yapilandirVePlanla({
            aktif: true,
            koordinatlar: { lat: 41.0, lng: 29.0 },
            // TEK tetik (sıklık pencereden büyük) → ölçü kümesi {5}, kalan
            // kümesi {25}: ikisi ASİMETRİK olmalı, yoksa yanlış argüman testten
            // kaçar (5/15/25 kümesi kendi aynasıdır).
            matris: aksamGirisMatrisi({
                siklikDk: 30,
                kanallar: { bildirim: true, sesli: true },
                anons: '{vakit} vakti girdi, {süre} dakika geçti.',
            }),
        });

        const metinler = mockPlanlaAnons.mock.calls.map((c) => c[2]);
        expect(metinler).toEqual(['Akşam vakti girdi, 5 dakika geçti.']);
    });

    test('REGRESYON: yön alanı olmayan matris çıkış yönünde birebir aynı kalır', async () => {
        const matris = aksamGirisMatrisi();
        delete matris.aksam.yon;
        // Çıkış yönünde eşik sırası AZALAN olmalı → giriş fikstürünü ters çevir.
        matris.aksam.seviyeler = [...matris.aksam.seviyeler].reverse().map((s, i) => ({
            ...s,
            kademe: SEVIYE_KADEMELERI[i],
        }));
        // Yalnız nazik (eşik 20) açık; siklik 30 > pencere → tek tetik.
        matris.aksam.seviyeler[0] = { ...matris.aksam.seviyeler[0], kanallar: { bildirim: true }, siklik: { herDk: 30 } };
        for (let i = 1; i < 4; i++) matris.aksam.seviyeler[i] = { ...matris.aksam.seviyeler[i], kanallar: {} };

        await servis.yapilandirVePlanla({
            aktif: true,
            koordinatlar: { lat: 41.0, lng: 29.0 },
            matris,
        });

        const bildirimler = aksamBildirimleri();
        expect(bildirimler.map((b) => dkSonEkiniAl(b.identifier))).toEqual([20]);
        expect(bildirimler[0].content.title).toContain('Akşam · 20 dk');
    });
});

/**
 * ERTELE YOK (sahip kararı 2026-10-19, eski #289). Güncelleme ÖNCESİ kurulmuş `_ertele`
 * kopyaları bir sonraki planlama turunda silinir (göç) ve hiçbir uyarıyı SUSTURMAZ.
 */
describe('ArkaplanMuhafizServisi — eski Ertele artıkları (göç)', () => {
    let servis: ArkaplanMuhafizServisi;
    const bugun = bugunuAl();

    beforeEach(() => {
        jest.clearAllMocks();
        varsayilanMocklariSifirla();
        varsayilanVakitleriKur();
        (ArkaplanMuhafizServisi as unknown as { instance?: unknown }).instance = undefined;
        servis = ArkaplanMuhafizServisi.getInstance();
    });

    const iptaller = () => (Notifications.cancelScheduledNotificationAsync as jest.Mock).mock.calls.map((c) => c[0]);
    const planlananlar = () => (Notifications.scheduleNotificationAsync as jest.Mock).mock.calls.map((c) => c[0]);

    test('muhafız AÇIKKEN yeniden planlama eski _ertele kopyasını SİLER, YATIŞ bildirimine dokunmaz', async () => {
        (Notifications.getAllScheduledNotificationsAsync as jest.Mock).mockResolvedValue([
            { identifier: `muhafiz_${bugun}_vakit_aksam_seviye_2_dk_20` },
            { identifier: `muhafiz_${bugun}_vakit_aksam_ertele`, content: { data: { ertelemeHedefMs: Date.now() + 10 * 60000 } } },
            { identifier: `muhafiz_${bugun}_vakit_yatsi_yatis` },
        ]);
        await servis.yapilandirVePlanla({ aktif: true, koordinatlar: { lat: 41, lng: 29 }, matris: STANDART_MATRIS });
        expect(iptaller()).toEqual([
            `muhafiz_${bugun}_vakit_aksam_seviye_2_dk_20`,
            `muhafiz_${bugun}_vakit_aksam_ertele`,
        ]);
    });

    test('eski _ertele kopyası uyarıları SUSTURMAZ (aralık yine planlanır)', async () => {
        const hedef = Date.now() + 12 * 60000;
        (Notifications.getAllScheduledNotificationsAsync as jest.Mock).mockResolvedValue([
            { identifier: `muhafiz_${bugun}_vakit_aksam_ertele`, content: { data: { ertelemeHedefMs: hedef } } },
        ]);
        await servis.yapilandirVePlanla({ aktif: true, koordinatlar: { lat: 41, lng: 29 }, matris: STANDART_MATRIS });
        const zamanlar = planlananlar().map((p) => (p.trigger.date as Date).getTime());
        expect(zamanlar.some((z) => z < hedef)).toBe(true);
    });

    test('muhafız KAPATILINCA eski _ertele kopyası silinir, yatış bildirimi KORUNUR', async () => {
        (Notifications.getAllScheduledNotificationsAsync as jest.Mock).mockResolvedValue([
            { identifier: `muhafiz_${bugun}_vakit_aksam_ertele`, content: { data: { ertelemeHedefMs: Date.now() + 60000 } } },
            { identifier: `muhafiz_${bugun}_vakit_yatsi_yatis` },
        ]);
        await servis.yapilandirVePlanla({ aktif: false, koordinatlar: { lat: 41, lng: 29 }, matris: STANDART_MATRIS });
        expect(iptaller()).toEqual([`muhafiz_${bugun}_vakit_aksam_ertele`]);
    });

    test('"Kildim" (vakit iptali) eski _ertele kopyasını DA iptal eder', async () => {
        (Notifications.getAllScheduledNotificationsAsync as jest.Mock).mockResolvedValue([
            { identifier: `muhafiz_${bugun}_vakit_aksam_ertele` },
            { identifier: `muhafiz_${bugun}_vakit_ikindi_ertele` },
        ]);
        await servis.vakitBildirimleriniIptalEt('aksam');
        expect(iptaller()).toEqual([`muhafiz_${bugun}_vakit_aksam_ertele`]);
    });

    test('ERTELE YOK (sahip kararı 2026-10-19): bildirim yalnız "Kıldım" kategorisi taşır, erteleme verisi YOK', async () => {
        await servis.yapilandirVePlanla({ aktif: true, koordinatlar: { lat: 41, lng: 29 }, matris: STANDART_MATRIS });
        expect(planlananlar().length).toBeGreaterThan(0);
        for (const p of planlananlar()) {
            expect(p.content.categoryIdentifier).toBe('muhafiz_category');
            for (const alan of ['erteleSinirMs', 'ertelemeBasligi', 'cikisMs', 'kanalId']) {
                expect(p.content.data).not.toHaveProperty(alan);
            }
        }
    });
});

describe('ArkaplanMuhafizServisi — alışılan saat boş geçince (yoklama)', () => {
    afterEach(() => {
        jest.useRealTimers();
        mockYoklamalariOku.mockResolvedValue({});
    });

    it('vaktin ilk hatırlatması yoklamanın anına ve metnine geçer, sayı artmaz', async () => {
        jest.useFakeTimers({ doNotFake: ['nextTick', 'setImmediate', 'setTimeout'] }).setSystemTime(new Date(2027, 0, 5, 18, 0));
        varsayilanVakitleriKur();
        varsayilanMocklariSifirla();
        const planla = async () => {
            jest.clearAllMocks();
            (ArkaplanMuhafizServisi as unknown as { instance?: unknown }).instance = undefined;
            await ArkaplanMuhafizServisi.getInstance().yapilandirVePlanla({
                aktif: true,
                koordinatlar: { lat: 41, lng: 29 },
                matris: tekDuzeMatris([{ esikDk: 15, siklikDk: 60 }, { esikDk: 5, siklikDk: 60 }]),
            });
            return (Notifications.scheduleNotificationAsync as jest.Mock).mock.calls
                .map(([b]) => b)
                .filter((b) => b.identifier.includes('vakit_aksam'));
        };
        const once = await planla();
        const an = new Date(2027, 0, 5, 18, 8).getTime();
        mockYoklamalariOku.mockResolvedValue({ '2027-01-05_aksam': { an, alisilan: new Date(2027, 0, 5, 17, 45).getTime() } });
        const sonra = await planla();

        expect(sonra).toHaveLength(once.length);
        expect(sonra[0].content).toMatchObject({ title: 'Akşam seni bekliyor' });
        expect(sonra[0].content.body).toBe('Çıkmasına 22 dk var. Genelde 17:45 gibi kılıyorsun.');
        expect(new Date(sonra[0].trigger.date).getTime()).toBe(an);
        expect(sonra.slice(1).map((b) => b.identifier)).toEqual(once.slice(1).map((b) => b.identifier));
    });
});
