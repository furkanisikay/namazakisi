/**
 * Arka Plan Gorev Servisi - Sinif yonetimi + gorev govdesi testleri
 *
 * Bu dosya, ArkaplanGorevKonumCanlandirma.test.ts'nin KAPSAMADIGI yollari test eder:
 *  - ArkaplanGorevServisi sinifi (singleton, kaydetVeBaslat, durdur, durumKontrol, durumAciklamasi)
 *  - BILDIRIM_YENILEME_GOREVI gorev govdesi (TaskManager.defineTask'a verilen geri cagri):
 *    muhafiz ayarlari yok/devre disi/aktif yollari, koordinat secimi, hata -> Failed.
 *
 * Konum-canlandirma davranisi (arkaplandanKonumTakibiniYenidenBaslat) zaten
 * komsu dosyada kapsanmistir; burada gorev govdesi icin ADIM-1 mock'lanir.
 */

import * as TaskManager from 'expo-task-manager';
import * as BackgroundFetch from 'expo-background-fetch';

// ---- In-memory AsyncStorage mock (konvansiyon: mock-onekli kapanis disi degisken) ----
const mockDepo = new Map<string, string>();
jest.mock('@react-native-async-storage/async-storage', () => ({
    setItem: jest.fn((anahtar: string, deger: string) => {
        mockDepo.set(anahtar, deger);
        return Promise.resolve();
    }),
    getItem: jest.fn((anahtar: string) =>
        Promise.resolve(mockDepo.has(anahtar) ? mockDepo.get(anahtar)! : null)
    ),
    removeItem: jest.fn((anahtar: string) => {
        mockDepo.delete(anahtar);
        return Promise.resolve();
    }),
}));

// expo-location: gorev govdesinin ADIM-1'i (arkaplandanKonumTakibiniYenidenBaslat)
// erken donsun diye takip ayarlari okunmadiginda hicbir sey yapmaz.
jest.mock('../../../data/local/yerBilgisi', () => ({ yerBilgisiniBul: jest.fn() }));
jest.mock('expo-location', () => ({
    getForegroundPermissionsAsync: jest.fn(() => Promise.resolve({ status: 'granted' })),
    getBackgroundPermissionsAsync: jest.fn(() => Promise.resolve({ status: 'granted' })),
    startLocationUpdatesAsync: jest.fn(() => Promise.resolve()),
    stopLocationUpdatesAsync: jest.fn(() => Promise.resolve()),
    Accuracy: { Lowest: 1, Low: 2, Balanced: 3, High: 4, Highest: 5 },
    ActivityType: { Other: 1 },
}));

jest.mock('expo-task-manager', () => ({
    defineTask: jest.fn(),
    isTaskRegisteredAsync: jest.fn(() => Promise.resolve(false)),
}));

jest.mock('expo-background-fetch', () => ({
    registerTaskAsync: jest.fn(() => Promise.resolve()),
    unregisterTaskAsync: jest.fn(() => Promise.resolve()),
    getStatusAsync: jest.fn(() => Promise.resolve(3)),
    BackgroundFetchResult: {
        NewData: 2,
        NoData: 1,
        Failed: 3,
    },
    BackgroundFetchStatus: {
        Restricted: 1,
        Denied: 2,
        Available: 3,
    },
}));

// Muhafiz servisi: yapilandirVePlanla'ya gecen ayarlari yakalayabilmek icin
// sabit bir spy referansi tut.
const mockYapilandirVePlanla = jest.fn<Promise<void>, [unknown]>(() =>
    Promise.resolve()
);
jest.mock('../ArkaplanMuhafizServisi', () => ({
    ArkaplanMuhafizServisi: {
        getInstance: jest.fn(() => ({
            yapilandirVePlanla: mockYapilandirVePlanla,
        })),
    },
}));

// Konuma bagli yayma noktasi; gercek modul notifee/native koprulerini cektigi
// icin fabrikali mock SART (AGENTS.md: requireNativeModule jest'te yoktur).
jest.mock('../KonumDegisikligiServisi', () => ({
    konumDegistiUygula: jest.fn(() => Promise.resolve()),
}));

// Seri sayaci: gercek modul notifee + native countdown koprusunu ceker -> fabrikali
// mock SART. Ayarlarin ham depolamadan hazirlandigi yol da ayri mock'lanir ki
// gorevin SIRASI (muhafiz erken donuslerinden ONCE) test edilebilsin.
const mockSeriSayacPlanla = jest.fn<Promise<void>, [unknown]>(() => Promise.resolve());
jest.mock('../SeriSayacBildirimServisi', () => ({
    SeriSayacBildirimServisi: {
        getInstance: jest.fn(() => ({ yapilandirVePlanla: mockSeriSayacPlanla })),
    },
}));
const mockSeriSayacHazirla = jest.fn(() =>
    Promise.resolve({ aktif: true, hedef: new Date(), seriBugunTamMi: false })
);
jest.mock('../SeriSayacHazirlayici', () => ({
    seriSayacAyarlariniHazirla: (...args: unknown[]) => mockSeriSayacHazirla(...(args as [])),
}));

// Gun sonu seri hatirlatmasi (issue #272): tarihli tetikler → 15 dk gorevi tazeler.
const mockGunSonuGuncelle = jest.fn((..._a: unknown[]) => Promise.resolve());
jest.mock('../GunSonuHatirlaticiServisi', () => ({
    gunSonuHatirlatmalariniGuncelle: (...a: unknown[]) => mockGunSonuGuncelle(...a),
}));

// "Camide kılacağım" (issue #292): tarihli 7/3 günlük pencere → 15 dk görevi tazeler.
const mockCamiyeGitGuncelle = jest.fn((..._a: unknown[]) => Promise.resolve());
jest.mock('../CamiyeGitHatirlatmaServisi', () => ({
    CamiyeGitHatirlatmaServisi: {
        getInstance: () => ({ hatirlatmalariGuncelle: (...a: unknown[]) => mockCamiyeGitGuncelle(...a) }),
    },
}));

const mockVakitBildirimGuncelle = jest.fn((..._a: unknown[]) => Promise.resolve());
jest.mock('../VakitBildirimYoneticiServisi', () => ({
    VakitBildirimYoneticiServisi: {
        getInstance: () => ({ bildirimleriGuncelle: (...a: unknown[]) => mockVakitBildirimGuncelle(...a) }),
    },
}));

// Cihazlar arası eşitleme (issue #288): görev onu TEMBEL require ile çağırır.
const mockArkaplandaEsitle = jest.fn((): Promise<{ tur: string }> => Promise.resolve({ tur: 'kapali' }));
jest.mock('../EsitlemeServisi', () => ({
    EsitlemeServisi: { arkaplandaEsitle: () => mockArkaplandaEsitle() },
}));

import {
    ArkaplanGorevServisi,
    BILDIRIM_YENILEME_GOREVI,
} from '../ArkaplanGorevServisi';
import type { MuhafizMatrisi } from '../../../core/muhafiz/matrisTipleri';
import { eskidenMatriseGoc } from '../../../core/muhafiz/muhafizGoc';

const MUHAFIZ_AYARLARI_ANAHTAR = 'muhafiz_ayarlari';
const KONUM_DEPOLAMA_ANAHTARI = '@namaz_akisi/konum_ayarlari';

/**
 * TaskManager.defineTask import sirasinda (modul yuklenirken) BIR KEZ cagrilir.
 * Gorev geri cagrisini import sonrasi HEMEN yakala; cunku beforeEach'teki
 * jest.clearAllMocks() defineTask.mock.calls'u temizler (gorev tekrar kaydedilmez,
 * modul yalnizca ilk import'ta calisir) -> sonradan okunursa kayit kaybolur.
 */
const gorevGeriCagrisi: () => Promise<number> = (() => {
    const cagrilar = (TaskManager.defineTask as jest.Mock).mock.calls;
    const kayit = cagrilar.find(([ad]) => ad === BILDIRIM_YENILEME_GOREVI);
    if (!kayit) {
        throw new Error('BILDIRIM_YENILEME_GOREVI gorevi defineTask ile kaydedilmemis');
    }
    return kayit[1] as () => Promise<number>;
})();

function gorevGeriCagrisiniAl(): () => Promise<number> {
    return gorevGeriCagrisi;
}

beforeEach(() => {
    mockDepo.clear();
    jest.clearAllMocks();
});

// =====================================================================
// BOLUM A: ArkaplanGorevServisi sinifi
// =====================================================================
describe('ArkaplanGorevServisi sinifi', () => {
    describe('getInstance (singleton)', () => {
        it('her cagrida ayni instance dondurmeli', () => {
            const a = ArkaplanGorevServisi.getInstance();
            const b = ArkaplanGorevServisi.getInstance();
            expect(a).toBe(b);
        });
    });

    describe('kaydetVeBaslat', () => {
        it('gorev kayitli degilse background fetch kaydetmeli ve true donmeli', async () => {
            (TaskManager.isTaskRegisteredAsync as jest.Mock).mockResolvedValue(false);

            const sonuc = await ArkaplanGorevServisi.getInstance().kaydetVeBaslat();

            expect(sonuc).toBe(true);
            // Davranis: dogru gorev adi + dogru zamanlama parametreleriyle kayit
            expect(BackgroundFetch.registerTaskAsync).toHaveBeenCalledTimes(1);
            expect(BackgroundFetch.registerTaskAsync).toHaveBeenCalledWith(
                BILDIRIM_YENILEME_GOREVI,
                expect.objectContaining({
                    minimumInterval: 15 * 60, // 15 dk -> saniye
                    stopOnTerminate: false,
                    startOnBoot: true,
                })
            );
        });

        it('gorev zaten kayitliysa yeniden kaydetmemeli ama true donmeli', async () => {
            (TaskManager.isTaskRegisteredAsync as jest.Mock).mockResolvedValue(true);

            const sonuc = await ArkaplanGorevServisi.getInstance().kaydetVeBaslat();

            expect(sonuc).toBe(true);
            expect(BackgroundFetch.registerTaskAsync).not.toHaveBeenCalled();
        });

        it('kayit sirasinda hata olursa false donmeli (firlatmamali)', async () => {
            (TaskManager.isTaskRegisteredAsync as jest.Mock).mockResolvedValue(false);
            (BackgroundFetch.registerTaskAsync as jest.Mock).mockRejectedValue(
                new Error('register failed')
            );

            const sonuc = await ArkaplanGorevServisi.getInstance().kaydetVeBaslat();

            expect(sonuc).toBe(false);
        });
    });

    describe('durdur', () => {
        it('gorev kayitliysa unregister cagirmali', async () => {
            (TaskManager.isTaskRegisteredAsync as jest.Mock).mockResolvedValue(true);

            await ArkaplanGorevServisi.getInstance().durdur();

            expect(BackgroundFetch.unregisterTaskAsync).toHaveBeenCalledWith(
                BILDIRIM_YENILEME_GOREVI
            );
        });

        it('gorev kayitli degilse unregister cagrilmamali', async () => {
            (TaskManager.isTaskRegisteredAsync as jest.Mock).mockResolvedValue(false);

            await ArkaplanGorevServisi.getInstance().durdur();

            expect(BackgroundFetch.unregisterTaskAsync).not.toHaveBeenCalled();
        });

        it('durdurma hatasi olursa firlatmamali (sessiz yutmali)', async () => {
            (TaskManager.isTaskRegisteredAsync as jest.Mock).mockResolvedValue(true);
            (BackgroundFetch.unregisterTaskAsync as jest.Mock).mockRejectedValue(
                new Error('unregister failed')
            );

            await expect(
                ArkaplanGorevServisi.getInstance().durdur()
            ).resolves.toBeUndefined();
        });
    });

    describe('durumKontrol', () => {
        it('kayitli durumu ve background fetch status degerini dondurmeli', async () => {
            (TaskManager.isTaskRegisteredAsync as jest.Mock).mockResolvedValue(true);
            (BackgroundFetch.getStatusAsync as jest.Mock).mockResolvedValue(
                BackgroundFetch.BackgroundFetchStatus.Available
            );

            const durum = await ArkaplanGorevServisi.getInstance().durumKontrol();

            expect(durum).toEqual({
                kayitli: true,
                status: BackgroundFetch.BackgroundFetchStatus.Available,
            });
        });

        it('gorev kayitli degilken kayitli:false dondurmeli', async () => {
            (TaskManager.isTaskRegisteredAsync as jest.Mock).mockResolvedValue(false);
            (BackgroundFetch.getStatusAsync as jest.Mock).mockResolvedValue(
                BackgroundFetch.BackgroundFetchStatus.Denied
            );

            const durum = await ArkaplanGorevServisi.getInstance().durumKontrol();

            expect(durum.kayitli).toBe(false);
            expect(durum.status).toBe(BackgroundFetch.BackgroundFetchStatus.Denied);
        });
    });

    describe('durumAciklamasi', () => {
        it('Restricted icin kisitli aciklamasi vermeli', () => {
            expect(
                ArkaplanGorevServisi.durumAciklamasi(
                    BackgroundFetch.BackgroundFetchStatus.Restricted
                )
            ).toBe('Kısıtlı - Sistem tarafından engelleniyor');
        });

        it('Denied icin reddedildi aciklamasi vermeli', () => {
            expect(
                ArkaplanGorevServisi.durumAciklamasi(
                    BackgroundFetch.BackgroundFetchStatus.Denied
                )
            ).toBe('Reddedildi - Kullanıcı izin vermedi');
        });

        it('Available icin kullanilabilir aciklamasi vermeli', () => {
            expect(
                ArkaplanGorevServisi.durumAciklamasi(
                    BackgroundFetch.BackgroundFetchStatus.Available
                )
            ).toBe('Kullanılabilir');
        });

        it('bilinmeyen/null status icin "Bilinmiyor" donmeli', () => {
            expect(
                ArkaplanGorevServisi.durumAciklamasi(
                    null as unknown as BackgroundFetch.BackgroundFetchStatus
                )
            ).toBe('Bilinmiyor');
        });
    });
});

// =====================================================================
// BOLUM B: BILDIRIM_YENILEME_GOREVI gorev govdesi (ADIM 2)
// =====================================================================
describe('BILDIRIM_YENILEME_GOREVI gorev govdesi', () => {
    it('muhafiz ayarlari yoksa NoData donmeli ve planlama yapmamali', async () => {
        const gorev = gorevGeriCagrisiniAl();

        const sonuc = await gorev();

        expect(sonuc).toBe(BackgroundFetch.BackgroundFetchResult.NoData);
        expect(mockYapilandirVePlanla).not.toHaveBeenCalled();
    });

    it('muhafiz devre disiysa (aktif:false) NoData donmeli ve planlama yapmamali', async () => {
        mockDepo.set(MUHAFIZ_AYARLARI_ANAHTAR, JSON.stringify({ aktif: false }));
        const gorev = gorevGeriCagrisiniAl();

        const sonuc = await gorev();

        expect(sonuc).toBe(BackgroundFetch.BackgroundFetchResult.NoData);
        expect(mockYapilandirVePlanla).not.toHaveBeenCalled();
    });

    it('muhafiz aktif + konum ayarlarinda koordinat varsa o koordinatla planlamali ve NewData donmeli', async () => {
        mockDepo.set(
            MUHAFIZ_AYARLARI_ANAHTAR,
            JSON.stringify({
                aktif: true,
                esikler: { seviye1: 45, seviye2: 25, seviye3: 10, seviye4: 3 },
                sikliklar: { seviye1: 15, seviye2: 10, seviye3: 5, seviye4: 1 },
            })
        );
        mockDepo.set(
            KONUM_DEPOLAMA_ANAHTARI,
            JSON.stringify({ koordinatlar: { lat: 39.92, lng: 32.85 } }) // Ankara
        );
        const gorev = gorevGeriCagrisiniAl();

        const sonuc = await gorev();

        expect(sonuc).toBe(BackgroundFetch.BackgroundFetchResult.NewData);
        expect(mockYapilandirVePlanla).toHaveBeenCalledTimes(1);
        const gecenAyar = mockYapilandirVePlanla.mock.calls[0][0] as unknown as {
            aktif: boolean;
            koordinatlar: { lat: number; lng: number };
            matris: MuhafizMatrisi;
        };
        // Konum slice'indaki koordinat kullanilmali (muhafiz koordinati degil)
        expect(gecenAyar.koordinatlar).toEqual({ lat: 39.92, lng: 32.85 });
        expect(gecenAyar.aktif).toBe(true);
        // Faz 3: eski global esik/siklik MATRISE cevrilerek tasinmali (5 vakit x 4 seviye)
        const ogle = gecenAyar.matris.ogle.seviyeler;
        expect(ogle).toHaveLength(4);
        expect(ogle[0].esikDk).toBe(45);
        expect(ogle[0].siklik).toEqual({ herDk: 15 });
        expect(ogle[3].esikDk).toBe(3);
        expect(ogle[3].siklik).toEqual({ herDk: 1 });
    });

    it('diskteki MATRIS varsa o kullanilir (ekranda kurulan ayar bayat global esiklerle EZILMEZ)', async () => {
        // Faz 2 ekrani yalniz `matris` yazar; `esikler`/`sikliklar` bayat kalir.
        // Bu gorev bayat globalleri okursa kullanicinin vakit bazli ayari kaybolur.
        const matris = eskidenMatriseGoc({
            esikler: { seviye1: 45, seviye2: 25, seviye3: 10, seviye4: 3 },
            sikliklar: { seviye1: 15, seviye2: 10, seviye3: 5, seviye4: 1 },
        });
        matris.ikindi.seviyeler[0].esikDk = 99; // kullanicinin vakte ozel ayari
        matris.ikindi.seviyeler[0].kanallar = {};

        mockDepo.set(
            MUHAFIZ_AYARLARI_ANAHTAR,
            JSON.stringify({
                aktif: true,
                // BAYAT global alanlar (matristen farkli) — kullanilmamali
                esikler: { seviye1: 5, seviye2: 4, seviye3: 3, seviye4: 2 },
                sikliklar: { seviye1: 1, seviye2: 1, seviye3: 1, seviye4: 1 },
                matris,
            })
        );
        const gorev = gorevGeriCagrisiniAl();

        await gorev();

        const gecenAyar = mockYapilandirVePlanla.mock.calls[0][0] as unknown as { matris: MuhafizMatrisi };
        expect(gecenAyar.matris.ikindi.seviyeler[0].esikDk).toBe(99);
        expect(gecenAyar.matris.ikindi.seviyeler[0].kanallar).toEqual({});
        // Bayat global esik (5) SIZMAMALI
        expect(gecenAyar.matris.ogle.seviyeler[0].esikDk).toBe(45);
    });

    it('konum ayarlari yoksa ama muhafiz ayarinda koordinat varsa (geriye uyumluluk) onu kullanmali', async () => {
        mockDepo.set(
            MUHAFIZ_AYARLARI_ANAHTAR,
            JSON.stringify({
                aktif: true,
                koordinatlar: { lat: 38.42, lng: 27.14 }, // Izmir - eski format
            })
        );
        // KONUM_DEPOLAMA_ANAHTARI bilerek yazilmadi
        const gorev = gorevGeriCagrisiniAl();

        const sonuc = await gorev();

        expect(sonuc).toBe(BackgroundFetch.BackgroundFetchResult.NewData);
        const gecenAyar = mockYapilandirVePlanla.mock.calls[0][0] as unknown as {
            koordinatlar: { lat: number; lng: number };
        };
        expect(gecenAyar.koordinatlar).toEqual({ lat: 38.42, lng: 27.14 });
    });

    it('hicbir yerde koordinat yoksa varsayilan Istanbul koordinatini kullanmali', async () => {
        mockDepo.set(MUHAFIZ_AYARLARI_ANAHTAR, JSON.stringify({ aktif: true }));
        const gorev = gorevGeriCagrisiniAl();

        const sonuc = await gorev();

        expect(sonuc).toBe(BackgroundFetch.BackgroundFetchResult.NewData);
        const gecenAyar = mockYapilandirVePlanla.mock.calls[0][0] as unknown as {
            koordinatlar: { lat: number; lng: number };
        };
        expect(gecenAyar.koordinatlar).toEqual({ lat: 41.0082, lng: 28.9784 });
    });

    it('esikler/sikliklar eksikse varsayilan esik ve siklik degerlerine dusmeli', async () => {
        // aktif:true ama esikler ve sikliklar HIC yok -> tum fallback dallari calisir
        mockDepo.set(MUHAFIZ_AYARLARI_ANAHTAR, JSON.stringify({ aktif: true }));
        const gorev = gorevGeriCagrisiniAl();

        await gorev();

        const gecenAyar = mockYapilandirVePlanla.mock.calls[0][0] as unknown as {
            matris: MuhafizMatrisi;
        };
        // Uretim varsayilanlari (UygulamaSabitleri degil, gorev icindeki sabitler):
        // esik fallback: 45/25/10/3 ; siklik fallback: 15/10/5/1
        // Matris ve esik/siklik YOKKEN bu varsayilanlardan matris turetilmeli.
        expect(gecenAyar.matris).toEqual(
            eskidenMatriseGoc({
                esikler: { seviye1: 45, seviye2: 25, seviye3: 10, seviye4: 3 },
                sikliklar: { seviye1: 15, seviye2: 10, seviye3: 5, seviye4: 1 },
            })
        );
    });

    it('planlama sirasinda hata olursa Failed donmeli (firlatmamali)', async () => {
        mockDepo.set(MUHAFIZ_AYARLARI_ANAHTAR, JSON.stringify({ aktif: true }));
        mockYapilandirVePlanla.mockRejectedValueOnce(new Error('planlama patladi'));
        const gorev = gorevGeriCagrisiniAl();

        const sonuc = await gorev();

        expect(sonuc).toBe(BackgroundFetch.BackgroundFetchResult.Failed);
    });

    it('bozuk JSON (parse hatasi) durumunda Failed donmeli', async () => {
        mockDepo.set(MUHAFIZ_AYARLARI_ANAHTAR, '{ bozuk json');
        const gorev = gorevGeriCagrisiniAl();

        const sonuc = await gorev();

        expect(sonuc).toBe(BackgroundFetch.BackgroundFetchResult.Failed);
        expect(mockYapilandirVePlanla).not.toHaveBeenCalled();
    });
});

// =====================================================================
// SERI SAYACI (Faz 5b / YENI-3) — ozelligin yasayip yasamayacagi bu cagriya bagli
// =====================================================================
describe('gorev govdesi > seri sayaci tazelemesi', () => {
    it('gorev kostugunda seri sayaci hedefiyle kurulur', async () => {
        mockDepo.set(
            MUHAFIZ_AYARLARI_ANAHTAR,
            JSON.stringify({ aktif: true, koordinatlar: { lat: 41, lng: 29 } })
        );

        await gorevGeriCagrisiniAl()();

        expect(mockSeriSayacHazirla).toHaveBeenCalledTimes(1);
        expect(mockSeriSayacPlanla).toHaveBeenCalledWith(
            expect.objectContaining({ aktif: true, seriBugunTamMi: false })
        );
    });

    /**
     * CUMA NOBETCISININ IKIZI. Gorev, muhafiz ayari yoksa/kapaliysa NoData ile
     * ERKEN DONER; seri sayaci muhafizdan bagimsiz bir ozelliktir. Cagri o
     * donuslerden SONRAYA konsaydi muhafizi kapatan kullanicida sayac hic
     * tazelenmez ve sessizce olurdu.
     */
    it('MUHAFIZ AYARI YOKKEN de tazelenir (erken donusten ONCE cagrilir)', async () => {
        const sonuc = await gorevGeriCagrisiniAl()();

        expect(sonuc).toBe(BackgroundFetch.BackgroundFetchResult.NoData);
        expect(mockYapilandirVePlanla).not.toHaveBeenCalled();
        expect(mockSeriSayacPlanla).toHaveBeenCalledTimes(1);
    });

    it('MUHAFIZ KAPALIYKEN de tazelenir', async () => {
        mockDepo.set(MUHAFIZ_AYARLARI_ANAHTAR, JSON.stringify({ aktif: false }));

        await gorevGeriCagrisiniAl()();

        expect(mockSeriSayacPlanla).toHaveBeenCalledTimes(1);
    });

    it('seri sayaci patlarsa muhafiz planlamasi DUSMEZ', async () => {
        mockSeriSayacHazirla.mockRejectedValueOnce(new Error('depolama patladi'));
        mockDepo.set(
            MUHAFIZ_AYARLARI_ANAHTAR,
            JSON.stringify({ aktif: true, koordinatlar: { lat: 41, lng: 29 } })
        );

        const sonuc = await gorevGeriCagrisiniAl()();

        expect(sonuc).not.toBe(BackgroundFetch.BackgroundFetchResult.Failed);
        expect(mockYapilandirVePlanla).toHaveBeenCalled();
    });
});

// =====================================================================
// GUN SONU SERI HATIRLATMASI (issue #272) — DAILY degil TARIHLI tetik → tazelenmeli
// =====================================================================
describe('gorev govdesi > gun sonu hatirlatmasi tazelemesi', () => {
    it('MUHAFIZ AYARI YOKKEN de tazelenir (erken donusten ONCE cagrilir)', async () => {
        const sonuc = await gorevGeriCagrisiniAl()();

        expect(sonuc).toBe(BackgroundFetch.BackgroundFetchResult.NoData);
        expect(mockGunSonuGuncelle).toHaveBeenCalledTimes(1);
    });

    it('diskteki konumla cagrilir', async () => {
        mockDepo.set(
            KONUM_DEPOLAMA_ANAHTARI,
            JSON.stringify({ koordinatlar: { lat: 39.9, lng: 41.27 } })
        );

        await gorevGeriCagrisiniAl()();

        expect(mockGunSonuGuncelle).toHaveBeenCalledWith(
            { lat: 39.9, lng: 41.27 },
            undefined,
            undefined,
            expect.objectContaining({ oku: expect.any(Function) })
        );
    });

    it('D-15: gun sonu ile camiye gitme AYNI tur ici bekleyen okuyucusunu paylasir', async () => {
        await gorevGeriCagrisiniAl()();
        const gunSonuOkuyucu = mockGunSonuGuncelle.mock.calls[0][3];
        const camiyeOkuyucu = mockCamiyeGitGuncelle.mock.calls[0][1];
        expect(gunSonuOkuyucu).toBeDefined();
        expect(camiyeOkuyucu).toBe(gunSonuOkuyucu);
    });

    it('gun sonu patlarsa muhafiz planlamasi DUSMEZ', async () => {
        mockGunSonuGuncelle.mockRejectedValueOnce(new Error('x'));
        mockDepo.set(
            MUHAFIZ_AYARLARI_ANAHTAR,
            JSON.stringify({ aktif: true, koordinatlar: { lat: 41, lng: 29 } })
        );

        const sonuc = await gorevGeriCagrisiniAl()();

        expect(sonuc).not.toBe(BackgroundFetch.BackgroundFetchResult.Failed);
        expect(mockYapilandirVePlanla).toHaveBeenCalled();
    });
});

describe('gorev govdesi > "vakit girdi" bildirimleri', () => {
    it('muhafiz ayari yokken de diskteki konumla ve tur ici okuyucuyla tazelenir', async () => {
        mockDepo.set(KONUM_DEPOLAMA_ANAHTARI, JSON.stringify({ koordinatlar: { lat: 39.9, lng: 41.27 } }));
        await gorevGeriCagrisiniAl()();
        expect(mockVakitBildirimGuncelle).toHaveBeenCalledWith(
            { lat: 39.9, lng: 41.27 },
            expect.objectContaining({ degismediyseAtla: true })
        );
    });

    it('konum yokken eldeki plana dokunmaz', async () => {
        mockVakitBildirimGuncelle.mockClear();
        mockDepo.set(KONUM_DEPOLAMA_ANAHTARI, JSON.stringify({ koordinatlar: { lat: 0, lng: 0 } }));
        await gorevGeriCagrisiniAl()();
        expect(mockVakitBildirimGuncelle).not.toHaveBeenCalled();
    });
});

// =====================================================================
// "CAMIDE KILACAGIM" (issue #292) — tarihli pencere, muhafizdan BAGIMSIZ
// =====================================================================
describe('gorev govdesi > camiye gitme hatirlatmasi tazelemesi', () => {
    it('MUHAFIZ AYARI YOKKEN de diskteki konumla tazelenir (erken donusten ONCE)', async () => {
        mockDepo.set(
            KONUM_DEPOLAMA_ANAHTARI,
            JSON.stringify({ koordinatlar: { lat: 39.9, lng: 41.27 } })
        );

        const sonuc = await gorevGeriCagrisiniAl()();

        expect(sonuc).toBe(BackgroundFetch.BackgroundFetchResult.NoData);
        expect(mockCamiyeGitGuncelle).toHaveBeenCalledTimes(1);
        expect(mockCamiyeGitGuncelle).toHaveBeenCalledWith(
            { lat: 39.9, lng: 41.27 },
            expect.objectContaining({ oku: expect.any(Function) })
        );
    });

    it('patlarsa muhafiz planlamasi DUSMEZ', async () => {
        mockCamiyeGitGuncelle.mockRejectedValueOnce(new Error('x'));
        mockDepo.set(
            MUHAFIZ_AYARLARI_ANAHTAR,
            JSON.stringify({ aktif: true, koordinatlar: { lat: 41, lng: 29 } })
        );

        const sonuc = await gorevGeriCagrisiniAl()();

        expect(sonuc).not.toBe(BackgroundFetch.BackgroundFetchResult.Failed);
        expect(mockYapilandirVePlanla).toHaveBeenCalled();
    });
});

// =====================================================================
// CAMIDEYIM / NAMAZ MODU — Rahatsiz Etmeyin ust sureden uzun ACIK KALMAZ
// =====================================================================
describe('gorev govdesi > Namaz modu suresi gecen kaynaklar', () => {
    // Global moduleNameMapper mock'u (__mocks__/expo-cami-geofence.js). `require`
    // ŞART: `jest.requireMock` burada servisin gördüğünden AYRI bir örnek döndürür.
    const kopru = require('../../../../modules/expo-cami-geofence/src') as {
        camiModuluVarMi: jest.Mock;
        suresiGecenleriTemizle: jest.Mock;
        izlemeyiTazele: jest.Mock;
    };

    afterEach(() => {
        kopru.camiModuluVarMi.mockReturnValue(false);
    });

    it('MUHAFIZ AYARI ve KONUM YOKKEN de her turda temizlik cagrilir', async () => {
        kopru.camiModuluVarMi.mockReturnValue(true);

        const sonuc = await gorevGeriCagrisiniAl()();

        expect(sonuc).toBe(BackgroundFetch.BackgroundFetchResult.NoData);
        expect(kopru.suresiGecenleriTemizle).toHaveBeenCalledTimes(1);
        // Konum yokken izleme tazelenmez ama temizlik yine de yapildi.
        expect(kopru.izlemeyiTazele).not.toHaveBeenCalled();
    });
});

/**
 * CİHAZLAR ARASI EŞİTLEME (issue #288) — muhafızdan bağımsızdır, erken dönüşlerden
 * ÖNCE koşmalı; patlaması planlamayı düşürmemeli.
 */
describe('gorev govdesi > cihazlar arasi esitleme', () => {
    beforeEach(() => {
        mockArkaplandaEsitle.mockReset();
        mockArkaplandaEsitle.mockResolvedValue({ tur: 'kapali' });
    });

    it('MUHAFIZ AYARI YOKKEN de esitleme turu kosar (erken donusten ONCE)', async () => {
        const sonuc = await gorevGeriCagrisiniAl()();

        expect(sonuc).toBe(BackgroundFetch.BackgroundFetchResult.NoData);
        expect(mockArkaplandaEsitle).toHaveBeenCalledTimes(1);
    });

    it('esitleme patlarsa muhafiz planlamasi DUSMEZ', async () => {
        mockArkaplandaEsitle.mockRejectedValueOnce(new Error('x'));
        mockDepo.set(
            MUHAFIZ_AYARLARI_ANAHTAR,
            JSON.stringify({ aktif: true, koordinatlar: { lat: 41, lng: 29 } })
        );

        const sonuc = await gorevGeriCagrisiniAl()();

        expect(sonuc).not.toBe(BackgroundFetch.BackgroundFetchResult.Failed);
        expect(mockYapilandirVePlanla).toHaveBeenCalled();
    });

    it('indirilen veride muhafiz planlamasi esitlemeden SONRA calisir', async () => {
        mockArkaplandaEsitle.mockResolvedValueOnce({ tur: 'indirildi' });
        mockDepo.set(
            MUHAFIZ_AYARLARI_ANAHTAR,
            JSON.stringify({ aktif: true, koordinatlar: { lat: 41, lng: 29 } })
        );

        await gorevGeriCagrisiniAl()();

        expect(mockArkaplandaEsitle.mock.invocationCallOrder[0]).toBeLessThan(
            mockYapilandirVePlanla.mock.invocationCallOrder[0]
        );
    });
});
