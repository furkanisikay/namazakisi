/** Kendiliğinden başlama seçimi, Camideyim'i açtırma ve yer başına anahtar. */
import React from 'react';
import { act, fireEvent, render } from '@testing-library/react-native';
import * as Location from 'expo-location';
import { BaslamaSecimi } from '../BaslamaSecimi';
import { YerdeRekat } from '../YerdeRekat';
import { VARSAYILAN_REKAT_AYARLARI, type RekatAyarlari } from '../../../../core/rekat/rekatAyarlari';
import { VARSAYILAN_CAMIDEYIM_AYARLARI } from '../../../../core/cami/camideyimAyarlari';
import type { CamideyimDurumu } from '../../../hooks/useCamideyim';

jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }));
jest.mock('../../../../core/theme', () => ({ useRenkler: () => new Proxy({}, { get: () => '#333333' }) }));
jest.mock('@expo/vector-icons/FontAwesome5', () => () => null);
jest.mock('expo-location', () => ({
    getBackgroundPermissionsAsync: jest.fn(),
    requestForegroundPermissionsAsync: jest.fn(),
    requestBackgroundPermissionsAsync: jest.fn(),
}));
jest.mock('../../KonumIzniDisclosureModali', () => ({
    KonumIzniDisclosureModali: (p: { gorunur: boolean; onKabul: () => void }) => {
        const { Text } = jest.requireActual('react-native');
        return p.gorunur ? <Text onPress={p.onKabul}>riza</Text> : null;
    },
}));
const mockC = { kullanilabilir: true, guncelle: jest.fn(), yerGuncelle: jest.fn() } as unknown as CamideyimDurumu;
jest.mock('../../../hooks/useCamideyim', () => ({ useCamideyim: () => mockC }));
const mockTazele = jest.fn();
jest.mock('../../../../domain/services/RekatServisi', () => ({
    RekatSayaci: { yetenek: async () => ({ sayar: true }) },
    rekatPlaniniTazele: (...a: unknown[]) => mockTazele(...a),
}));
let mockAyar: RekatAyarlari;
jest.mock('../../../../data/local/LocalRekatAyarlariServisi', () => ({ LocalRekatAyarlariServisi: { oku: async () => mockAyar } }));

const onDegistir = jest.fn();
const ciz = (a: Partial<RekatAyarlari>, aktif: boolean, vakitler = 'Sabah') => {
    Object.assign(mockC, { ayarlar: { ...VARSAYILAN_CAMIDEYIM_AYARLARI, aktif }, durum: { izin: 'tamam' } });
    return render(<BaslamaSecimi ayarlar={{ ...VARSAYILAN_REKAT_AYARLARI, oto: true, ...a }} vakitler={vakitler} onDegistir={onDegistir} />);
};
const izin = (on: string, arka: string) => {
    (Location.getBackgroundPermissionsAsync as jest.Mock).mockResolvedValue({ status: 'denied' });
    (Location.requestForegroundPermissionsAsync as jest.Mock).mockResolvedValue({ status: on });
    (Location.requestBackgroundPermissionsAsync as jest.Mock).mockResolvedValue({ status: arka });
};
const bas = (e: ReturnType<typeof render>, id: string) => act(async () => fireEvent.press(e.getByTestId(id)));

describe('BaslamaSecimi', () => {
    beforeEach(() => {
        onDegistir.mockReset();
        mockTazele.mockReset().mockResolvedValue(undefined);
        (mockC.guncelle as jest.Mock).mockReset().mockResolvedValue('kuruldu');
        (mockC.yerGuncelle as jest.Mock).mockReset().mockResolvedValue(undefined);
    });

    it('ikisi birlikte seçilir; son seçim kapatılınca ana anahtar kapanır, seçim durur', async () => {
        await bas(ciz({}, true), 'rekat-camide');
        await bas(ciz({ cami: true }, true), 'rekat-alisilan');
        await bas(ciz({}, true), 'rekat-alisilan');
        await bas(ciz({ cami: true, alisilan: false }, true), 'rekat-camide');
        expect(onDegistir.mock.calls.map(([d]) => d)).toEqual([{ cami: true }, { alisilan: false }, { oto: false }, { oto: false }]);
    });

    it('Camideyim kapalıyken işaretli görünmez, dokununca önce anlatır; izinle birlikte seçilir', async () => {
        izin('granted', 'granted');
        const e = ciz({ cami: true }, false);
        expect(e.getByTestId('rekat-camide').props.accessibilityState.checked).toBe(false);
        await bas(e, 'rekat-camide');
        expect(onDegistir).not.toHaveBeenCalled();
        await bas(e, 'rekat-camideyim-ac');
        expect(mockC.guncelle).not.toHaveBeenCalled();
        await act(async () => fireEvent.press(e.getByText('riza')));
        expect(mockC.guncelle).toHaveBeenCalledWith({ aktif: true });
        expect(onDegistir).toHaveBeenCalledWith({ cami: true });
    });

    it('izin verilmezse seçim kapalı kalır', async () => {
        izin('granted', 'denied');
        const e = ciz({}, false);
        await bas(e, 'rekat-camide');
        await bas(e, 'rekat-camideyim-ac');
        await act(async () => fireEvent.press(e.getByText('riza')));
        expect(mockC.guncelle).not.toHaveBeenCalled();
        expect(onDegistir).not.toHaveBeenCalled();
        expect(e.getByText('"Her zaman" konum izni gerekiyor')).toBeTruthy();
    });

    it('saat öğrenilmediyse ne yapılacağını söyler', () => {
        expect(ciz({}, true, '').getByText(/saatinizi öğrenince başlar/)).toBeTruthy();
        expect(ciz({}, true).queryByText(/saatinizi öğrenince başlar/)).toBeNull();
    });
});

describe('YerdeRekat', () => {
    it('dokunulmayan yer genel seçimi izler, genel seçime dönünce kayıt silinir', async () => {
        mockAyar = { ...VARSAYILAN_REKAT_AYARLARI, oto: true, cami: true };
        Object.assign(mockC, { ayarlar: { ...VARSAYILAN_CAMIDEYIM_AYARLARI, aktif: true, yerler: {} } });
        const e = render(<YerdeRekat c={mockC} yerId="y" />);
        await act(async () => undefined);
        const anahtar = () => e.getByTestId('yer-rekat');
        expect(anahtar().props.accessibilityState.checked).toBe(true);
        await act(async () => fireEvent(anahtar(), 'valueChange', false));
        await act(async () => fireEvent(anahtar(), 'valueChange', true));
        expect((mockC.yerGuncelle as jest.Mock).mock.calls).toEqual([['y', { rekat: false }], ['y', { rekat: undefined }]]);
        expect(mockTazele).toHaveBeenCalledTimes(2);
    });
    it('Camideyim kapalıyken çizilmez', async () => {
        Object.assign(mockC, { ayarlar: VARSAYILAN_CAMIDEYIM_AYARLARI });
        const e = render(<YerdeRekat c={mockC} yerId="y" />);
        await act(async () => undefined);
        expect(e.queryByTestId('yer-rekat')).toBeNull();
    });
});
