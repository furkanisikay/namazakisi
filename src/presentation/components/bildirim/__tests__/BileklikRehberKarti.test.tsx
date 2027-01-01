/**
 * Bileklik rehberi (issue #287): yalnız Android, seçim, kategori ekranı köprüsü.
 */
import React from 'react';
import { Linking, Platform } from 'react-native';
import { fireEvent, render, waitFor } from '@testing-library/react-native';
import { useRenkler } from '../../../../core/theme';
import { tr } from '../../../../core/dil/sozluk/tr';
import { BileklikRehberKarti, bildirimKategorileriniAc } from '../BileklikRehberKarti';

jest.mock('../../../../core/theme', () => ({ useRenkler: jest.fn() }));
jest.mock('@expo/vector-icons/FontAwesome5', () => {
    const { Text } = require('react-native');
    return (props: { name: string }) => <Text>{props.name}</Text>;
});

const mockCihaz: { samsung: boolean | null } = { samsung: null };
jest.mock('../../../hooks/useCihazDurumu', () => ({
    useCihazDurumu: () => ({ durum: mockCihaz, yenile: jest.fn() }),
}));

jest.mock('../../../../core/feedback', () => ({ useFeedback: () => ({ butonTiklandiFeedback: jest.fn().mockResolvedValue(undefined) }) }));
const mockOku = jest.fn();
const mockYaz = jest.fn();
jest.mock('../../../../data/local/LocalVakitBildirimServisi', () => ({
    LocalVakitBildirimServisi: { getBileklikYalniz: () => mockOku(), saveBileklikYalniz: (y: boolean) => mockYaz(y) },
}));
const mockGuncelle = jest.fn();
jest.mock('../../../../domain/services/VakitBildirimYoneticiServisi', () => ({
    VakitBildirimYoneticiServisi: { getInstance: () => ({ bildirimleriGuncelle: mockGuncelle }) },
}));

const RENKLER = {
    birincil: '#4CAF50',
    arkaplan: '#FAFAFA',
    birincilMetin: '#FFFFFF',
    kartArkaplan: '#FFFFFF',
    metin: '#212121',
    metinIkincil: '#757575',
    sinir: '#E0E0E0',
};

describe('BileklikRehberKarti', () => {
    beforeEach(() => {
        (useRenkler as jest.Mock).mockReturnValue(RENKLER);
        jest.restoreAllMocks();
        mockOku.mockReset().mockResolvedValue(false);
        mockYaz.mockReset().mockResolvedValue(undefined);
        mockGuncelle.mockReset().mockResolvedValue(undefined);
        mockCihaz.samsung = null;
    });

    it('iOS: hiç çizilmez (bileklik aynalama rehberi Android içindir)', () => {
        jest.replaceProperty(Platform, 'OS', 'ios');
        const ekran = render(<BileklikRehberKarti />);
        expect(ekran.queryByTestId('bileklik-rehberi')).toBeNull();
    });

    it('"Tümü" seçili gelir; "Yalnız hatırlatmalar" kaydedilir, vakit bildirimleri yeniden kurulur', async () => {
        jest.replaceProperty(Platform, 'OS', 'android');
        const ekran = render(<BileklikRehberKarti />);
        const secili = (id: string) => ekran.getByTestId(id).props.accessibilityState.checked;
        expect(secili('bileklik-hepsi')).toBe(true);
        expect(ekran.queryByText(/Samsung Rutinler/)).toBeNull();

        fireEvent.press(ekran.getByTestId('bileklik-yalniz'));
        await waitFor(() => expect(mockGuncelle).toHaveBeenCalledTimes(1));
        expect(mockYaz.mock.calls).toEqual([[true]]);
        expect(secili('bileklik-yalniz')).toBe(true);
        // Dürüstlük: telefonda da sessiz gelir ve her bileklik süzmez.
        expect(ekran.getByText(tr.hatirlatma.bileklik.sessizNotu)).toBeTruthy();

        // Seçili olana yeniden dokunmak planı boşuna yenilemez.
        fireEvent.press(ekran.getByTestId('bileklik-yalniz'));
        fireEvent.press(ekran.getByTestId('bileklik-hepsi'));
        await waitFor(() => expect(mockGuncelle).toHaveBeenCalledTimes(2));
        expect(mockYaz.mock.calls).toEqual([[true], [false]]);
    });

    it('kayıtlı seçim açılışta gelir; Rutinler notu yalnız Samsung’da (bilinmiyorsa kalır)', async () => {
        jest.replaceProperty(Platform, 'OS', 'android');
        mockOku.mockResolvedValue(true);
        const ekran = render(<BileklikRehberKarti />);
        await waitFor(() => expect(ekran.getByText(/Rutinler/)).toBeTruthy());
        ekran.unmount();
        mockCihaz.samsung = false;
        const ikinci = render(<BileklikRehberKarti />);
        await waitFor(() => expect(ikinci.getByText(tr.hatirlatma.bileklik.sessizNotu)).toBeTruthy());
        expect(ikinci.queryByText(/Rutinler/)).toBeNull();
    });

    it('"gelmiyorsa" yardımı kapalı başlar', () => {
        jest.replaceProperty(Platform, 'OS', 'android');
        const ekran = render(<BileklikRehberKarti />);
        expect(ekran.queryByTestId('bileklik-rehberi-kategoriler')).toBeNull();
        fireEvent.press(ekran.getByTestId('bileklik-rehberi-baslik'));
        expect(ekran.getByText(tr.hatirlatma.bileklik.uygulamaAdimi)).toBeTruthy();
    });

    it('düğme uygulamanın bildirim kategorileri ekranını açar', async () => {
        jest.replaceProperty(Platform, 'OS', 'android');
        const gonder = jest.spyOn(Linking, 'sendIntent').mockResolvedValue(undefined);
        const ekran = render(<BileklikRehberKarti />);
        fireEvent.press(ekran.getByTestId('bileklik-rehberi-baslik'));
        fireEvent.press(ekran.getByTestId('bileklik-rehberi-kategoriler'));
        await waitFor(() =>
            expect(gonder).toHaveBeenCalledWith('android.settings.APP_NOTIFICATION_SETTINGS', [
                { key: 'android.provider.extra.APP_PACKAGE', value: 'com.furkanisikay.namazakisi' },
                { key: 'app_package', value: 'com.furkanisikay.namazakisi' },
            ])
        );
    });

    it('kategori ekranı açılamazsa uygulama ayarlarına düşer', async () => {
        jest.spyOn(Linking, 'sendIntent').mockRejectedValue(new Error('yok'));
        const ayarlar = jest.spyOn(Linking, 'openSettings').mockResolvedValue(undefined);
        await bildirimKategorileriniAc();
        expect(ayarlar).toHaveBeenCalledTimes(1);
    });
});
