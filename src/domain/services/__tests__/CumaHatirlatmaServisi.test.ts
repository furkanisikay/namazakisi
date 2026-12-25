import { CumaHatirlatmaServisi, cumaTeslimcisiniAyarla } from '../CumaHatirlatmaServisi';
import { Platform } from 'react-native';
import { LocalCumaHatirlatmaServisi } from '../../../data/local/LocalCumaHatirlatmaServisi';
import * as Notifications from 'expo-notifications';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { DEPOLAMA_ANAHTARLARI } from '../../../core/constants/UygulamaSabitleri';
import type { Siklik } from '../../../core/muhafiz/matrisTipleri';
import { cumaAyarlariniNormalize } from '../../../core/cuma/cumaAyarlari';

jest.mock('expo-notifications');
// Android teslimcisi native TTS köprüsünü import eder (jest'te yok — AGENTS.md).
jest.mock('../../../../modules/expo-countdown-notification/src', () => ({
    planlaAnons: jest.fn(),
    iptalEtAnons: jest.fn(),
    iptalEtTumAnonslar: jest.fn(),
    iptalEtOnekliAnonslar: jest.fn(() => true),
    muhafizKanaliniGarantile: jest.fn(),
    muhafizKanallariniTemizle: jest.fn(),
    sesAdiAl: jest.fn().mockResolvedValue('Bir ses'),
}));
jest.mock('../../../data/local/LocalCumaHatirlatmaServisi');

// adhan mock: ogle vakti her gun 13:00 (deterministik).
jest.mock('adhan', () => ({
    Coordinates: jest.fn(),
    CalculationMethod: { Turkey: jest.fn(() => ({})) },
    PrayerTimes: jest.fn().mockImplementation((_koordinatlar, tarih) => {
        const d = new Date(tarih);
        d.setHours(13, 0, 0, 0);
        return { dhuhr: d };
    }),
}));

const KOORDINAT = { lat: 41.0, lng: 29.0 };

/** 5 Agustos 2026 = Carsamba (o haftanin cumasi 7 Agustos). */
const CARSAMBA_SABAH = new Date(2026, 7, 5, 9, 0, 0);

const ayarlariKur = (aktif: boolean, oncedenDk = 60, siklik: Siklik = 'birkez') => {
    // Disk katmanı daima NORMALIZE (adımlı) ayar döndürür — eski biçim göçer.
    (LocalCumaHatirlatmaServisi.getAyarlar as jest.Mock).mockResolvedValue(
        cumaAyarlariniNormalize({ aktif, oncedenDk, siklik })
    );
};

const planlananlar = () =>
    (Notifications.scheduleNotificationAsync as jest.Mock).mock.calls.map((c) => c[0]);

describe('CumaHatirlatmaServisi', () => {
    let servis: CumaHatirlatmaServisi;

    beforeEach(() => {
        jest.clearAllMocks();
        jest.useFakeTimers();
        jest.setSystemTime(CARSAMBA_SABAH);
        servis = CumaHatirlatmaServisi.getInstance();
        // Android teslim yolu (kanal = vakit_bildirim); iOS kayıt-oynat testinde ölçülür.
        jest.replaceProperty(Platform, 'OS', 'android');
        cumaTeslimcisiniAyarla(null);
        (Notifications.getAllScheduledNotificationsAsync as jest.Mock).mockResolvedValue([]);
        (Notifications.scheduleNotificationAsync as jest.Mock).mockResolvedValue('id');
    });

    afterEach(() => {
        jest.useRealTimers();
        jest.restoreAllMocks();
        cumaTeslimcisiniAyarla(null);
    });

    it('ayar kapaliyken hicbir hatirlatma planlamaz', async () => {
        ayarlariKur(false);

        await servis.hatirlatmalariGuncelle(KOORDINAT);

        expect(Notifications.scheduleNotificationAsync).not.toHaveBeenCalled();
    });

    it('ayar kapatilinca onceden planlanmis hatirlatmalari TEMIZLER', async () => {
        ayarlariKur(false);
        (Notifications.getAllScheduledNotificationsAsync as jest.Mock).mockResolvedValue([
            { identifier: 'cuma_hatirlatma_2026-08-07' },
            { identifier: 'vakit_bildirim_ogle_2026-08-07' },
        ]);

        await servis.hatirlatmalariGuncelle(KOORDINAT);

        expect(Notifications.cancelScheduledNotificationAsync).toHaveBeenCalledWith(
            'cuma_hatirlatma_2026-08-07'
        );
        // Baska sistemlerin bildirimlerine DOKUNMAZ
        expect(Notifications.cancelScheduledNotificationAsync).not.toHaveBeenCalledWith(
            'vakit_bildirim_ogle_2026-08-07'
        );
    });

    it('acikken sonraki dort cumayi planlar', async () => {
        ayarlariKur(true);

        await servis.hatirlatmalariGuncelle(KOORDINAT);

        const istekler = planlananlar();
        expect(istekler).toHaveLength(4);
        expect(istekler.map((i) => i.identifier)).toEqual([
            'cuma_hatirlatma_2026-08-07',
            'cuma_hatirlatma_2026-08-14',
            'cuma_hatirlatma_2026-08-21',
            'cuma_hatirlatma_2026-08-28',
        ]);
    });

    it('hatirlatmayi ogle vaktinden ayarlanan dakika kadar once kurar', async () => {
        ayarlariKur(true, 90);

        await servis.hatirlatmalariGuncelle(KOORDINAT);

        const ilk = planlananlar()[0];
        const zaman: Date = ilk.trigger.date;
        expect(zaman.getDate()).toBe(7);
        expect(zaman.getHours()).toBe(11); // 13:00 - 90 dk
        expect(zaman.getMinutes()).toBe(30);
    });

    it('gecmis zamanli hatirlatmayi ATLAR (cuma ogleden sonra acilis)', async () => {
        // Cuma gunu 14:00 — o haftanin hatirlatma ani (12:00) coktan gecti
        jest.setSystemTime(new Date(2026, 7, 7, 14, 0, 0));
        ayarlariKur(true);

        await servis.hatirlatmalariGuncelle(KOORDINAT);

        const idler = planlananlar().map((i) => i.identifier);
        expect(idler).not.toContain('cuma_hatirlatma_2026-08-07');
        expect(idler[0]).toBe('cuma_hatirlatma_2026-08-14');
    });

    it('cuma gunu hatirlatma anindan ONCE acilirsa O HAFTAYI planlar', async () => {
        jest.setSystemTime(new Date(2026, 7, 7, 8, 0, 0));
        ayarlariKur(true);

        await servis.hatirlatmalariGuncelle(KOORDINAT);

        expect(planlananlar()[0].identifier).toBe('cuma_hatirlatma_2026-08-07');
    });

    it('yeniden planlamadan ONCE eskileri temizler (cift bildirim yok)', async () => {
        ayarlariKur(true);
        (Notifications.getAllScheduledNotificationsAsync as jest.Mock).mockResolvedValue([
            { identifier: 'cuma_hatirlatma_2026-08-07' },
        ]);

        await servis.hatirlatmalariGuncelle(KOORDINAT);

        expect(Notifications.cancelScheduledNotificationAsync).toHaveBeenCalledWith(
            'cuma_hatirlatma_2026-08-07'
        );
        expect(planlananlar()).toHaveLength(4);
    });

    it('koordinat yoksa cokmeden doner ve planlama yapmaz', async () => {
        ayarlariKur(true);

        await expect(servis.hatirlatmalariGuncelle(null)).resolves.toBeUndefined();
        expect(Notifications.scheduleNotificationAsync).not.toHaveBeenCalled();
    });

    it('gecersiz (0,0) koordinatla planlama yapmaz', async () => {
        ayarlariKur(true);

        await servis.hatirlatmalariGuncelle({ lat: 0, lng: 0 });

        expect(Notifications.scheduleNotificationAsync).not.toHaveBeenCalled();
    });

    /**
     * Konum gecici olarak okunamazsa (bozuk kayit, headless yol) KURULU plan
     * SILINMEMELI: silinip yerine bir sey konmazsa kullanici bir sonraki
     * basarili calismaya kadar hic hatirlatma almaz — sessiz kayip.
     */
    it('koordinat okunamazsa MEVCUT plani SILMEZ', async () => {
        ayarlariKur(true);
        (Notifications.getAllScheduledNotificationsAsync as jest.Mock).mockResolvedValue([
            { identifier: 'cuma_hatirlatma_2026-08-07' },
        ]);

        await servis.hatirlatmalariGuncelle(null);

        expect(Notifications.cancelScheduledNotificationAsync).not.toHaveBeenCalled();
    });

    it('bildirimi vakit bildirim kanalina ve dogru icerikle gonderir', async () => {
        ayarlariKur(true, 60);

        await servis.hatirlatmalariGuncelle(KOORDINAT);

        const ilk = planlananlar()[0];
        expect(ilk.content.title).toContain('Cuma');
        expect(ilk.content.body).toContain('1 saat');
        expect(ilk.content.data.tip).toBe('cuma_hatirlatma');
        expect(ilk.trigger.channelId).toBe('vakit_bildirim');
    });

    /**
     * Uc cagiran ayni anda tetikleyebilir (acilis zinciri / ayar ekrani / arka plan).
     * Islem cok adimli oldugu icin ic ice girerse A'nin temizligi B'nin
     * planlamasindan sonra kosabilir → ayar ile kurulu saat AYRISIR.
     */
    it('es zamanli cagrilar SIRAYLA kosar (temizlik baskasinin planini yemez)', async () => {
        ayarlariKur(true);
        const olaylar: string[] = [];
        (Notifications.getAllScheduledNotificationsAsync as jest.Mock).mockImplementation(
            async () => {
                olaylar.push('temizlik');
                await Promise.resolve();
                return [];
            }
        );
        (Notifications.scheduleNotificationAsync as jest.Mock).mockImplementation(async () => {
            olaylar.push('planla');
            return 'id';
        });

        await Promise.all([
            servis.hatirlatmalariGuncelle(KOORDINAT),
            servis.hatirlatmalariGuncelle(KOORDINAT),
        ]);

        // Beklenen: temizlik, 4 planla, temizlik, 4 planla — turlar ic ice GECMEZ.
        expect(olaylar).toEqual([
            'temizlik', 'planla', 'planla', 'planla', 'planla',
            'temizlik', 'planla', 'planla', 'planla', 'planla',
        ]);
    });

    it('tek bir planlama hatasi kalan cumalari DUSURMEZ', async () => {
        ayarlariKur(true);
        (Notifications.scheduleNotificationAsync as jest.Mock)
            .mockRejectedValueOnce(new Error('planlanamadi'))
            .mockResolvedValue('id');

        await servis.hatirlatmalariGuncelle(KOORDINAT);

        expect(Notifications.scheduleNotificationAsync).toHaveBeenCalledTimes(4);
    });

    // ── Faz 4: periyodik cuma hatirlatmasi ────────────────────────────────
    describe('periyodik hatirlatma (siklik)', () => {
        /** Bir cumaya ait planlanan bildirimlerin tetik dakikalarini dondurur. */
        const cumaninDakikalari = (iso: string) =>
            planlananlar()
                .filter((i) => i.identifier.startsWith(`cuma_hatirlatma_${iso}`))
                .map((i) => {
                    const t: Date = i.trigger.date;
                    // 13:00 ogle vaktine kalan dakika
                    return (13 * 60) - (t.getHours() * 60 + t.getMinutes());
                });

        /**
         * NOBETCI: `siklik` alani olmayan (ya da 'birkez' olan) kayit BIREBIR eski
         * davranisi uretmeli — cuma basina TEK bildirim, ESKI identifier ile.
         */
        it("'birkez' eski davranisi BIREBIR uretir (cuma basina tek bildirim)", async () => {
            ayarlariKur(true, 60, 'birkez');

            await servis.hatirlatmalariGuncelle(KOORDINAT);

            expect(planlananlar()).toHaveLength(4);
            expect(planlananlar().map((i) => i.identifier)).toEqual([
                'cuma_hatirlatma_2026-08-07',
                'cuma_hatirlatma_2026-08-14',
                'cuma_hatirlatma_2026-08-21',
                'cuma_hatirlatma_2026-08-28',
            ]);
        });

        it('tekrarli siklikta vaktin girisine kadar araliklarla hatirlatir', async () => {
            ayarlariKur(true, 60, { herDk: 15 });

            await servis.hatirlatmalariGuncelle(KOORDINAT);

            // 60, 45, 30, 15 dk kala (0 = vaktin kendisi planlanmaz)
            expect(cumaninDakikalari('2026-08-07')).toEqual([60, 45, 30, 15]);
            // Dort cuma da periyodik planlanir
            expect(planlananlar()).toHaveLength(16);
        });

        it('ILK hatirlatma eski identifier\'i korur, tekrarlar dakikayla ayrisir', async () => {
            ayarlariKur(true, 60, { herDk: 20 });

            await servis.hatirlatmalariGuncelle(KOORDINAT);

            const idler = planlananlar()
                .filter((i) => i.identifier.startsWith('cuma_hatirlatma_2026-08-07'))
                .map((i) => i.identifier);
            expect(idler).toEqual([
                'cuma_hatirlatma_2026-08-07',
                'cuma_hatirlatma_2026-08-07_40',
                'cuma_hatirlatma_2026-08-07_20',
            ]);
        });

        /**
         * Cumaya OZGU nass (Cuma 62/9) tekrar tekrar okunmaz: ilk hatirlatmada
         * verilir, sonrakiler kisa kalir. Genel havuza da karismaz.
         */
        it('nass yalniz ILK hatirlatmada gecer, tekrarlar kisa metin kullanir', async () => {
            ayarlariKur(true, 60, { herDk: 20 });

            await servis.hatirlatmalariGuncelle(KOORDINAT);

            const ilkCuma = planlananlar().filter((i) =>
                i.identifier.startsWith('cuma_hatirlatma_2026-08-07')
            );
            expect(ilkCuma[0].content.body).toContain('Cuma, 62/9');
            expect(ilkCuma[1].content.body).not.toContain('Cuma, 62/9');
            expect(ilkCuma[1].content.body).toContain('40 dakika');
        });

        /**
         * Plan butcesi (`etkinSiklikHesapla`) motorun icindedir: 180 dk pencerede
         * 5 dk'lik tekrar 36 bildirim demek olurdu; butce seviye basina 15 adimla
         * sinirlar → dort cumada bildirim sayisi patlamaz.
         */
        it('uzun pencere + sik tekrar PLAN BUTCESI ile seyreltilir', async () => {
            ayarlariKur(true, 180, { herDk: 5 });

            await servis.hatirlatmalariGuncelle(KOORDINAT);

            const dakikalar = cumaninDakikalari('2026-08-07');
            expect(dakikalar.length).toBeLessThanOrEqual(15);
            expect(dakikalar[0]).toBe(180);
        });

        it('gecmis zamanli tekrarlari ATLAR, kalanlari planlar', async () => {
            // Cuma 12:29 — 60/45 dk kala gecti, 30/15 dk kala kaldi
            jest.setSystemTime(new Date(2026, 7, 7, 12, 29, 0));
            ayarlariKur(true, 60, { herDk: 15 });

            await servis.hatirlatmalariGuncelle(KOORDINAT);

            expect(cumaninDakikalari('2026-08-07')).toEqual([30, 15]);
        });
    });
});

describe('CumaHatirlatmaServisi — ozel gun kapisi (issue #272)', () => {
    beforeEach(async () => {
        jest.clearAllMocks();
        jest.useFakeTimers();
        jest.setSystemTime(CARSAMBA_SABAH);
        (Notifications.getAllScheduledNotificationsAsync as jest.Mock).mockResolvedValue([]);
        (Notifications.scheduleNotificationAsync as jest.Mock).mockResolvedValue('id');
        await AsyncStorage.clear();
    });

    afterEach(async () => {
        jest.useRealTimers();
        await AsyncStorage.clear();
    });

    it('ozel gun araligindaki cuma ATLANIR, digerleri birebir kurulur (ufuk kaymaz)', async () => {
        ayarlariKur(true);
        await AsyncStorage.setItem(
            DEPOLAMA_ANAHTARLARI.OZEL_GUN_AYARLARI,
            JSON.stringify({
                ozelGunModuAktif: true,
                aktifOzelGun: { baslangicTarihi: '2026-08-12', bitisTarihi: '2026-08-18' },
                gecmisKayitlar: [],
            })
        );

        await CumaHatirlatmaServisi.getInstance().hatirlatmalariGuncelle(KOORDINAT);

        expect(planlananlar().map((i) => i.identifier)).toEqual([
            'cuma_hatirlatma_2026-08-07',
            'cuma_hatirlatma_2026-08-21',
            'cuma_hatirlatma_2026-08-28',
        ]);
    });

    it('ozel gun modu KAPALIYKEN aralik yok sayilir', async () => {
        ayarlariKur(true);
        await AsyncStorage.setItem(
            DEPOLAMA_ANAHTARLARI.OZEL_GUN_AYARLARI,
            JSON.stringify({
                ozelGunModuAktif: false,
                aktifOzelGun: { baslangicTarihi: '2026-08-01', bitisTarihi: '2026-09-30' },
                gecmisKayitlar: [],
            })
        );

        await CumaHatirlatmaServisi.getInstance().hatirlatmalariGuncelle(KOORDINAT);

        expect(planlananlar()).toHaveLength(4);
    });
});

describe('CumaHatirlatmaServisi — ortak hatırlatma yetenekleri (plan §5.1, Android)', () => {
    const kopru = require('../../../../modules/expo-countdown-notification/src') as { planlaAnons: jest.Mock; iptalEtOnekliAnonslar: jest.Mock };

    beforeEach(() => {
        jest.clearAllMocks();
        jest.useFakeTimers();
        jest.setSystemTime(CARSAMBA_SABAH);
        jest.replaceProperty(Platform, 'OS', 'android');
        cumaTeslimcisiniAyarla(null);
        (Notifications.getAllScheduledNotificationsAsync as jest.Mock).mockResolvedValue([]);
        (Notifications.scheduleNotificationAsync as jest.Mock).mockResolvedValue('id');
    });

    afterEach(() => {
        jest.useRealTimers();
        jest.restoreAllMocks();
        cumaTeslimcisiniAyarla(null);
    });

    const adimliKur = (adimlar: Record<string, unknown>[]) =>
        (LocalCumaHatirlatmaServisi.getAyarlar as jest.Mock).mockResolvedValue(
            cumaAyarlariniNormalize({ aktif: true, adimlar })
        );

    it('sesli adım: bildirimle AYNI kimlikte cuma anonsu planlanır (nass okunmaz)', async () => {
        adimliKur([{ esikDk: 60, siklik: 'birkez', kanallar: { bildirim: true, sesli: true } }]);

        await CumaHatirlatmaServisi.getInstance().hatirlatmalariGuncelle(KOORDINAT);

        expect(kopru.planlaAnons).toHaveBeenCalledTimes(4);
        const [id, , metin] = kopru.planlaAnons.mock.calls[0];
        expect(id).toBe('cuma_hatirlatma_2026-08-07');
        expect(metin).toBe('Cuma için öğle vaktine 1 saat kaldı. Hazırlan, camiye yola çık.');
        // Önceki turun anonsları YALNIZ cuma önekiyle silinir (muhafız/nafile korunur).
        expect(kopru.iptalEtOnekliAnonslar).toHaveBeenCalledWith('cuma_hatirlatma_');
        expect(kopru.iptalEtOnekliAnonslar).not.toHaveBeenCalledWith('muhafiz_');
    });

    it('çok adım + titreşim: ikinci adım ortak muhafız kanal uzayına (titreşimli) gider, ilk adım vakit_bildirim', async () => {
        adimliKur([
            { esikDk: 90, siklik: 'birkez' },
            { esikDk: 30, siklik: 'birkez', kanallar: { bildirim: true, titresim: true } },
        ]);

        await CumaHatirlatmaServisi.getInstance().hatirlatmalariGuncelle(KOORDINAT);

        const ilkCuma = planlananlar().filter((p) => String(p.identifier).startsWith('cuma_hatirlatma_2026-08-07'));
        expect(ilkCuma.map((p) => p.identifier)).toEqual(['cuma_hatirlatma_2026-08-07', 'cuma_hatirlatma_2026-08-07_30']);
        expect(ilkCuma[0].trigger.channelId).toBe('vakit_bildirim');
        expect(String(ilkCuma[1].trigger.channelId)).toMatch(/^muhafiz_[0-9a-f]{8}$/);
        // "Kıldım" FARZ yazmasın: kategori YOK, yük muhafız yükü değil.
        for (const p of ilkCuma) {
            expect('categoryIdentifier' in p.content).toBe(false);
            expect(p.content.data).toEqual({ kart: expect.any(Object), tip: 'cuma_hatirlatma' });
        }
    });

    it('tüm adımlar kapalıysa hiçbir şey kurulmaz', async () => {
        adimliKur([{ esikDk: 60, siklik: 'birkez', kanallar: {} }]);
        await CumaHatirlatmaServisi.getInstance().hatirlatmalariGuncelle(KOORDINAT);
        expect(Notifications.scheduleNotificationAsync).not.toHaveBeenCalled();
    });
});
