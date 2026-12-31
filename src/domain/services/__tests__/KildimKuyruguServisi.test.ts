/**
 * Ortak "Kıldım" kuyruğu (issue #269 → #275/#276): saat, widget, hızlı ayarlar ve
 * kısayoldan gelen işaretlemeler bildirimdeki "Kıldım" ile AYNI gövdeden işlenir.
 * Native modül `NativeModules.KildimKuyrugu` mock'lanır; platform AÇIKÇA seçilir
 * (jest varsayılanı iOS — AGENTS.md).
 */
import { NativeModules, Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { DEPOLAMA_ANAHTARLARI, NamazAdi } from '../../../core/constants/UygulamaSabitleri';
import { bugunuAl } from '../../../core/utils/TarihYardimcisi';
import { widgetVerisiOlustur } from '../../../core/widget/widgetYuku';

jest.mock('@react-native-async-storage/async-storage', () => ({ getItem: jest.fn() }));
jest.mock('../../../core/utils/Logger', () => ({
    Logger: { warn: jest.fn(), error: jest.fn(), info: jest.fn(), debug: jest.fn() },
}));
const mockGunGetir = jest.fn();
jest.mock('../../../data/local/LocalNamazServisi', () => ({
    localNamazlariGetir: (...a: unknown[]) => mockGunGetir(...a),
}));
const mockKuyruktanKildim = jest.fn();
jest.mock('../BildirimServisi', () => ({
    BildirimServisi: {
        getInstance: () => ({
            kuyruktanKildimIsle: (...a: unknown[]) => mockKuyruktanKildim(...a),
            kuyruktanGeriAl: (...a: unknown[]) => mockGeriAl(...a),
        }),
    },
}));
const mockGeriAl = jest.fn();
const mockNafileKildim = jest.fn();
jest.mock('../NafileHatirlatmaServisi', () => ({
    NafileHatirlatmaServisi: { getInstance: () => ({ kildimIsle: (...a: unknown[]) => mockNafileKildim(...a) }) },
}));
const mockKilinanlariYaz = jest.fn();
jest.mock('../WidgetServisi', () => ({
    WidgetServisi: { getInstance: () => ({ kilinanlariYaz: () => mockKilinanlariYaz() }) },
}));
const mockWearGonder = jest.fn();
jest.mock('../WearSenkronServisi', () => ({
    WearSenkronServisi: { getInstance: () => ({ gonder: () => mockWearGonder() }) },
}));

import { KildimKuyruguServisi } from '../KildimKuyruguServisi';

const modul = {
    bekleyenleriAl: jest.fn(() => Promise.resolve('[]')),
    tamamlandi: jest.fn(() => Promise.resolve()),
    basarisiz: jest.fn(() => Promise.resolve()),
};
const servis = KildimKuyruguServisi.getInstance();
const ISTANBUL = { lat: 41.0082, lng: 28.9784 };

const konumKur = (koordinatlar: { lat: number; lng: number } | null = ISTANBUL) =>
    (AsyncStorage.getItem as jest.Mock).mockImplementation(async (k: string) =>
        k === DEPOLAMA_ANAHTARLARI.KONUM_AYARLARI && koordinatlar ? JSON.stringify({ koordinatlar }) : null
    );

beforeEach(() => {
    jest.clearAllMocks();
    servis.__testIcinSifirla();
    jest.replaceProperty(Platform, 'OS', 'android');
    (NativeModules as Record<string, unknown>).KildimKuyrugu = modul;
    modul.bekleyenleriAl.mockResolvedValue('[]');
    mockKuyruktanKildim.mockResolvedValue(undefined);
    mockKilinanlariYaz.mockResolvedValue(undefined);
    mockWearGonder.mockResolvedValue(undefined);
    mockGunGetir.mockResolvedValue({ basarili: true, veri: { tarih: bugunuAl(), namazlar: [] } });
});
afterEach(() => jest.restoreAllMocks());

describe('bekleyenleriIsle', () => {
    it('her kaynaktan öğeyi bildirim "Kıldım" gövdesinden işler, sonra widget ve saati tazeler', async () => {
        modul.bekleyenleriAl.mockResolvedValue(
            JSON.stringify([
                { id: 'a', tarih: bugunuAl(), vakit: 'ogle', kaynak: 'widget', ms: 1000 },
                { id: 'b', tarih: bugunuAl(), vakit: 'ikindi', kaynak: 'qs' },
                { id: 'c', tarih: bugunuAl(), vakit: 'aksam' }, // eski saat öğesi: kaynaksız
            ])
        );
        await servis.bekleyenleriIsle();
        expect(mockKuyruktanKildim).toHaveBeenNthCalledWith(1, 'ogle', bugunuAl(), 'widget', new Date(1000));
        expect(mockKuyruktanKildim).toHaveBeenNthCalledWith(2, 'ikindi', bugunuAl(), 'qs', undefined);
        expect(mockKuyruktanKildim).toHaveBeenNthCalledWith(3, 'aksam', bugunuAl(), 'wear', undefined);
        expect(modul.tamamlandi).toHaveBeenCalledTimes(3);
        // Headless bağlamda dinleyici kurulmamış olabilir → AÇIKÇA tazelenir.
        expect(mockKilinanlariYaz).toHaveBeenCalledTimes(1);
        expect(mockWearGonder).toHaveBeenCalledTimes(1);
    });

    it('saatteki "Geri al" Kıldım gövdesine GİTMEZ, işaret kaldırılıp saat tazelenir', async () => {
        modul.bekleyenleriAl.mockResolvedValue(
            JSON.stringify([{ id: 'geri_x', tarih: bugunuAl(), vakit: 'ogle', kaynak: 'wear', ms: 5, geri: true }])
        );
        await servis.bekleyenleriIsle();
        expect(mockGeriAl).toHaveBeenCalledWith('ogle', bugunuAl(), 5);
        expect(mockKuyruktanKildim).not.toHaveBeenCalled();
        expect(modul.tamamlandi).toHaveBeenCalledWith('geri_x');
        expect(mockWearGonder).toHaveBeenCalledTimes(1);
    });

    it('başarısız öğe kuyrukta kalır (basarisiz), diğerleri işlenmeye devam eder', async () => {
        modul.bekleyenleriAl.mockResolvedValue(
            JSON.stringify([{ id: 'a', tarih: bugunuAl(), vakit: 'ogle' }, { id: 'b', tarih: bugunuAl(), vakit: 'aksam' }])
        );
        mockKuyruktanKildim.mockRejectedValueOnce(new Error('disk'));
        await servis.bekleyenleriIsle();
        expect(modul.basarisiz).toHaveBeenCalledWith('a');
        expect(modul.tamamlandi).not.toHaveBeenCalledWith('a');
        expect(modul.tamamlandi).toHaveBeenCalledWith('b');
    });

    it('eşzamanlı çağrılar TEK turu paylaşır (headless + ön plan olayı): öğe bir kez işlenir', async () => {
        modul.bekleyenleriAl.mockResolvedValueOnce(JSON.stringify([{ id: 'a', tarih: bugunuAl(), vakit: 'ogle' }]));
        await Promise.all([servis.bekleyenleriIsle(), servis.bekleyenleriIsle()]);
        expect(mockKuyruktanKildim).toHaveBeenCalledTimes(1);
    });

    it('tur sürerken gelen öğe beklemez, aynı çağrıda işlenir', async () => {
        const oge = (id: string, vakit: string) => JSON.stringify([{ id, tarih: bugunuAl(), vakit }]);
        modul.bekleyenleriAl.mockResolvedValueOnce(oge('a', 'ogle')).mockResolvedValueOnce(oge('b', 'ikindi'));
        let ikinci: Promise<void> | undefined;
        mockKuyruktanKildim.mockImplementationOnce(async () => {
            ikinci = servis.bekleyenleriIsle();
        });
        await servis.bekleyenleriIsle();
        await ikinci;
        expect(modul.tamamlandi.mock.calls).toEqual([['a'], ['b']]);
        expect(modul.bekleyenleriAl).toHaveBeenCalledTimes(2);
    });

    it('boş kuyrukta hiçbir şey tazelenmez', async () => {
        await servis.bekleyenleriIsle();
        expect(mockKilinanlariYaz).not.toHaveBeenCalled();
    });

    it('bozuk kuyruk JSON çökertmez', async () => {
        modul.bekleyenleriAl.mockResolvedValue('{bozuk');
        await expect(servis.bekleyenleriIsle()).resolves.toBeUndefined();
        expect(mockKuyruktanKildim).not.toHaveBeenCalled();
    });

    it('iOS / modül yoksa no-op', async () => {
        jest.replaceProperty(Platform, 'OS', 'ios');
        await servis.bekleyenleriIsle();
        expect(modul.bekleyenleriAl).not.toHaveBeenCalled();
    });

    it('iOS: Siri "Şu anki vakti kıldım" kuyruğu AYNI gövdeden işlenir (issue #279)', async () => {
        jest.replaceProperty(Platform, 'OS', 'ios');
        const siri = {
            bekleyenleriAl: jest.fn(() =>
                Promise.resolve(JSON.stringify([{ id: 's1', tarih: bugunuAl(), vakit: 'imsak', kaynak: 'siri' }]))
            ),
            tamamlandi: jest.fn(() => Promise.resolve()),
            basarisiz: jest.fn(() => Promise.resolve()),
        };
        const kopru = require('../../../../modules/expo-siri-kisayollari/src');
        kopru.siriKildimKuyrugu.mockReturnValue(siri);
        try {
            await servis.bekleyenleriIsle();
        } finally {
            kopru.siriKildimKuyrugu.mockReturnValue(null);
        }
        expect(modul.bekleyenleriAl).not.toHaveBeenCalled();
        expect(mockKuyruktanKildim).toHaveBeenCalledWith('imsak', bugunuAl(), 'siri', undefined);
        expect(siri.tamamlandi).toHaveBeenCalledWith('s1');
        expect(mockKilinanlariYaz).toHaveBeenCalledTimes(1);
    });
});

describe('nafile kuyruğu (issue #273, native NafileKildimIsleyici)', () => {
    const nafileModul = {
        ...modul,
        nafileBekleyenleriAl: jest.fn(() => Promise.resolve('[]')),
        nafileTamamlandi: jest.fn(() => Promise.resolve()),
        nafileBasarisiz: jest.fn(() => Promise.resolve()),
    };
    beforeEach(() => {
        (NativeModules as Record<string, unknown>).KildimKuyrugu = nafileModul;
        nafileModul.nafileBekleyenleriAl.mockResolvedValue('[]');
        nafileModul.nafileTamamlandi.mockResolvedValue(undefined);
        mockNafileKildim.mockResolvedValue(undefined);
    });

    it('nafile öğesi YALNIZ susturma hafızasına gider — farz kaydı ASLA yazılmaz', async () => {
        nafileModul.nafileBekleyenleriAl.mockResolvedValue(
            JSON.stringify([{ id: '2026-10-13_kusluk', tarih: '2026-10-13', tur: 'kusluk', deneme: 0 }])
        );
        await servis.bekleyenleriIsle();
        expect(mockNafileKildim).toHaveBeenCalledWith('2026-10-13', 'kusluk');
        expect(nafileModul.nafileTamamlandi).toHaveBeenCalledWith('2026-10-13_kusluk');
        expect(mockKuyruktanKildim).not.toHaveBeenCalled();
        // Nafile kılınmışlığı widget/saati etkilemez.
        expect(mockKilinanlariYaz).not.toHaveBeenCalled();
    });

    it('farz ve nafile kuyrukları aynı turda birlikte boşalır', async () => {
        nafileModul.bekleyenleriAl.mockResolvedValue(JSON.stringify([{ id: 'a', tarih: bugunuAl(), vakit: 'ogle' }]));
        nafileModul.nafileBekleyenleriAl.mockResolvedValue(
            JSON.stringify([{ id: '2026-10-12_teheccud', tarih: '2026-10-12', tur: 'teheccud' }])
        );
        await servis.bekleyenleriIsle();
        expect(mockKuyruktanKildim).toHaveBeenCalledWith('ogle', bugunuAl(), 'wear', undefined);
        expect(mockNafileKildim).toHaveBeenCalledWith('2026-10-12', 'teheccud');
    });

    it('bilinmeyen tür ve bozuk öğe işlenmez; bozuk JSON çökertmez', async () => {
        nafileModul.nafileBekleyenleriAl.mockResolvedValue(
            JSON.stringify([{ id: 'x', tarih: '2026-10-13', tur: 'ogle' }, null, { id: 'y' }])
        );
        await servis.bekleyenleriIsle();
        expect(mockNafileKildim).not.toHaveBeenCalled();
        nafileModul.nafileBekleyenleriAl.mockResolvedValue('{bozuk');
        await expect(servis.bekleyenleriIsle()).resolves.toBeUndefined();
    });

    it('başarısız öğe kuyrukta kalır (nafileBasarisiz)', async () => {
        nafileModul.nafileBekleyenleriAl.mockResolvedValue(
            JSON.stringify([{ id: '2026-10-13_evvabin', tarih: '2026-10-13', tur: 'evvabin' }])
        );
        mockNafileKildim.mockRejectedValueOnce(new Error('disk'));
        await servis.bekleyenleriIsle();
        expect(nafileModul.nafileBasarisiz).toHaveBeenCalledWith('2026-10-13_evvabin');
        expect(nafileModul.nafileTamamlandi).not.toHaveBeenCalled();
    });

    it('eski ikili (nafile yöntemleri yok) farz kuyruğunu yine boşaltır', async () => {
        (NativeModules as Record<string, unknown>).KildimKuyrugu = modul;
        modul.bekleyenleriAl.mockResolvedValue(JSON.stringify([{ id: 'a', tarih: bugunuAl(), vakit: 'ogle' }]));
        await servis.bekleyenleriIsle();
        expect(mockKuyruktanKildim).toHaveBeenCalledTimes(1);
        expect(mockNafileKildim).not.toHaveBeenCalled();
    });
});

describe('simdikiVaktiKildim (namazakisi://kildim)', () => {
    const vakitler = () => widgetVerisiOlustur(ISTANBUL, bugunuAl()).vakitler;
    const an = (vakit: string, tarih: string) => vakitler().find((v) => v.vakit === vakit && v.tarih === tarih)!.ms;

    it('içinde bulunulan vakti bildirim "Kıldım" gövdesinden işaretler', async () => {
        konumKur();
        const sonuc = await servis.simdikiVaktiKildim(an('ogle', bugunuAl()) + 60_000);
        expect(sonuc).toEqual({ tur: 'isaretlendi', vakitAdi: NamazAdi.Ogle });
        expect(mockKuyruktanKildim).toHaveBeenCalledWith('ogle', bugunuAl(), 'kisayol');
    });

    it("sabah vakti kayda 'imsak' olarak gider", async () => {
        konumKur();
        await servis.simdikiVaktiKildim(an('sabah', bugunuAl()) + 60_000);
        expect(mockKuyruktanKildim).toHaveBeenCalledWith('imsak', bugunuAl(), 'kisayol');
    });

    it('zaten kılınmışsa yeniden yazmaz (yalnız işaretler, geri almaz)', async () => {
        konumKur();
        mockGunGetir.mockResolvedValue({
            basarili: true,
            veri: { tarih: bugunuAl(), namazlar: [{ namazAdi: NamazAdi.Ikindi, tamamlandi: true }] },
        });
        const sonuc = await servis.simdikiVaktiKildim(an('ikindi', bugunuAl()) + 60_000);
        expect(sonuc).toEqual({ tur: 'zatenKilindi', vakitAdi: NamazAdi.Ikindi });
        expect(mockKuyruktanKildim).not.toHaveBeenCalled();
    });

    it('güneş→öğle arasında işaretlemez, sıradaki vakti söyler', async () => {
        konumKur();
        const sonuc = await servis.simdikiVaktiKildim(an('gunes', bugunuAl()) + 60_000);
        expect(sonuc).toEqual({ tur: 'vakitYok', siradakiAdi: NamazAdi.Ogle, girisMs: an('ogle', bugunuAl()) });
        expect(mockKuyruktanKildim).not.toHaveBeenCalled();
    });

    it('değerlendirme HİÇBİR ŞEY yazmaz; onaydan sonra aday işaretlenir', async () => {
        konumKur();
        const simdi = an('ogle', bugunuAl()) + 60_000;
        const d = await servis.simdikiVaktiDegerlendir(simdi);
        expect(d).toEqual({ tur: 'aday', vakitAdi: NamazAdi.Ogle, kayitVakti: 'ogle', tarih: bugunuAl() });
        expect(mockKuyruktanKildim).not.toHaveBeenCalled();
        if (d.tur !== 'aday') throw new Error('aday bekleniyordu');
        expect(await servis.adayiIsaretle(d, simdi)).toEqual({ tur: 'isaretlendi', vakitAdi: NamazAdi.Ogle });
        expect(mockKuyruktanKildim).toHaveBeenCalledWith('ogle', bugunuAl(), 'kisayol');
    });

    it('onay beklerken vakit değiştiyse işaretlemez', async () => {
        konumKur();
        const d = await servis.simdikiVaktiDegerlendir(an('ogle', bugunuAl()) + 60_000);
        if (d.tur !== 'aday') throw new Error('aday bekleniyordu');
        const sonuc = await servis.adayiIsaretle(d, an('ikindi', bugunuAl()) + 60_000);
        expect(sonuc).toEqual({ tur: 'vakitDegisti' });
        expect(mockKuyruktanKildim).not.toHaveBeenCalled();
    });

    it('konum yoksa / (0,0) ise hiçbir şey yazmaz', async () => {
        konumKur({ lat: 0, lng: 0 });
        expect(await servis.simdikiVaktiKildim()).toEqual({ tur: 'konumYok' });
        konumKur(null);
        expect(await servis.simdikiVaktiKildim()).toEqual({ tur: 'konumYok' });
        expect(mockKuyruktanKildim).not.toHaveBeenCalled();
    });
});
