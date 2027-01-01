import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Notifications from 'expo-notifications';
import { DeviceEventEmitter, NativeModules, Platform } from 'react-native';
import { DEPOLAMA_ANAHTARLARI, NamazAdi } from '../../../core/constants/UygulamaSabitleri';
import { gunVakitleriniHesapla } from '../../../core/nafile/gunVakitleri';
import type { RekatPlani } from '../../../core/rekat/rekatPlani';
import { bugunuAl, gunEkle } from '../../../core/utils/TarihYardimcisi';
import { appleWatchSayarMi, rekatAyariniDegistir, rekatPlaniniHazirla, rekatPlaniniTazele, RekatSayaci, vakitSaatleri } from '../RekatServisi';

let mockIos: Record<string, jest.Mock> | null = null;
let mockIzler: object = {};
let mockKilinan: Record<string, string[]> = {};
let mockEkstra: object = {};
const mockSaateGonder = jest.fn();

jest.mock('../../../../modules/expo-siri-kisayollari/src', () => ({ iosRekat: () => mockIos }));
jest.mock('../../../data/local/LocalKildimIziServisi', () => ({ kildimIzleriniOku: async () => mockIzler }));
jest.mock('../../../data/local/LocalCihazRoluServisi', () => ({ hatirlatmaKurulabilirMi: async () => true }));
jest.mock('../TakvimCakismaServisi', () => ({ yakinKilinanlariOku: async () => mockKilinan }));
jest.mock('../WearSenkronServisi', () => ({ WearSenkronServisi: { getInstance: () => ({ gonder: mockSaateGonder }) } }));
jest.mock('expo-constants', () => ({ __esModule: true, default: { get expoConfig() { return { extra: mockEkstra }; } } }));

const DK = 60_000;
const K = { lat: 41, lng: 29 };
const DURUM = { otomatik: false, tarih: '2026-01-01', vakit: 'aksam', sayiyor: true, rekat: 2, beklenen: 3, farz: true };

const kopruKur = () => ({
    yetenek: jest.fn().mockResolvedValue({ sayar: true, yakinlik: true }),
    planYaz: jest.fn().mockResolvedValue(undefined),
    basla: jest.fn().mockResolvedValue(true),
    durdur: jest.fn().mockResolvedValue(undefined),
    durum: jest.fn().mockResolvedValue({ durum: DURUM }),
    soruyuKapat: jest.fn().mockResolvedValue(undefined),
    dene: jest.fn().mockResolvedValue(undefined),
});
const iosKur = () => ({
    rekatYetenek: jest.fn().mockResolvedValue({ sayar: true, yakinlik: true }),
    rekatPlanYaz: jest.fn().mockResolvedValue(undefined),
    rekatBasla: jest.fn().mockResolvedValue(true),
    rekatDurdur: jest.fn().mockResolvedValue(undefined),
    rekatDurum: jest.fn().mockResolvedValue({ durum: DURUM }),
    rekatSoruyuKapat: jest.fn().mockResolvedValue(undefined),
    rekatDene: jest.fn().mockResolvedValue(undefined),
    addListener: jest.fn(() => ({ remove: jest.fn() })),
});

/** Her vakit, girişinden 20 dk sonra kılınmış. */
const duzenliIzler = () =>
    Object.fromEntries(
        Array.from({ length: 8 }, (_, i) => gunEkle(bugunuAl(), -1 - i)).map((t) => {
            const g = gunVakitleriniHesapla(K, t);
            const iz = (v: Date) => ({ an: v.getTime() + 26 * DK, baslangic: v.getTime() + 20 * DK, kaynak: 'uygulama' });
            return [
                t,
                {
                    [NamazAdi.Sabah]: iz(g.imsak),
                    [NamazAdi.Ogle]: iz(g.ogle),
                    [NamazAdi.Ikindi]: iz(g.ikindi),
                    [NamazAdi.Aksam]: iz(g.aksam),
                    [NamazAdi.Yatsi]: iz(g.yatsi),
                },
            ];
        })
    );

const platform = (os: 'android' | 'ios') => jest.replaceProperty(Platform, 'OS', os);

beforeEach(async () => {
    jest.clearAllMocks();
    await AsyncStorage.clear();
    mockIos = null;
    mockIzler = duzenliIzler();
    mockKilinan = {};
    mockEkstra = {};
    delete NativeModules.RekatSayimi;
});
afterEach(() => jest.restoreAllMocks());

describe('plan', () => {
    test('konum yoksa plan yok; okuma bozulsa da reddetmez', async () => {
        expect(await rekatPlaniniHazirla(null)).toBeNull();
        expect(await rekatPlaniniHazirla({ lat: 0, lng: 0 })).toBeNull();
        mockIzler = null as unknown as object;
        await AsyncStorage.setItem(DEPOLAMA_ANAHTARLARI.REKAT_AYARLARI, '{"oto":true}');
        expect(await rekatPlaniniHazirla(K)).toBeNull();
    });
    test('düzenli kişide beş vakit de bilinir ve pencereler vaktin içindedir', async () => {
        const saatler = await vakitSaatleri(K);
        expect(Object.keys(saatler)).toEqual(['imsak', 'ogle', 'ikindi', 'aksam', 'yatsi']);
        // Vakit günden güne kayar; öğrenilen dakika bir iki dakika oynayabilir.
        for (const s of Object.values(saatler)) expect(Math.abs(s.ogrenilenDk! - 20)).toBeLessThanOrEqual(6);
        await AsyncStorage.setItem(DEPOLAMA_ANAHTARLARI.REKAT_AYARLARI, '{"oto":true}');
        const plan = (await rekatPlaniniHazirla(K))!;
        expect(plan.pencereler.length).toBeGreaterThan(0);
        for (const { t, v, b, s } of plan.pencereler) {
            const g = gunVakitleriniHesapla(K, t);
            const bitis = { imsak: g.gunes, ogle: g.ikindi, ikindi: g.aksam, aksam: g.yatsi, yatsi: gunVakitleriniHesapla(K, gunEkle(t, 1)).imsak }[v];
            expect(b).toBeGreaterThanOrEqual(g[v].getTime());
            expect(s).toBeLessThanOrEqual(bitis.getTime());
        }
    });
});

describe('Android', () => {
    beforeEach(() => platform('android'));

    test('ayar değişince plan telefona yazılır ve saate gönderilir', async () => {
        const m = (NativeModules.RekatSayimi = kopruKur());
        expect(await rekatAyariniDegistir({ oto: true }, K)).toMatchObject({ oto: true });
        const plan = JSON.parse(m.planYaz.mock.calls[0][0]) as RekatPlani;
        expect(plan.pencereler.length).toBeGreaterThan(0);
        expect(mockSaateGonder).toHaveBeenCalledTimes(1);
        // Hatırlatma yalnız iPhone'dadır.
        expect(Notifications.scheduleNotificationAsync).not.toHaveBeenCalled();
    });
    test('plan başlatmadan önce yazılır, köprü hatası yayılmaz', async () => {
        const m = (NativeModules.RekatSayimi = kopruKur());
        expect(await RekatSayaci.basla(K)).toBe(true);
        expect(m.planYaz.mock.invocationCallOrder[0]).toBeLessThan(m.basla.mock.invocationCallOrder[0]);
        m.planYaz.mockRejectedValueOnce(new Error('disk'));
        await expect(rekatPlaniniTazele(K)).resolves.toBeUndefined();
    });
    test('durum ve olaylar aynı biçimde gelir', async () => {
        const m = (NativeModules.RekatSayimi = kopruKur());
        expect(await RekatSayaci.yetenek()).toEqual({ sayar: true, yakinlik: true });
        expect(await RekatSayaci.durum()).toEqual({ durum: DURUM, soru: null });
        const fn = jest.fn();
        const kabul = { tarih: '2026-01-01', vakit: 'aksam', rekat: 3 };
        const birak = RekatSayaci.dinle(fn);
        DeviceEventEmitter.emit('RekatDurumu', { durum: DURUM });
        DeviceEventEmitter.emit('RekatDurumu', { durum: null, kabul });
        birak();
        DeviceEventEmitter.emit('RekatDurumu', { durum: DURUM });
        expect(fn.mock.calls).toEqual([[{ durum: DURUM, soru: null }], [{ durum: null, soru: null, kabul }]]);
        await RekatSayaci.durdur();
        await RekatSayaci.soruyuKapat();
        expect(m.soruyuKapat).toHaveBeenCalledTimes(1);
        expect(m.durdur).toHaveBeenCalledTimes(1);
    });
    test('sayaç bulunmayan derlemede her çağrı sessizce boş döner', async () => {
        expect(await RekatSayaci.yetenek()).toEqual({ sayar: false, yakinlik: false });
        expect(await RekatSayaci.basla(K)).toBe(false);
        expect(await RekatSayaci.durum()).toEqual({ durum: null, soru: null });
        await RekatSayaci.durdur();
        await RekatSayaci.soruyuKapat();
        RekatSayaci.dinle(jest.fn())();
    });
});

describe('iPhone', () => {
    beforeEach(() => {
        platform('ios');
        (Notifications.getAllScheduledNotificationsAsync as jest.Mock).mockResolvedValue([{ identifier: 'rekat_hatirlat_eski' }, { identifier: 'muhafiz_1' }]);
        (Notifications.scheduleNotificationAsync as jest.Mock).mockResolvedValue('');
        (Notifications.cancelScheduledNotificationAsync as jest.Mock).mockResolvedValue(undefined);
    });

    test('hatırlatmalar: yalnız kendi eskisini siler, en çok üç tane, kılınmış vakte kurulmaz', async () => {
        const m = (mockIos = iosKur());
        await AsyncStorage.setItem(DEPOLAMA_ANAHTARLARI.REKAT_AYARLARI, '{"oto":true}');
        await rekatPlaniniTazele(K);
        expect(m.rekatPlanYaz).toHaveBeenCalledTimes(1);
        expect((Notifications.cancelScheduledNotificationAsync as jest.Mock).mock.calls).toEqual([['rekat_hatirlat_eski']]);
        const kurulan = () => (Notifications.scheduleNotificationAsync as jest.Mock).mock.calls.map(([b]) => b);
        const ilk = kurulan();
        expect(ilk).toHaveLength(3);
        expect(ilk.every((b) => b.trigger.date > Date.now() && b.content.data.tip === 'rekat')).toBe(true);

        const [, , tarih, vakit] = ilk[0].identifier.split('_');
        mockKilinan = { [tarih]: [vakit] };
        (Notifications.scheduleNotificationAsync as jest.Mock).mockClear();
        await rekatPlaniniTazele(K);
        expect(kurulan().map((b) => b.identifier)).not.toContain(ilk[0].identifier);
    });
    test('kendiliğinden kapalıyken hatırlatma kurulmaz', async () => {
        mockIos = iosKur();
        await rekatPlaniniTazele(K);
        expect(Notifications.scheduleNotificationAsync).not.toHaveBeenCalled();
    });
    test('soru ve durum köprüden aynen gelir', async () => {
        const m = (mockIos = iosKur());
        const soru = { rekat: 5, tarih: '2026-01-01', vakit: 'aksam' };
        expect(await RekatSayaci.yetenek()).toEqual({ sayar: true, yakinlik: true });
        expect(await RekatSayaci.basla(K)).toBe(true);
        expect(await RekatSayaci.durum()).toEqual({ durum: DURUM, soru: null });
        const fn = jest.fn();
        const birak = RekatSayaci.dinle(fn);
        (m.addListener.mock.calls as unknown as [string, (y: unknown) => void][])[0][1]({ soru });
        expect(fn).toHaveBeenCalledWith({ durum: null, soru });
        birak();
        await RekatSayaci.durdur();
        await RekatSayaci.soruyuKapat();
        expect(m.rekatSoruyuKapat).toHaveBeenCalledTimes(1);
    });
    test('Apple Watch sayması yalnız deneme derlemesinde görünür', () => {
        expect(appleWatchSayarMi()).toBe(false);
        mockEkstra = { rekatDenemesi: true };
        expect(appleWatchSayarMi()).toBe(true);
    });
});
