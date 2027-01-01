/**
 * Takvim çakışması ayar bölümü (issue #291) — AÇIK RIZA akışı:
 * anahtar özelliği izinsiz AÇMAZ; izin ortak açıklama kartından (`izinAl`) geçer.
 */
import React from 'react';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import { act, fireEvent, render, waitFor } from '@testing-library/react-native';
import takvimCakismaReducer from '../../../store/takvimCakismaSlice';
import {
    takvimCakismaAyarlariniNormalize,
    type TakvimCakismaAyarlari,
} from '../../../../core/takvimCakisma/takvimCakismaAyarlari';

jest.mock('../../../../core/theme', () => ({
    useRenkler: () => ({
        metin: '#111111',
        metinIkincil: '#666666',
        sinir: '#E0E0E0',
        birincil: '#4CAF50',
        birincilMetin: '#FFFFFF',
        arkaplan: '#FAFAFA',
        kartArkaplan: '#FFFFFF',
        bilgi: '#2196F3',
        durum: { uyari: '#FFC107', hata: '#F44336', basarili: '#4CAF50', bilgi: '#2196F3', dikkat: '#E65100' },
        hata: '#F44336',
    }),
}));
jest.mock('../../../../core/feedback', () => ({
    useFeedback: () => ({ butonTiklandiFeedback: jest.fn().mockResolvedValue(undefined) }),
}));
jest.mock('@expo/vector-icons/FontAwesome5', () => 'FontAwesome5');
jest.mock('@expo/vector-icons', () => ({ FontAwesome5: 'FontAwesome5' }));
jest.mock('../../../hooks/useDonanimGeriTusu', () => ({ useDonanimGeriTusu: jest.fn() }));
jest.mock('@react-navigation/native', () => ({ useNavigation: () => ({ navigate: jest.fn() }) }));
jest.mock('../../../../../modules/expo-countdown-notification/src', () => ({
    planlaAnons: jest.fn(),
    sesSec: jest.fn(),
    sesiOnizle: jest.fn(),
    onizlemeyiDurdur: jest.fn(),
    trDestekleniyorMu: () => Promise.resolve(true),
}));
jest.mock('../../../../domain/services/OnizlemeSesServisi', () => ({
    OnizlemeSesServisi: { bildirimSesiniCal: jest.fn(), bitisiniBekle: jest.fn(), temizle: jest.fn() },
}));

let mockDisk: TakvimCakismaAyarlari = takvimCakismaAyarlariniNormalize(null);
jest.mock('../../../../data/local/LocalTakvimCakismaServisi', () => ({
    LocalTakvimCakismaServisi: {
        getAyarlar: jest.fn(async () => mockDisk),
        saveAyarlar: jest.fn(async (a: unknown) => {
            const { takvimCakismaAyarlariniNormalize: normalize } = jest.requireActual(
                '../../../../core/takvimCakisma/takvimCakismaAyarlari'
            );
            mockDisk = normalize(a);
            return true;
        }),
    },
}));
const mockPlanla = jest.fn((..._a: unknown[]) => Promise.resolve());
jest.mock('../../../../domain/services/TakvimCakismaServisi', () => ({
    TakvimCakismaServisi: { getInstance: () => ({ hatirlatmalariGuncelle: (...a: unknown[]) => mockPlanla(...a) }) },
}));
const mockIzinDurumu = jest.fn();
const mockIzinAl = jest.fn(async (..._a: unknown[]) => true);
jest.mock('../../../components/izin/izinAl', () => ({ izinAl: (...a: unknown[]) => mockIzinAl(...a), modalKapansin: async () => undefined, izinHostuBagla: () => () => undefined }));
const mockTakvimListesi = jest.fn();
jest.mock('../../../../domain/services/TakvimEtkinlikOkuyucu', () => ({
    takvimIzinDurumunuOku: (...a: unknown[]) => mockIzinDurumu(...a),
    cakismaTakvimleriniListele: (...a: unknown[]) => mockTakvimListesi(...a),
}));

import { TakvimCakismaBolumu, takvimCakismaYonGerekcesi } from '../TakvimCakismaBolumu';
import rizaReducer from '../../../store/hatirlatmaRizaSlice';

const KONUM = { lat: 41.0, lng: 29.0 };

const kur = (props: { acilistaAc?: boolean } = {}) => {
    const store = configureStore({
        reducer: { takvimCakisma: takvimCakismaReducer, hatirlatmaRiza: rizaReducer, konum: () => ({ koordinatlar: KONUM }) },
    });
    const ekran = render(
        <Provider store={store}>
            <TakvimCakismaBolumu {...props} />
        </Provider>
    );
    return { store, ...ekran };
};

beforeEach(() => {
    jest.clearAllMocks();
    mockDisk = takvimCakismaAyarlariniNormalize(null);
    mockIzinDurumu.mockResolvedValue('verilmedi');
    mockIzinAl.mockResolvedValue(true);
    mockTakvimListesi.mockResolvedValue({
        durum: 'tamam',
        takvimler: [
            { id: 'k1', ad: 'Kişisel', renk: '#4285F4', hesap: 'a@b.c', yakinEtkinlik: 0 },
            { id: 'k2', ad: 'Ailenin takvimi', renk: '#E67C73', hesap: null, yakinEtkinlik: 5 },
        ],
    });
});

describe('TakvimCakismaBolumu', () => {
    it('anahtar önce izni (gerekirse açıklama kartını) bekler; verilince rıza kaydıyla açılır', async () => {
        const { getByLabelText, store } = kur();
        fireEvent(getByLabelText('Takvim çakışması uyarısı'), 'valueChange', true);

        await waitFor(() => expect(store.getState().takvimCakisma.ayarlar.aktif).toBe(true));
        expect(mockIzinAl).toHaveBeenCalledWith('takvim');
        expect(store.getState().takvimCakisma.ayarlar.rizaZamani).toEqual(expect.any(String));
        expect(mockPlanla).toHaveBeenCalledWith(KONUM);
    });

    it('Hatırlatmalar sayfasından "aç" isteğiyle gelinince izin istenir; verilmezse AÇILMAZ', async () => {
        mockIzinAl.mockResolvedValue(false);
        const { store } = kur({ acilistaAc: true });
        await waitFor(() => expect(mockIzinAl).toHaveBeenCalledWith('takvim'));
        expect(store.getState().takvimCakisma.ayarlar.aktif).toBe(false);
    });

    it('açma isteği olmadan izin istenmez', async () => {
        kur();
        await waitFor(() => expect(mockIzinDurumu).toHaveBeenCalled());
        expect(mockIzinAl).not.toHaveBeenCalled();
    });

    it('izin verilmezse hiçbir şey yazılmaz', async () => {
        mockIzinAl.mockResolvedValue(false);
        const { getByLabelText, store } = kur();
        fireEvent(getByLabelText('Takvim çakışması uyarısı'), 'valueChange', true);
        await waitFor(() => expect(mockIzinAl).toHaveBeenCalled());
        expect(store.getState().takvimCakisma.ayarlar.aktif).toBe(false);
        expect(mockDisk.rizaZamani).toBeUndefined();
    });

    it('açıkken izin geri alınmışsa uyarı ve "İzin verin" düğmesi görünür', async () => {
        mockDisk = takvimCakismaAyarlariniNormalize({ aktif: true, rizaZamani: '2026-10-01T00:00:00.000Z' });
        const { findByText, findByLabelText } = kur();
        expect(await findByText('Takvim izni kapalı olduğu için uyarı gönderilemiyor.')).toBeTruthy();
        fireEvent.press(await findByLabelText('Takvim iznini verin'));
        await waitFor(() => expect(mockPlanla).toHaveBeenCalledWith(KONUM));
    });

    it('kapatmak rıza kaydını siler', async () => {
        mockDisk = takvimCakismaAyarlariniNormalize({ aktif: true, rizaZamani: '2026-10-01T00:00:00.000Z' });
        mockIzinDurumu.mockResolvedValue('verildi');
        const { findByText, getByLabelText, store } = kur();
        await findByText('Etkinlik adını gösterin');
        fireEvent(getByLabelText('Takvim çakışması uyarısı'), 'valueChange', false);
        await waitFor(() => expect(store.getState().takvimCakisma.ayarlar.aktif).toBe(false));
        expect(mockDisk.rizaZamani).toBeUndefined();
    });

    it('ortak kart: YÖN GEREKÇESİ ekranda, akış önizlemesi; ad gizliliği açıklaması', async () => {
        mockDisk = takvimCakismaAyarlariniNormalize({ aktif: true, rizaZamani: '2026-10-01T00:00:00.000Z' });
        mockIzinDurumu.mockResolvedValue('verildi');
        const ekran = kur();
        expect(await ekran.findByTestId('yon-sabit-gerekcesi')).toBeTruthy();
        expect(ekran.getByText(takvimCakismaYonGerekcesi())).toBeTruthy();
        expect(ekran.getByText(/Açarsanız ad kilit ekranında da görünür/)).toBeTruthy();
        expect(ekran.getByText(/ilk uyarı etkinlikten 30 dk önce gelir/)).toBeTruthy();
        // Sayılmayan etkinlikler paragraf değil, çip.
        expect(ekran.getByText('Tüm gün')).toBeTruthy();
        fireEvent.press(ekran.getByLabelText('Takvim çakışması akışını önizleyin'));
        expect(ekran.getByText('Takvim çakışması akışı')).toBeTruthy();
    });

    it('STANDART yetenekler adım detayında: iki kanal anahtarı + GERÇEK ALARM; sesli rıza ORTAK kayda (tek rıza), adsız örnekle', async () => {
        mockDisk = takvimCakismaAyarlariniNormalize({ aktif: true, rizaZamani: '2026-10-01T00:00:00.000Z' });
        mockIzinDurumu.mockResolvedValue('verildi');
        const ekran = kur();
        fireEvent.press(await ekran.findByLabelText(/^Hatırlatma — düzenleyin/));
        // Birleşik modül: iki ANA anahtar + "Gelişmiş" bölümünde gerçek alarm.
        expect(ekran.getByTestId('adim-bildirim-anahtari')).toBeTruthy();
        expect(ekran.getByTestId('adim-alarm-anahtari')).toBeTruthy();
        fireEvent(ekran.getByTestId('adim-sesli-anahtari'), 'valueChange', true);
        expect(ekran.getByText('Sesli okuma açılsın mı?')).toBeTruthy();
        expect(ekran.getAllByText(/Takviminizdeki bir etkinlik öğle vaktine denk geliyor/).length).toBeGreaterThan(0);
        fireEvent.press(ekran.getByLabelText('Sesli okumayı açın'));
        await waitFor(() => expect(mockDisk.adimlar[0].kanallar).toEqual({ bildirim: true, sesli: true }));
        expect(ekran.store.getState().hatirlatmaRiza.kayit.sesliOnayi).toBe(true);
        expect(mockDisk.sesliOnayi).toBeUndefined();
        // Takvim rızası korunur (sesli rızası ayrı alan).
        expect(mockDisk.rizaZamani).toBe('2026-10-01T00:00:00.000Z');
        expect(mockDisk.aktif).toBe(true);
    });

    it('kapatmak sesli/alarm rızasını SİLMEZ (yalnız takvim rızası)', async () => {
        mockDisk = takvimCakismaAyarlariniNormalize({
            aktif: true,
            rizaZamani: '2026-10-01T00:00:00.000Z',
            sesliOnayi: true,
            alarmOnayi: true,
        });
        mockIzinDurumu.mockResolvedValue('verildi');
        const { findByText, getByLabelText, store } = kur();
        await findByText('Etkinlik adını gösterin');
        fireEvent(getByLabelText('Takvim çakışması uyarısı'), 'valueChange', false);
        await waitFor(() => expect(store.getState().takvimCakisma.ayarlar.aktif).toBe(false));
        expect(mockDisk).toMatchObject({ sesliOnayi: true, alarmOnayi: true });
        expect(mockDisk.rizaZamani).toBeUndefined();
    });
});

describe('TakvimCakismaBolumu — İngilizce', () => {
    const YASAKLI = ['Takvim', 'dk\\b', 'kala', 'Kapat', 'Bildirim', 'Tekrar', 'Vakit', 'vakit'];
    it('açık bölüm (izin kapalı satırı dahil) İngilizce', async () => {
        const { ingilizceyeGec, turkceKalanlar } = require('../../../../__tests__/yardimci/ingilizceDenetimi') as typeof import('../../../../__tests__/yardimci/ingilizceDenetimi');
        const geri = ingilizceyeGec();
        try {
            mockDisk = takvimCakismaAyarlariniNormalize({ aktif: true, rizaZamani: '2026-10-01T00:00:00.000Z' });
            const e = kur();
            await e.findByText('Show the event name');
            expect(turkceKalanlar(e.toJSON() as never, YASAKLI)).toEqual([]);
        } finally {
            act(() => geri());
        }
    });

    it('SAYILAN TAKVİMLER: varsayılan "Tümü"; işareti kaldırılan takvim diske dışlama olarak yazılır, özet "1 / 2" olur', async () => {
        mockDisk = takvimCakismaAyarlariniNormalize({ aktif: true, rizaZamani: '2026-10-01T00:00:00.000Z' });
        mockIzinDurumu.mockResolvedValue('verildi');
        const ekran = kur();
        expect(await ekran.findByText('Tümü')).toBeTruthy();
        fireEvent.press(ekran.getByTestId('takvim-secim-satiri'));
        // Hangi takvimin uyarı ürettiği satırda görünür.
        expect(ekran.getByText('7 günde 5 etkinlik')).toBeTruthy();
        expect(ekran.getByText('7 günde etkinlik yok')).toBeTruthy();
        fireEvent.press(ekran.getByTestId('takvim-secim-k2'));
        // Taslak: her dokunuşta yazılmaz.
        expect(mockDisk.haricTakvimler).toBeUndefined();
        fireEvent.press(ekran.getByTestId('takvim-secim-tamam'));
        await waitFor(() => expect(mockDisk.haricTakvimler).toEqual(['k2']));
        expect(await ekran.findByText('1 / 2')).toBeTruthy();
        expect(mockPlanla).toHaveBeenCalled();
    });

    it('SAYILAN TAKVİMLER: hepsinin işareti kalkınca uyarı gelmeyeceği söylenir', async () => {
        mockDisk = takvimCakismaAyarlariniNormalize({ aktif: true, rizaZamani: '2026-10-01T00:00:00.000Z' });
        mockIzinDurumu.mockResolvedValue('verildi');
        const ekran = kur();
        fireEvent.press(await ekran.findByTestId('takvim-secim-satiri'));
        await ekran.findByTestId('takvim-secim-k1');
        fireEvent.press(ekran.getByTestId('takvim-secim-k1'));
        fireEvent.press(ekran.getByTestId('takvim-secim-k2'));
        expect(ekran.getByText('Hiçbiri seçili değil, uyarı gelmez')).toBeTruthy();
    });
});
