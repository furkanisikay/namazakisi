/**
 * ÖLÇÜM + NÖBETÇİ: 15 dk turunda ek hatırlatma yüzeyleri, planı değişmediyse cihaza HİÇ
 * yazmaz; her şüphede (plan, ayar, eksik kayıt, hata, yaş, platform) silip yeniden kurar.
 * Gerçek servisler + gerçek adhan + DURUM TUTAN sahte `expo-notifications`.
 */
import { Platform } from 'react-native';

const mockPlanli = new Map<string, { identifier: string; trigger: { date: Date } }>();
const mockSayac = { schedule: 0, cancel: 0, getAll: 0 };
let mockKurulumHatasi = false;
jest.mock('expo-notifications', () => ({
    scheduleNotificationAsync: jest.fn(async (istek: { identifier: string; trigger: { date: Date } }) => {
        if (mockKurulumHatasi) throw new Error('kurulamadi');
        mockSayac.schedule++;
        mockPlanli.set(istek.identifier, istek);
        return istek.identifier;
    }),
    cancelScheduledNotificationAsync: jest.fn(async (id: string) => {
        mockSayac.cancel++;
        mockPlanli.delete(id);
    }),
    getAllScheduledNotificationsAsync: jest.fn(async () => {
        mockSayac.getAll++;
        return [...mockPlanli.values()];
    }),
    getPresentedNotificationsAsync: jest.fn(async () => []),
    dismissNotificationAsync: jest.fn(),
    setNotificationCategoryAsync: jest.fn().mockResolvedValue(null),
    getNotificationChannelAsync: jest.fn().mockResolvedValue(null),
    setNotificationChannelAsync: jest.fn().mockResolvedValue(null),
    AndroidImportance: { MAX: 7, HIGH: 6, DEFAULT: 5, LOW: 3 },
    AndroidNotificationPriority: { MAX: 'max', HIGH: 'high', DEFAULT: 'default' },
    AndroidAudioUsage: { ALARM: 4 },
    AndroidAudioContentType: { SONIFICATION: 4 },
    SchedulableTriggerInputTypes: { DATE: 'date' },
}));

const mockAnons = { sayi: 0 };
const mockOnekliIptal = jest.fn();
jest.mock('../../../../modules/expo-countdown-notification/src', () => ({
    planlaAnons: jest.fn(() => {
        mockAnons.sayi++;
    }),
    iptalEtAnons: jest.fn(),
    iptalEtTumAnonslar: jest.fn(),
    iptalEtOnekliAnonslar: jest.fn((onek: string) => {
        mockOnekliIptal(onek);
        mockAnons.sayi = 0;
        return true;
    }),
    bekleyenAnonsSayisi: jest.fn(async () => mockAnons.sayi),
    trDestekleniyorMu: jest.fn().mockResolvedValue(true),
    muhafizKanaliniGarantile: jest.fn(),
    muhafizKanallariniTemizle: jest.fn(),
}));
jest.mock('../MuhafizKanalServisi', () => ({
    MuhafizKanalServisi: {
        hazirla: jest.fn(async (m: unknown) => m),
        ekKanallariHazirla: jest.fn(async () => undefined),
        adimSesleriniDogrula: jest.fn(async (a: unknown) => a),
        nafileSesleriniDogrula: jest.fn(async (a: unknown) => a),
    },
}));
let mockTamAlarmIzni = true;
jest.mock('../MuhafizAlarmKoprusu', () => ({
    alarmKoprusuVarMi: () => false,
    bekleyenAlarmSayisi: async () => 0,
    sahipliTeslimleriIptalEt: () => false,
    tamAlarmIzniVarMi: async () => mockTamAlarmIzni,
}));
const mockEtkinlikler = jest.fn();
jest.mock('expo-calendar/legacy', () => ({
    EntityTypes: { EVENT: 'event' },
    getCalendarPermissionsAsync: async () => ({ status: 'granted' }),
    getCalendarsAsync: async () => [{ id: 'is' }],
    getEventsAsync: (...a: unknown[]) => mockEtkinlikler(...a),
}));

jest.mock('../../../core/utils/Logger', () => ({
    Logger: { warn: jest.fn(), error: jest.fn(), info: jest.fn(), debug: jest.fn() },
}));

import AsyncStorage from '@react-native-async-storage/async-storage';
import { Coordinates } from 'adhan';

import { DEPOLAMA_ANAHTARLARI } from '../../../core/constants/UygulamaSabitleri';
import { varsayilanCamiyeGitAyarlari } from '../../../core/camiyeGit/camiyeGitAyarlari';
import { PLAN_KAYDI_AZAMI_YAS_MS } from '../../../core/muhafiz/planParmakIzi';
import { VARSAYILAN_NAFILE_AYARLARI } from '../../../core/nafile/nafileTipleri';
import { varsayilanOrucAyarlari } from '../../../core/oruc/orucAyarlari';
import { aktifPrayerTimes } from '../../../core/vakit/aktifHesap';
import { varsayilanYatisAyarlari } from '../../../core/yatis/yatisAyarlari';
import { CamiyeGitHatirlatmaServisi } from '../CamiyeGitHatirlatmaServisi';
import { CumaHatirlatmaServisi } from '../CumaHatirlatmaServisi';
import { gunSonuHatirlatmalariniGuncelle } from '../GunSonuHatirlaticiServisi';
import { NafileHatirlatmaServisi } from '../NafileHatirlatmaServisi';
import { OrucHatirlatmaServisi } from '../OrucHatirlatmaServisi';
import { TakvimCakismaServisi } from '../TakvimCakismaServisi';
import { VakitBildirimYoneticiServisi } from '../VakitBildirimYoneticiServisi';
import { YatisHatirlatmaServisi } from '../YatisHatirlatmaServisi';
import { tazePlanliBildirimOkuyucu, turIciPlanliBildirimOkuyucu, type PlanliBildirimOkuyucu } from '../planliBildirimOkuyucu';

const YER = { lat: 41.0082, lng: 28.9784 };
const DK = 60_000;
const A = DEPOLAMA_ANAHTARLARI;
const SIMDI = new Date(2026, 9, 12, 7, 0);
const nafileAyari = {
    ...VARSAYILAN_NAFILE_AYARLARI,
    hatirlatmalar: {
        ...VARSAYILAN_NAFILE_AYARLARI.hatirlatmalar,
        kusluk: { ...VARSAYILAN_NAFILE_AYARLARI.hatirlatmalar.kusluk, aktif: true },
    },
};
const gunSonuAyari = {
    gunSonuBildirimAktif: true,
    gunSonuBildirimModu: 'otomatik' as const,
    bildirimImsakOncesiDk: 30,
    bildirimSaati: 4,
    bildirimDakikasi: 0,
};

const YUZEYLER: [ad: string, tur: (o: PlanliBildirimOkuyucu) => Promise<unknown>][] = [
    ['cuma', (o) => CumaHatirlatmaServisi.getInstance().hatirlatmalariGuncelle(YER, o)],
    ['camiyeGit', (o) => CamiyeGitHatirlatmaServisi.getInstance().hatirlatmalariGuncelle(YER, o)],
    ['oruc', (o) => OrucHatirlatmaServisi.getInstance().hatirlatmalariGuncelle(YER, o)],
    ['nafile', (o) => NafileHatirlatmaServisi.getInstance().hatirlatmalariGuncelle(YER, o)],
    ['gunSonu', (o) => gunSonuHatirlatmalariniGuncelle(YER, gunSonuAyari, undefined, o)],
    ['yatis', (o) => YatisHatirlatmaServisi.getInstance().hatirlatmalariGuncelle(YER, undefined, undefined, o)],
    ['takvim', (o) => TakvimCakismaServisi.getInstance().hatirlatmalariGuncelle(YER, undefined, o)],
    ['vakitBildirim', (o) => VakitBildirimYoneticiServisi.getInstance().bildirimleriGuncelle(YER, o)],
];

const yaz = (anahtar: string, deger: unknown) => AsyncStorage.setItem(anahtar, JSON.stringify(deger));
const sayacSifirla = () => Object.assign(mockSayac, { schedule: 0, cancel: 0, getAll: 0 });
/** Verilen turda cihaza yazılanlar. */
const olc = async (tur: (o: PlanliBildirimOkuyucu) => Promise<unknown>, o = turIciPlanliBildirimOkuyucu()) => {
    sayacSifirla();
    await tur(o);
    return { schedule: mockSayac.schedule, cancel: mockSayac.cancel };
};
const HIC = { schedule: 0, cancel: 0 };

beforeEach(async () => {
    jest.useFakeTimers({
        doNotFake: ['nextTick', 'setImmediate', 'setTimeout', 'setInterval', 'clearTimeout', 'clearInterval', 'queueMicrotask'],
    });
    jest.setSystemTime(SIMDI);
    jest.replaceProperty(Platform, 'OS', 'android');
    mockPlanli.clear();
    mockAnons.sayi = 0;
    mockKurulumHatasi = false;
    mockTamAlarmIzni = true;
    await AsyncStorage.clear();
    const pt = aktifPrayerTimes(new Coordinates(YER.lat, YER.lng), SIMDI);
    mockEtkinlikler.mockResolvedValue([
        {
            startDate: new Date(pt.asr.getTime() + 60 * DK).toISOString(),
            endDate: pt.maghrib.toISOString(),
            allDay: false,
            availability: 'busy',
            status: 'confirmed',
            title: 'Toplantı',
            notes: '',
        },
    ]);
    await yaz(A.CUMA_HATIRLATMA_AYARLARI, { aktif: true, oncedenDk: 60 });
    await yaz(A.CAMIYE_GIT_AYARLARI, { ...varsayilanCamiyeGitAyarlari(), aktif: true });
    const oruc = varsayilanOrucAyarlari();
    await yaz(A.ORUC_AYARLARI, { ...oruc, aktif: true, gunler: { ...oruc.gunler, haftaGunleri: [1, 4] } });
    await yaz(A.NAFILE_AYARLARI, nafileAyari);
    await yaz(A.YATIS_HATIRLATMA_AYARLARI, { ...varsayilanYatisAyarlari(), aktif: true });
    await yaz(A.TAKVIM_CAKISMA_AYARLARI, { aktif: true, oncedenDk: 30, rizaZamani: '2026-10-01T10:00:00.000Z' });
    await yaz(A.VAKIT_BILDIRIM_AYARLARI, { imsak: true, ogle: true, ikindi: true, aksam: true, yatsi: true });
});

afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
});

describe.each(YUZEYLER)('%s: değişiklik yoksa yeniden kurma', (ad, tur) => {
    it('ikinci 15 dk turu cihaza hiç yazmaz, plan yerinde kalır', async () => {
        await olc(tur);
        const kurulu = [...mockPlanli.keys()];
        expect(kurulu.length).toBeGreaterThan(0);
        jest.setSystemTime(SIMDI.getTime() + 5 * DK);
        expect(await olc(tur)).toEqual(HIC);
        expect([...mockPlanli.keys()]).toEqual(kurulu);
    });

    it('ekran ve konum yolu (taze okuyucu) hep tam kurar', async () => {
        await olc(tur);
        const kurulu = mockPlanli.size;
        expect((await olc(tur, tazePlanliBildirimOkuyucu)).schedule).toBe(kurulu);
    });

    it('kurulu bildirimlerden biri kaybolduysa tamamı yeniden kurulur', async () => {
        await olc(tur);
        const kurulu = mockPlanli.size;
        mockPlanli.delete([...mockPlanli.keys()][0]);
        await olc(tur);
        expect(mockPlanli.size).toBe(kurulu);
    });

    it('kurulum hata verdiyse sonraki tur yeniden dener', async () => {
        mockKurulumHatasi = true;
        await olc(tur);
        mockKurulumHatasi = false;
        expect((await olc(tur)).schedule).toBeGreaterThan(0);
    });

    it('kayıt yaşlanınca yeniden kurar', async () => {
        await olc(tur);
        const anahtar = `${A.HATIRLATMA_PLAN_KAYDI}_${ad}`;
        const kayit = JSON.parse((await AsyncStorage.getItem(anahtar)) as string);
        await yaz(anahtar, { ...kayit, kurulumMs: kayit.kurulumMs - PLAN_KAYDI_AZAMI_YAS_MS });
        expect((await olc(tur)).schedule).toBeGreaterThan(0);
    });
});

it.each(YUZEYLER)('%s KAPALIYKEN: ilk tur temizler, ikinci tur hiçbir şey yapmaz', async (ad, tur) => {
    await olc(tur);
    expect(mockPlanli.size).toBeGreaterThan(0);
    const kapali =
        ad === 'gunSonu'
            ? (o: PlanliBildirimOkuyucu) =>
                  gunSonuHatirlatmalariniGuncelle(YER, { ...gunSonuAyari, gunSonuBildirimAktif: false }, undefined, o)
            : tur;
    await AsyncStorage.multiRemove([
        A.CUMA_HATIRLATMA_AYARLARI,
        A.CAMIYE_GIT_AYARLARI,
        A.ORUC_AYARLARI,
        A.NAFILE_AYARLARI,
        A.YATIS_HATIRLATMA_AYARLARI,
        A.TAKVIM_CAKISMA_AYARLARI,
        A.VAKIT_BILDIRIM_AYARLARI,
    ]);
    await olc(kapali);
    expect(mockPlanli.size).toBe(0);
    mockOnekliIptal.mockClear();
    expect(await olc(kapali)).toEqual(HIC);
    expect(mockOnekliIptal).not.toHaveBeenCalled();
});

it('gün sonu: tam alarm izni değişince yeniden kurar (teslimcisi yok, izni kapı okur)', async () => {
    const gunSonu = YUZEYLER[4][1];
    await olc(gunSonu);
    mockTamAlarmIzni = false;
    expect((await olc(gunSonu)).schedule).toBeGreaterThan(0);
});

it('iPhone: ortak 64 sınırı yüzünden her tur kurar', async () => {
    jest.replaceProperty(Platform, 'OS', 'ios');
    const gunSonu = YUZEYLER[4][1];
    await olc(gunSonu);
    expect((await olc(gunSonu)).schedule).toBeGreaterThan(0);
});

it('plan değişince eskisi silinir, yenisi kurulur (ayar) ve kapatınca hiçbir şey kalmaz', async () => {
    const cuma = YUZEYLER[0][1];
    await olc(cuma);
    const eski = JSON.stringify([...mockPlanli.values()]);
    await yaz(A.CUMA_HATIRLATMA_AYARLARI, { aktif: true, oncedenDk: 90 });
    expect((await olc(cuma)).schedule).toBe(mockPlanli.size);
    expect(JSON.stringify([...mockPlanli.values()])).not.toBe(eski);
    await yaz(A.CUMA_HATIRLATMA_AYARLARI, { aktif: false });
    await olc(cuma);
    expect(mockPlanli.size).toBe(0);
});

it('vakit bildirimi: süren tur, araya giren kapatmayı geri açamaz', async () => {
    const [, vakit] = YUZEYLER[7];
    const suren = vakit(tazePlanliBildirimOkuyucu);
    await yaz(A.VAKIT_BILDIRIM_AYARLARI, {});
    await Promise.all([suren, vakit(tazePlanliBildirimOkuyucu)]);
    expect(mockPlanli.size).toBe(0);
});

it('takvime yeni toplantı gelirse yakalanır', async () => {
    const takvim = YUZEYLER[6][1];
    await olc(takvim);
    mockEtkinlikler.mockResolvedValue([]);
    await olc(takvim);
    expect(mockPlanli.size).toBe(0);
});

it('ÖLÇÜM: 24 saat (96 tur), sekiz yüzey açık — cihaza yazma en az onda bire iner', async () => {
    const sonuc = { once: 0, sonra: 0 };
    for (const [ad, tur] of YUZEYLER) {
        for (const yol of ['once', 'sonra'] as const) {
            mockPlanli.clear();
            await AsyncStorage.removeItem(`${A.HATIRLATMA_PLAN_KAYDI}_${ad}`);
            for (let t = 0; t < 96; t++) {
                const an = SIMDI.getTime() + t * 15 * DK;
                jest.setSystemTime(an);
                // Vakti gelen bildirim bekleyenlerden düşer.
                for (const [id, b] of mockPlanli) if (b.trigger.date.getTime() <= an) mockPlanli.delete(id);
                const y = await olc(tur, yol === 'once' ? tazePlanliBildirimOkuyucu : undefined);
                sonuc[yol] += y.schedule + y.cancel;
            }
        }
    }
    if (process.env.OLCUM) process.stdout.write(`${JSON.stringify(sonuc)}\n`);
    expect(sonuc.sonra).toBeLessThan(sonuc.once / 10);
}, 30_000);
