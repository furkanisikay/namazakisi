/**
 * İlk kurulum (iki soru, seccadeli): davranış sözleşmesi
 *  - izin ÖNCE okunur; zaten verilmişse sistem sorusu HİÇ açılmaz,
 *  - konum bulununca / şehre dokununca ikinci soruya geçilir, saatler o yere göre yazılır,
 *  - ayarlar son cevapta yazılır, bayrak en son; hata ekranda,
 *  - sesli okuma ve alarm rızası burada YAZILMAZ; gece sessizliği açık yazılır,
 *  - "Şimdi değil" ana ekranda "Açın" bandıyla söylenir.
 */
import React from 'react';
import { act, fireEvent, render, waitFor } from '@testing-library/react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Location from 'expo-location';
import * as Notifications from 'expo-notifications';

jest.mock('@expo/vector-icons/FontAwesome5', () => {
    const { Text } = require('react-native');
    return (p: { name: string }) => <Text>{`ikon:${p.name}`}</Text>;
});
jest.mock('react-native-safe-area-context', () => {
    const { View } = require('react-native');
    return { SafeAreaView: (p: { children?: React.ReactNode }) => <View>{p.children}</View>, useSafeAreaInsets: () => ({ top: 24, bottom: 0, left: 0, right: 0 }) };
});
const RENKLER = {
    arkaplan: '#FAFAFA',
    kartArkaplan: '#FFFFFF',
    metin: '#212121',
    metinIkincil: '#757575',
    sinir: '#E0E0E0',
    birincil: '#4CAF50',
    birincilMetin: '#FFFFFF',
    basarili: '#4CAF50',
    dikkat: '#E65100',
    bilgi: '#2196F3',
    hata: '#F44336',
};
jest.mock('../../../core/theme', () => ({ useRenkler: () => RENKLER, useTema: () => ({ koyuMu: false }) }));
jest.mock('../../hooks/useHareketAzalt', () => ({ useHareketAzalt: () => true }));
const mockDispatch = jest.fn((_a: unknown) => ({ unwrap: () => Promise.resolve() }));
const mockDurum = { hesap: { ayar: { profil: 'diyanet' }, yuklendi: true, yukleniyor: false } };
jest.mock('react-redux', () => ({ useDispatch: () => mockDispatch, useSelector: (f: (s: unknown) => unknown) => f(mockDurum) }));
jest.mock('../../store/konumYayma', () => ({ konumuYay: () => ({ type: 'test/yay' }) }));
jest.mock('../../store/hesapSlice', () => ({ hesapAyariniKaydet: (a: unknown) => ({ type: 'test/hesap', payload: a }) }));
const mockKualaLumpur = { ad: 'Kuala Lumpur', ascii: 'kuala lumpur', lat: 3.139, lng: 101.687, ulke: 'MY', bolge: 'Kuala Lumpur', saatDilimi: 'Asia/Kuala_Lumpur', nufus: 1 };
const mockBaku = { ad: 'Baku', ascii: 'baku', lat: 40.41, lng: 49.87, ulke: 'AZ', bolge: 'Baku', saatDilimi: 'Asia/Baku', nufus: 1 };
/** Dünya şehri seçicisinin seçtiği şehir (varsayılan Kuala Lumpur). */
const mockSecilen = { sehir: mockKualaLumpur };
jest.mock('../../components/DunyaSehirSecici', () => {
    const { Text } = require('react-native');
    return {
        DunyaSehirSecici: ({ onSec }: { onSec: (s: unknown) => void }) => (
            <Text testID="dunya-sehir-sec" onPress={() => onSec(mockSecilen.sehir)}>
                Şehir seçin
            </Text>
        ),
    };
});
const mockAlaniOku = jest.fn();
jest.mock('../../../domain/services/CihazDurumOkuyucu', () => ({ alaniOku: (a: string) => mockAlaniOku(a) }));
jest.mock('../../../core/utils/Logger', () => ({ Logger: { info: jest.fn(), warn: jest.fn(), error: jest.fn(), debug: jest.fn() } }));
jest.mock('../../store/sadeGorunumSlice', () => ({ sadeGorunumuAyarla: (a: boolean) => ({ type: 'test/sade', payload: a }) }));
jest.mock('../../store/hatirlatmaRizaSlice', () => ({ hatirlatmaRizasiVer: (a: unknown) => ({ type: 'test/riza', payload: a }) }));
jest.mock('../../store/cumaHatirlatmaSlice', () => ({ cumaHatirlatmaAyariniGuncelle: (a: unknown) => ({ type: 'test/cuma', payload: a }) }));

const mockBant = jest.fn();
jest.mock('../../components/ortak', () => ({
    ...jest.requireActual('../../components/ortak/useIzinAkisi'),
    geriAlBandiGoster: (i: unknown) => mockBant(i),
}));
const mockGir = jest.fn(async (_poz: unknown) => undefined);
jest.mock('../../components/acilis/acilisDurumu', () => ({ acilisiGec: jest.fn(), seccadedenGir: (p: unknown) => mockGir(p) }));
jest.mock('../../hooks/useKible', () => ({ useKible: () => ({ abone: () => () => undefined }) }));

import { isaretliVakit, KurulumSihirbaziSayfasi } from '../KurulumSihirbaziSayfasi';
import { cekmeAcikligi, seccadeBoyu } from '../KurulumSihirbazi/SeccadeSahnesi';

const izinler: Record<string, string | null> = {};
const navigation = { replace: jest.fn() };

const kur = async () => {
    const ekran = render(<KurulumSihirbaziSayfasi navigation={navigation as never} route={{} as never} />);
    await act(async () => {
        await Promise.resolve();
    });
    return ekran;
};

const rizaEylemleri = () =>
    mockDispatch.mock.calls
        .map((c) => c[0] as { type?: string; payload?: Record<string, unknown> })
        .filter((a) => a?.type === 'test/riza')
        .map((a) => a.payload);

const muhafizEylemi = () =>
    mockDispatch.mock.calls
        .map((c) => c[0] as { type?: string; payload?: Record<string, unknown> })
        .find((a) => a?.type === 'muhafiz/muhafizAyarlariniGuncelle');

const eylemler = () => mockDispatch.mock.calls.map((c) => c[0] as { type?: string; payload?: Record<string, unknown> });

/** Konum (izin var) → haber sorusu. */
const haberSorusunaGit = async (e: Awaited<ReturnType<typeof kur>>) => {
    await act(async () => {
        fireEvent.press(e.getByTestId('konum-bul'));
    });
    await waitFor(() => e.getByTestId('haber-verin'));
};
const bas = async (e: Awaited<ReturnType<typeof kur>>, id: string) =>
    act(async () => {
        fireEvent.press(e.getByTestId(id));
    });

beforeEach(() => {
    jest.clearAllMocks();
    izinler.konumIzni = 'verildi';
    izinler.bildirimIzni = 'verildi';
    mockAlaniOku.mockImplementation(async (a: string) => izinler[a] ?? null);
    mockDispatch.mockImplementation(() => ({ unwrap: () => Promise.resolve() }));
    (Location.getCurrentPositionAsync as jest.Mock).mockResolvedValue({ coords: { latitude: 40.99, longitude: 29.03 } });
    (Location.reverseGeocodeAsync as jest.Mock).mockResolvedValue([{ city: 'İstanbul', district: 'Kadıköy' }]);
    (Location.requestForegroundPermissionsAsync as jest.Mock).mockResolvedValue({ status: 'granted' });
    (AsyncStorage.setItem as jest.Mock).mockResolvedValue(undefined);
});

// Giriş sonrası gecikmeli işler (yayma, bant) sonraki teste sızmasın.
afterEach(async () => {
    if (navigation.replace.mock.calls.length) await new Promise((r) => setTimeout(r, 950));
});

describe('KurulumSihirbaziSayfasi', () => {
    it('konum izni varken tek dokunuşla konum bulunur, sistem sorusu açılmaz, beş vaktin saati yazılır', async () => {
        const e = await kur();
        await haberSorusunaGit(e);
        expect(Location.requestForegroundPermissionsAsync).not.toHaveBeenCalled();
        expect(e.getByText('Kadıköy')).toBeTruthy();
        for (const v of ['imsak', 'ogle', 'ikindi', 'aksam', 'yatsi']) expect(e.getByTestId(`vakit-${v}`)).toBeTruthy();
        expect(e.getByText('Telefonunuzu güneye çevirince kıble bu yönde')).toBeTruthy();
        // Cevap verilmeden hiçbir hatırlatma ayarı yazılmaz.
        expect(AsyncStorage.setItem).not.toHaveBeenCalled();
        expect(muhafizEylemi()).toBeUndefined();
    });

    it('adres sorgusu hiç yanıt vermezse kurulum beklemez, konum adsız kurulur', async () => {
        (Location.reverseGeocodeAsync as jest.Mock).mockReturnValue(new Promise(() => undefined));
        const e = await kur();
        await bas(e, 'konum-bul');
        await waitFor(() => e.getByTestId('haber-verin'), { timeout: 8000 });
        expect(e.getByTestId('vakit-ogle')).toBeTruthy();
    }, 15000);

    it('"Haber verin": Normal düzey, gece sessiz, sesli rıza YOK; bayrak en son; seccadeden girilir', async () => {
        const e = await kur();
        await haberSorusunaGit(e);
        await bas(e, 'haber-verin');
        await waitFor(() => expect(navigation.replace).toHaveBeenCalledWith('MainTabs'));
        expect(Notifications.requestPermissionsAsync).not.toHaveBeenCalled();
        const m = muhafizEylemi();
        expect(m?.payload).toMatchObject({
            aktif: true,
            yogunluk: 'normal',
            geceSessizligi: { aktif: true, baslangicSaat: 23, baslangicDakika: 0 },
            varsayilanOnerisiGoruldu: true,
        });
        expect(m?.payload?.sesliOnayi).toBeUndefined();
        const matris = m?.payload?.matris as { ogle: { seviyeler: { kanallar: Record<string, boolean> }[] } };
        expect(matris.ogle.seviyeler).toHaveLength(3);
        expect(matris.ogle.seviyeler.some((a) => a.kanallar.sesli)).toBe(false);
        expect(rizaEylemleri()).toEqual([]);
        expect(AsyncStorage.setItem).toHaveBeenCalledWith('@namaz_akisi/ilk_kurulum_tamamlandi', 'true');
        // Bütün ayarlar bayraktan önce yazılır; konumun yayılması en sonda gelir.
        await waitFor(() => expect(mockDispatch.mock.calls.at(-1)).toEqual([{ type: 'test/yay' }]), { timeout: 3000 });
        const sira = mockDispatch.mock.invocationCallOrder;
        expect(Math.max(...sira.slice(0, -1))).toBeLessThan((AsyncStorage.setItem as jest.Mock).mock.invocationCallOrder[0]);
        expect(mockGir).toHaveBeenCalledWith(expect.objectContaining({ aci: expect.any(Number), olcekX: expect.any(Number) }));
        expect(mockBant).not.toHaveBeenCalled();
    });

    it('bildirim izni sorulur; verilmezse ayar açık kalır ve bant "Açın" der', async () => {
        izinler.bildirimIzni = 'sorulabilir';
        const e = await kur();
        await haberSorusunaGit(e);
        await bas(e, 'haber-verin');
        await waitFor(() => expect(navigation.replace).toHaveBeenCalled());
        expect(Notifications.requestPermissionsAsync).toHaveBeenCalledTimes(1);
        expect(muhafizEylemi()?.payload?.aktif).toBe(true);
        await waitFor(() => expect(mockBant).toHaveBeenCalledWith(expect.objectContaining({ mesaj: 'Haber vermeyeceğiz.', dugme: 'Açın' })), { timeout: 3000 });
    });

    it('"Şimdi değil" + izin zaten varken (eski Android) hatırlatma KAPALI yazılır; "Açın" geri açar', async () => {
        const e = await kur();
        await haberSorusunaGit(e);
        await bas(e, 'simdi-degil');
        await waitFor(() => expect(navigation.replace).toHaveBeenCalled());
        expect(Notifications.requestPermissionsAsync).not.toHaveBeenCalled();
        expect(muhafizEylemi()?.payload?.aktif).toBe(false);
        expect(AsyncStorage.setItem).toHaveBeenCalledWith('@namaz_akisi/kurulum_onarim_erteleme', expect.stringContaining('bildirimIzni'));
        await waitFor(() => expect(mockBant).toHaveBeenCalled(), { timeout: 3000 });
        mockDispatch.mockClear();
        await act(async () => {
            await (mockBant.mock.calls[0][0] as { geriAl: () => Promise<void> }).geriAl();
        });
        expect(muhafizEylemi()?.payload?.aktif).toBe(true);
        await waitFor(() => expect(mockDispatch.mock.calls.at(-1)).toEqual([{ type: 'test/yay' }]), { timeout: 3000 });
    });

    it('kalıcı konum reddinde sistem sorusu denenmez: şehir listesi ve "Ayarları açın"', async () => {
        izinler.konumIzni = 'reddedildi';
        const e = await kur();
        await bas(e, 'konum-bul');
        await waitFor(() => e.getByTestId('konum-ayarlar'));
        expect(Location.requestForegroundPermissionsAsync).not.toHaveBeenCalled();
        expect(e.getAllByText('Konum izni kapalı. Ayarlardan açabilir ya da şehir seçebilirsiniz.').length).toBeGreaterThan(0);
    });

    it('GPS başarısızsa nedeni yazar; şehre dokunmak yeter, hesap yöntemine dokunulmaz', async () => {
        (Location.getCurrentPositionAsync as jest.Mock).mockRejectedValue(new Error('gps'));
        const e = await kur();
        await bas(e, 'konum-bul');
        await waitFor(() => e.getAllByText('Konumunuz bulunamadı. Şehrinizi seçin.'));
        fireEvent.changeText(e.getByLabelText('Şehir arayın'), 'izmir');
        fireEvent.press(e.getByLabelText('İzmir'));
        await waitFor(() => e.getByTestId('haber-verin'));
        expect(e.getByText('İzmir')).toBeTruthy();
        expect(eylemler().find((a) => a?.type === 'konum/konumAyarlariniGuncelle')?.payload).toMatchObject({ konumModu: 'manuel', ulkeKodu: 'TR', dunyaSehri: null });
        expect(eylemler().find((a) => a?.type === 'test/hesap')).toBeUndefined();
    });

    const dunyaSehriSec = async (e: Awaited<ReturnType<typeof kur>>) => {
        fireEvent.press(e.getByTestId('konum-manuel'));
        fireEvent.press(e.getByTestId('kurulum-bolge-dunya'));
        fireEvent.press(e.getByTestId('dunya-sehir-sec'));
        await waitFor(() => e.getByTestId('haber-verin'));
    };

    it('başka ülkeden şehir seçilince konum ülkesiyle yazılır ve o ülkenin yöntemi kurulur', async () => {
        const e = await kur();
        await dunyaSehriSec(e);
        expect(eylemler().find((a) => a?.type === 'konum/konumAyarlariniGuncelle')?.payload).toMatchObject({
            konumModu: 'manuel',
            seciliIlId: null,
            ulkeKodu: 'MY',
            koordinatlar: { lat: 3.139, lng: 101.687 },
            dunyaSehri: { ad: 'Kuala Lumpur', ulke: 'MY' },
        });
        expect(eylemler().find((a) => a?.type === 'test/hesap')?.payload).toMatchObject({ profil: 'jakim', sorulanUlkeler: ['MY'] });
    });

    it('NÖBETÇİ: ülke değiştirip geri dönünce yöntem yeniden kurulur, ülke iki kez yazılmaz', async () => {
        const e = await kur();
        await dunyaSehriSec(e);
        mockDurum.hesap.ayar = { profil: 'diyanet', sorulanUlkeler: ['MY'] } as never;
        mockDispatch.mockClear();
        fireEvent.press(e.getByTestId('yer'));
        fireEvent.press(e.getByTestId('kurulum-bolge-dunya'));
        fireEvent.press(e.getByTestId('dunya-sehir-sec'));
        mockDurum.hesap.ayar = { profil: 'diyanet' };
        expect(eylemler().find((a) => a?.type === 'test/hesap')?.payload).toMatchObject({ profil: 'jakim', sorulanUlkeler: ['MY'] });
    });

    it('kurulan yöntem saatlerin altında söylenir', async () => {
        mockDurum.hesap.ayar = { profil: 'jakim' };
        const e = await kur();
        await dunyaSehriSec(e);
        mockDurum.hesap.ayar = { profil: 'diyanet' };
        expect(e.getByText('Hesap yöntemi: JAKIM · Asr-ı evvel')).toBeTruthy();
    });

    it('NÖBETÇİ: eşit iki takvimli ülkede (Azerbaycan) yöntem KURULMAZ, karar ana ekrandaki soruya kalır', async () => {
        mockSecilen.sehir = mockBaku;
        try {
            const e = await kur();
            await dunyaSehriSec(e);
            expect(eylemler().find((a) => a?.type === 'konum/konumAyarlariniGuncelle')?.payload).toMatchObject({ ulkeKodu: 'AZ' });
            expect(eylemler().find((a) => a?.type === 'test/hesap')).toBeUndefined();
        } finally {
            mockSecilen.sehir = mockKualaLumpur;
        }
    });

    it('konum alınırken şehir listesine geçilirse geç gelen konum seçimi ezmez', async () => {
        let bitir: (v: unknown) => void = () => undefined;
        (Location.getCurrentPositionAsync as jest.Mock).mockReturnValue(new Promise((c) => (bitir = c)));
        const e = await kur();
        await bas(e, 'konum-bul');
        fireEvent.press(e.getByTestId('konum-manuel'));
        fireEvent.press(e.getByLabelText('Ankara'));
        await act(async () => bitir({ coords: { latitude: 1, longitude: 1 } }));
        expect(e.getByText('Ankara')).toBeTruthy();
        expect(eylemler().filter((a) => a?.type === 'konum/konumAyarlariniGuncelle')).toHaveLength(1);
    });

    it('kayıt hatası ekranda yazılır, ana ekrana geçilmez, yeniden denenebilir', async () => {
        (AsyncStorage.setItem as jest.Mock).mockRejectedValue(new Error('disk'));
        const e = await kur();
        await haberSorusunaGit(e);
        await bas(e, 'haber-verin');
        await waitFor(() => e.getByTestId('kurulum-hata'));
        expect(navigation.replace).not.toHaveBeenCalled();
        expect(e.getByTestId('haber-verin')).toBeEnabled();
    });

    it('NÖBETÇİ: vakit bildirimi yazımı başarısızsa kurulum yine TAMAMLANIR (döngü yok)', async () => {
        const e = await kur();
        await haberSorusunaGit(e);
        mockDispatch.mockImplementation((a: unknown) => ({
            unwrap: () => (typeof a === 'function' ? Promise.reject(new Error('disk')) : Promise.resolve()),
        }));
        await bas(e, 'haber-verin');
        await waitFor(() => expect(navigation.replace).toHaveBeenCalledWith('MainTabs'));
    });
});

it('işaretli vakit ana ekrandakiyle aynıdır (gece yatsı, güneşten sonra öğle)', () => {
    const s = (saat: number) => new Date(2027, 0, 1, saat);
    const v = { fajr: s(6), sunrise: s(8), dhuhr: s(13), asr: s(15), maghrib: s(18), isha: s(19) };
    expect([2, 7, 9, 14, 20].map((saat) => isaretliVakit(v, s(saat)))).toEqual(['yatsi', 'imsak', 'ogle', 'ogle', 'yatsi']);
});

describe('seccade ölçüleri', () => {
    it('Kâbe ile birlikte her açıda ekranda kalır, küçük alanda okunur kalır', () => {
        for (const [alan, en] of [[520, 360], [330, 320], [900, 800], [150, 360]]) {
            const boy = seccadeBoyu(alan, en);
            expect(boy).toBeGreaterThanOrEqual(90);
            expect(boy).toBeLessThanOrEqual(Math.max(90, en - 104));
        }
    });
    it('çekme ilk anda direnir, sonra açılır, sona parmakla varılmaz', () => {
        expect(cekmeAcikligi(0)).toBeCloseTo(0.03);
        expect(cekmeAcikligi(0.1)).toBeLessThan(0.1);
        expect(cekmeAcikligi(0.5)).toBeGreaterThan(0.45);
        expect(cekmeAcikligi(3)).toBe(0.97);
    });
});
