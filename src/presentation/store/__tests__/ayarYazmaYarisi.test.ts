/**
 * Hatırlatma ayarları kaydedildikten sonra saniyelerce yeniden planlama bekler. O sırada
 * gelen ikinci değişiklik ilkini diskten SİLMEMELİ: her dilim gerçek diskle koşulur,
 * planlama askıda tutulur.
 */
import { configureStore, type Reducer } from '@reduxjs/toolkit';
import AsyncStorage from '@react-native-async-storage/async-storage';

const mockBekleyenler: (() => void)[] = [];
const mockPlanla = jest.fn(() => new Promise<void>((c) => { mockBekleyenler.push(c); }));
// Import'lar `const`lardan önce koşar: fonksiyon bildirimi + tembel çağrı.
function mockServis() {
    const planla = () => mockPlanla();
    return { getInstance: () => ({ hatirlatmalariGuncelle: planla, bildirimleriGuncelle: planla }) };
}
jest.mock('../../../domain/services/CumaHatirlatmaServisi', () => ({ CumaHatirlatmaServisi: mockServis() }));
jest.mock('../../../domain/services/CamiyeGitHatirlatmaServisi', () => ({ CamiyeGitHatirlatmaServisi: mockServis() }));
jest.mock('../../../domain/services/YatisHatirlatmaServisi', () => ({ YatisHatirlatmaServisi: mockServis() }));
jest.mock('../../../domain/services/TakvimCakismaServisi', () => ({ TakvimCakismaServisi: mockServis() }));
jest.mock('../../../domain/services/OrucHatirlatmaServisi', () => ({ OrucHatirlatmaServisi: mockServis() }));
jest.mock('../../../domain/services/VakitBildirimYoneticiServisi', () => ({ VakitBildirimYoneticiServisi: mockServis() }));
jest.mock('../../../domain/services/GunSonuHatirlaticiServisi', () => ({
    gunSonuHatirlatmalariniGuncelle: () => mockPlanla(),
    uygulamaImsakSaglayici: jest.fn(),
}));

import cuma, { cumaHatirlatmaAyariniGuncelle, cumaHatirlatmaAyarlariniYukle } from '../cumaHatirlatmaSlice';
import camiyeGit, { camiyeGitAyariniGuncelle, camiyeGitAyarlariniYukle } from '../camiyeGitSlice';
import yatis, { yatisHatirlatmaAyariniGuncelle, yatisHatirlatmaAyarlariniYukle } from '../yatisHatirlatmaSlice';
import takvimCakisma, { takvimCakismaAyariniGuncelle, takvimCakismaAyarlariniYukle } from '../takvimCakismaSlice';
import oruc, { orucAyariniGuncelle, orucAyarlariniYukle } from '../orucSlice';
import type { OrucGunleri } from '../../../core/oruc/orucAyarlari';
import seri, { seriAyarlariniGuncelle, seriVerileriniYukle } from '../seriSlice';
import vakitSayac, { vakitSayacAyariniGuncelle, vakitSayacAyarlariniYukle } from '../vakitSayacSlice';
import takvim, { takvimAyarlariniGuncelle, takvimAyarlariniYukle } from '../takvimSlice';
import vakitBildirim, { vakitBildirimAyariniGuncelle, vakitBildirimAyarlariniYukle } from '../vakitBildirimSlice';

const ORUC_GUNLERI: OrucGunleri = { ramazan: true, haftaGunleri: [1, 4], tarihler: [], haric: [] };

interface Senaryo {
    dilim: string;
    reducer: unknown;
    ilk: () => unknown;
    ikinci: () => unknown;
    yukle: () => unknown;
    beklenen: Record<string, unknown>;
}

const SENARYOLAR: Senaryo[] = [
    { dilim: 'cumaHatirlatma', reducer: cuma, ilk: () => cumaHatirlatmaAyariniGuncelle({ oncedenDk: 45 }), ikinci: () => cumaHatirlatmaAyariniGuncelle({ aktif: true }), yukle: () => cumaHatirlatmaAyarlariniYukle(), beklenen: { oncedenDk: 45, aktif: true } },
    { dilim: 'camiyeGit', reducer: camiyeGit, ilk: () => camiyeGitAyariniGuncelle({ yurumeDk: 25 }), ikinci: () => camiyeGitAyariniGuncelle({ aktif: true }), yukle: () => camiyeGitAyarlariniYukle(), beklenen: { yurumeDk: 25, aktif: true } },
    { dilim: 'yatisHatirlatma', reducer: yatis, ilk: () => yatisHatirlatmaAyariniGuncelle({ saat: 21 }), ikinci: () => yatisHatirlatmaAyariniGuncelle({ aktif: true }), yukle: () => yatisHatirlatmaAyarlariniYukle(), beklenen: { saat: 21, aktif: true } },
    { dilim: 'takvimCakisma', reducer: takvimCakisma, ilk: () => takvimCakismaAyariniGuncelle({ baslikGoster: true }), ikinci: () => takvimCakismaAyariniGuncelle({ sesliOnayi: true }), yukle: () => takvimCakismaAyarlariniYukle(), beklenen: { baslikGoster: true, sesliOnayi: true } },
    { dilim: 'oruc', reducer: oruc, ilk: () => orucAyariniGuncelle({ gunler: ORUC_GUNLERI }), ikinci: () => orucAyariniGuncelle({ aktif: true }), yukle: () => orucAyarlariniYukle(), beklenen: { gunler: ORUC_GUNLERI, aktif: true } },
    { dilim: 'seri', reducer: seri, ilk: () => seriAyarlariniGuncelle({ ayarlar: { tamGunEsigi: 3 } }), ikinci: () => seriAyarlariniGuncelle({ ayarlar: { gunSonuBildirimAktif: false } }), yukle: () => seriVerileriniYukle(), beklenen: { tamGunEsigi: 3, gunSonuBildirimAktif: false } },
    { dilim: 'vakitBildirim', reducer: vakitBildirim, ilk: () => vakitBildirimAyariniGuncelle({ vakit: 'imsak', aktif: true }), ikinci: () => vakitBildirimAyariniGuncelle({ vakit: 'ogle', aktif: true }), yukle: () => vakitBildirimAyarlariniYukle(), beklenen: { imsak: true, ogle: true } },
    { dilim: 'vakitSayac', reducer: vakitSayac, ilk: () => vakitSayacAyariniGuncelle({ sayacBaslangicSeviyesi: 3 }), ikinci: () => vakitSayacAyariniGuncelle({ aktif: true }), yukle: () => vakitSayacAyarlariniYukle(), beklenen: { sayacBaslangicSeviyesi: 3, aktif: true } },
    { dilim: 'takvim', reducer: takvim, ilk: () => takvimAyarlariniGuncelle({ kaciGunIlerisi: 60 }), ikinci: () => takvimAyarlariniGuncelle({ aktif: true }), yukle: () => takvimAyarlariniYukle(), beklenen: { kaciGunIlerisi: 60, aktif: true } },
];

beforeEach(async () => {
    mockBekleyenler.length = 0;
    await AsyncStorage.clear();
});

const mikroBosalt = () => new Promise((c) => setTimeout(c, 20));

describe.each(SENARYOLAR)('$dilim', ({ dilim, reducer, ilk, ikinci, yukle, beklenen }) => {
    const kur = () =>
        configureStore({
            reducer: {
                [dilim]: reducer as Reducer,
                konum: () => ({ koordinatlar: null }),
            },
            middleware: (v) => v({ serializableCheck: false }),
        });

    it.each([
        ['ilk değişikliğin planlaması sürerken', true],
        ['aynı anda', false],
    ])('%s gelen ikinci değişiklik ilkini silmez', async (_ad, bekle) => {
        const store = kur();
        const gonder = store.dispatch as (a: unknown) => Promise<unknown>;
        const ayarlar = () => (store.getState() as Record<string, { ayarlar: unknown }>)[dilim].ayarlar;
        const bir = gonder(ilk());
        if (bekle) await mikroBosalt();
        const iki = gonder(ikinci());
        await mikroBosalt();
        // Planlamayı sırayla bitir: geç biten ilk istek de yeni değişikliği geri almamalı.
        while (mockBekleyenler.length > 0) {
            mockBekleyenler.pop()!();
            await mikroBosalt();
        }
        await Promise.all([bir, iki]);
        expect(ayarlar()).toMatchObject(beklenen);

        const yeniden = kur();
        await (yeniden.dispatch as (a: unknown) => Promise<unknown>)(yukle());
        expect((yeniden.getState() as Record<string, { ayarlar: unknown }>)[dilim].ayarlar).toMatchObject(beklenen);
    });
});
