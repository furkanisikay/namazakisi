/** Ayrıntılı rekât ayarları: vakit penceresi yalnız dokunulanı ayırır. */
import React from 'react';
import { act, fireEvent, render } from '@testing-library/react-native';
import { Platform } from 'react-native';
import { RekatAyrintiSayfasi } from '../RekatAyrintiSayfasi';
import { VARSAYILAN_REKAT_AYARLARI, type RekatAyarlari } from '../../../core/rekat/rekatAyarlari';
import { ingilizceyeGec, turkceKalanlar } from '../../../__tests__/yardimci/ingilizceDenetimi';

jest.mock('../../../core/theme', () => ({ useRenkler: () => new Proxy({}, { get: () => '#333333' }) }));
jest.mock('@expo/vector-icons/FontAwesome5', () => () => null);
jest.mock('../../components/ortak/VakitIkonu', () => ({ VakitIkonu: () => null }));
jest.mock('react-native-safe-area-context', () => ({
    SafeAreaView: jest.requireActual('react-native').View,
    useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));

const mockGuncelle = jest.fn();
const mockDene = jest.fn();
let mockOrtam: Record<string, unknown>;
jest.mock('../../hooks/useRekatSayma', () => ({ useRekatSayma: () => ({ ortam: mockOrtam, guncelle: mockGuncelle, dene: mockDene }) }));

const giris = new Date(2026, 0, 5, 12, 0).getTime();
const kur = (ayarlar: Partial<RekatAyarlari> = {}, saatVar = false) => {
    mockOrtam = { ayarlar: { ...VARSAYILAN_REKAT_AYARLARI, ...ayarlar }, saatler: { ogle: { giris, sureDk: 180, ogrenilenDk: 25 }, ikindi: { giris, sureDk: 120 } }, saatVar };
};

describe('RekatAyrintiSayfasi', () => {
    beforeEach(() => {
        mockGuncelle.mockReset();
        mockDene.mockReset();
        jest.replaceProperty(Platform, 'OS', 'android');
        kur();
    });
    afterEach(() => jest.restoreAllMocks());

    it('her vakit ne sayılacağını ve ne zaman başlayacağını söyler; ayrılan işaretlidir', () => {
        kur({ oto: true, sunnet: true, vakitler: { ikindi: { ek: { ilk: false } } } });
        const e = render(<RekatAyrintiSayfasi />);
        expect(e.getByTestId('rekat-vakit-ogle').props.accessibilityLabel).toBe('Öğle. İlk sünnet 4, Farz 4, Son sünnet 2. Kendiliğinden, 12:25');
        // Saati öğrenilmemiş vakti genel anahtar başlatmaz.
        expect(e.getByTestId('rekat-vakit-ikindi').props.accessibilityLabel).toBe('İkindi. Farz 4. Siz başlatırsınız. Ayrı');
    });

    it('vakitte titreşim değişince yalnız o vaktin o alanı yazılır ve hissettirilir', () => {
        const e = render(<RekatAyrintiSayfasi />);
        fireEvent.press(e.getByTestId('rekat-vakit-ikindi'));
        fireEvent.press(e.getByLabelText('Yalnız fazla rekâtta'));
        expect(mockGuncelle).toHaveBeenCalledWith({ vakitler: { ikindi: { yanilinca: true } } });
        expect(mockDene).toHaveBeenCalledWith(true, 'orta');
    });

    it('farz çıkarılamaz, sünnet tek tek seçilir', () => {
        const e = render(<RekatAyrintiSayfasi />);
        fireEvent.press(e.getByTestId('rekat-vakit-yatsi'));
        fireEvent.press(e.getByLabelText('Farz. 4 rekât'));
        expect(mockGuncelle).not.toHaveBeenCalled();
        fireEvent.press(e.getByLabelText('Vitir. 3 rekât'));
        expect(mockGuncelle).toHaveBeenCalledWith({ vakitler: { yatsi: { ek: { vitir: true } } } });
    });

    it('cuma yalnız öğlenin penceresindedir; ayrılan vakit yeniden bağlanabilir', () => {
        kur({ vakitler: { ogle: { yanilinca: true } } });
        const e = render(<RekatAyrintiSayfasi />);
        fireEvent.press(e.getByTestId('rekat-vakit-aksam'));
        expect(e.queryByText('Öbür vakitlerle aynı olsun')).toBeNull();
        fireEvent.press(e.getByText('Tamam'));
        fireEvent.press(e.getByTestId('rekat-vakit-ogle'));
        fireEvent.press(e.getByText('Öbür vakitlerle aynı olsun'));
        expect(mockGuncelle).toHaveBeenCalledWith({ vakitler: {} });
    });

    it("telefon mu saat mi yalnız Android'de ve saat eşliyken sorulur", () => {
        expect(render(<RekatAyrintiSayfasi />).queryByText('Hangisi saysın?')).toBeNull();
        kur({}, true);
        expect(render(<RekatAyrintiSayfasi />).queryByText('Hangisi saysın?')).toBeTruthy();
        jest.replaceProperty(Platform, 'OS', 'ios');
        expect(render(<RekatAyrintiSayfasi />).queryByText('Hangisi saysın?')).toBeNull();
    });

    it.each(['android', 'ios'] as const)('%s İngilizce: Türkçe metin kalmaz', (os) => {
        const geriAl = ingilizceyeGec();
        jest.replaceProperty(Platform, 'OS', os);
        kur({ oto: true, sunnet: true, vakitler: { ogle: { yanilinca: true, oto: true } } }, true);
        const e = render(<RekatAyrintiSayfasi />);
        fireEvent.press(e.getByTestId('rekat-vakit-ogle'));
        expect(turkceKalanlar(e.toJSON() as never, ['Rekat', 'Telefon', 'Saat', 'Namaz'])).toEqual([]);
        e.unmount();
        act(() => geriAl());
    });
});
