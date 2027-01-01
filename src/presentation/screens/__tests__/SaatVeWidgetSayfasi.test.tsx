/**
 * "Saat ve widget" sayfası — İngilizce çizimde Türkçe metin kalmaz (dil çıkarımı nöbetçisi).
 * Başka alanların bileşenleri (geri sayım bölümü, bileklik rehberi) kendi testlerinde denetlenir.
 */
import React from 'react';
import { act, fireEvent, render, waitFor } from '@testing-library/react-native';
import { Platform, Text } from 'react-native';
import { SaatVeWidgetSayfasi } from '../SaatVeWidgetSayfasi';
import { ingilizceyeGec, turkceKalanlar } from '../../../__tests__/yardimci/ingilizceDenetimi';

jest.mock('../../../core/theme', () => ({
    useRenkler: () => ({ arkaplan: '#fff', kartArkaplan: '#eee', birincil: '#4CAF50', metin: '#333', metinIkincil: '#666', sinir: '#ccc', birincilMetin: '#fff' }),
}));
jest.mock('@react-navigation/native', () => ({ useNavigation: () => ({ navigate: jest.fn() }) }));
jest.mock('@expo/vector-icons/FontAwesome5', () => () => null);
jest.mock('../../hooks/useNowBarOzeti', () => ({ useNowBarOzeti: () => ({ kullanilabilir: true, ozet: 'x' }) }));
jest.mock('../../../domain/services/KildimGuvenServisi', () => ({ KildimGuvenServisi: { kullanilabilirMi: () => true } }));
jest.mock('../../components/ayar/VurguSaglayici', () => ({ VurguSaglayici: ({ children }: { children: React.ReactNode }) => children }));
jest.mock('../../components/ayar/useVurguKurulumu', () => ({ useVurguKurulumu: () => ({ current: null }) }));
jest.mock('../../components/ayar/AyarCapasi', () => ({ AyarCapasi: ({ children }: { children: React.ReactNode }) => children }));
jest.mock('../../components/hatirlatmalar/VakitSayaciBolumu', () => ({ VakitSayaciBolumu: () => null }));
jest.mock('../../components/bildirim/BileklikRehberKarti', () => ({ BileklikRehberKarti: () => null }));
jest.mock('../Ayarlar/AyarSatiri', () => {
    const { Text: T } = require('react-native');
    return { AyarSatiri: ({ baslik, ozet }: { baslik: string; ozet?: string }) => <T>{`${baslik} | ${ozet ?? ''}`}</T> };
});
jest.mock('../../components/ortak/BolumBasligi', () => {
    const { Text: T } = require('react-native');
    return { BolumBasligi: ({ metin }: { metin: string }) => <T>{metin}</T> };
});
jest.mock('../../../../modules/expo-siri-kisayollari/src', () => ({ saatUygulamasiDestekli: () => true }));

jest.mock('../../components/widget/AnaEkranaEkleKarti', () => ({ AnaEkranaEkleKarti: () => null }));
const mockDurum = jest.fn();
const mockEkle = jest.fn();
jest.mock('../../../domain/services/namazKutusu', () => ({ hizliAyarDurumu: () => mockDurum(), hizliAyaraEkle: () => mockEkle() }));
const mockEksik = jest.fn();
const mockMagaza = jest.fn();
jest.mock('../../../domain/services/saatteYukleme', () => ({ saatteUygulamaEksikMi: () => mockEksik(), saatteMagazayiAc: () => mockMagaza() }));
beforeEach(() => {
    mockDurum.mockReset().mockResolvedValue('yok');
    mockEksik.mockReset().mockResolvedValue(false);
    mockEkle.mockReset().mockResolvedValue(true);
    mockMagaza.mockReset().mockResolvedValue(true);
});

const YASAKLI = ['Saat', 'Geri', 'Otomasyon', 'Rutinler'];

describe('SaatVeWidgetSayfasi — İngilizce', () => {
    let geriAl: () => void;
    beforeEach(() => {
        geriAl = ingilizceyeGec();
    });
    afterEach(() => {
        act(() => geriAl());
        jest.restoreAllMocks();
    });

    it.each(['android', 'ios'] as const)('%s: satırlar ve gelişmiş katı', (os) => {
        jest.replaceProperty(Platform, 'OS', os);
        const e = render(<SaatVeWidgetSayfasi />);
        fireEvent.press(e.getByTestId('saat-gelismis'));
        expect(turkceKalanlar(e.toJSON() as never, YASAKLI)).toEqual([]);
        // iPhone'da geri sayım canlı etkinlikler satırındadır, ölü "bu telefonda yok" bölümü çizilmez.
        if (os === 'android') expect(e.getByText('Countdown')).toBeTruthy();
        else expect(e.queryByText('Countdown')).toBeNull();
        expect(e.queryByText('Screen saver | Shows the prayer times while charging') !== null).toBe(os === 'android');
        expect(e.UNSAFE_getAllByType(Text).length).toBeGreaterThan(0);
        e.unmount();
    });

    it('eklenebilir hızlı ayar ve uygulamasız saat satırı, işten sonra onay yazar', async () => {
        jest.replaceProperty(Platform, 'OS', 'android');
        mockDurum.mockResolvedValue('eklenebilir');
        mockEksik.mockResolvedValue(true);
        const e = render(<SaatVeWidgetSayfasi />);
        await waitFor(() => e.getByTestId('hizli-ayar-dugme'));
        await waitFor(() => e.getByTestId('saate-yukle-dugme'));
        expect(turkceKalanlar(e.toJSON() as never, YASAKLI)).toEqual([]);

        // Telefonun penceresinde vazgeçilirse düğme yerinde kalır.
        mockEkle.mockResolvedValueOnce(false);
        fireEvent.press(e.getByTestId('hizli-ayar-dugme'));
        await act(async () => undefined);
        fireEvent.press(e.getByTestId('hizli-ayar-dugme'));
        await waitFor(() => expect(e.queryByTestId('hizli-ayar-dugme')).toBeNull());
        fireEvent.press(e.getByTestId('saate-yukle-dugme'));
        await waitFor(() => expect(e.queryByTestId('saate-yukle-dugme')).toBeNull());
        expect(mockEkle).toHaveBeenCalledTimes(2);
        expect(turkceKalanlar(e.toJSON() as never, YASAKLI)).toEqual([]);
    });
});
