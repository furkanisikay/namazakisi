/** Rekât sayma sayfası: başlatma, soru, platform farkı ve dış bağlantı sınırı. */
import React from 'react';
import { act, fireEvent, render } from '@testing-library/react-native';
import { Platform } from 'react-native';
import { RekatAyarlariSayfasi } from '../RekatAyarlariSayfasi';
import { VARSAYILAN_REKAT_AYARLARI } from '../../../core/rekat/rekatAyarlari';
import { kisaBildirimGoster } from '../../components/common/KisaBildirim';
import { ingilizceyeGec, turkceKalanlar } from '../../../__tests__/yardimci/ingilizceDenetimi';

jest.mock('../../../core/theme', () => ({
    useRenkler: () => new Proxy({}, { get: () => '#333333' }),
}));
jest.mock('../../components/common/KisaBildirim', () => ({ kisaBildirimGoster: jest.fn() }));
jest.mock('@expo/vector-icons/FontAwesome5', () => () => null);
jest.mock('../../components/rekat/RekatSahnesi', () => ({ RekatSahnesi: () => null }));

const mockBasla = jest.fn();
let mockSonuc: Record<string, unknown>;
jest.mock('../../hooks/useRekatSayma', () => ({ useRekatSayma: () => mockSonuc }));

const kur = (ortam: Record<string, unknown> = {}, ust: Record<string, unknown> = {}) => {
    mockSonuc = {
        ortam: { ayarlar: VARSAYILAN_REKAT_AYARLARI, sayar: true, bilinen: [], yolculukta: false, saatVar: false, ...ortam },
        konumVar: true,
        durum: null,
        soru: null,
        guncelle: jest.fn(),
        basla: mockBasla,
        durdur: jest.fn(),
        soruKildim: jest.fn(),
        soruyuKapat: jest.fn(),
        ...ust,
    };
};

describe('RekatAyarlariSayfasi', () => {
    beforeEach(() => {
        mockBasla.mockReset().mockResolvedValue(true);
        (kisaBildirimGoster as jest.Mock).mockReset();
        jest.replaceProperty(Platform, 'OS', 'android');
        kur();
    });
    afterEach(() => jest.restoreAllMocks());

    it('tek dokunuşla başlar; başlayamazsa nedenini söyler', async () => {
        mockBasla.mockResolvedValue(false);
        const e = render(<RekatAyarlariSayfasi />);
        await act(async () => fireEvent.press(e.getByLabelText('Rekât say')));
        expect(mockBasla).toHaveBeenCalledTimes(1);
        expect(kisaBildirimGoster).toHaveBeenCalledTimes(1);
    });

    it('hatırlatmadan gelince kendiliğinden başlar; dış bağlantının dizesi BAŞLATMAZ', async () => {
        const nav = { setParams: jest.fn() };
        render(<RekatAyarlariSayfasi route={{ params: { basla: '1' } }} navigation={nav} />);
        await act(async () => undefined);
        expect(mockBasla).not.toHaveBeenCalled();
        render(<RekatAyarlariSayfasi route={{ params: { basla: true } }} navigation={nav} />);
        await act(async () => undefined);
        expect(mockBasla).toHaveBeenCalledTimes(1);
        expect(nav.setParams).toHaveBeenCalledWith({ basla: undefined });
    });

    it('eksik/fazla namaz kendiliğinden işaretlenmez, sorulur', () => {
        const soruKildim = jest.fn().mockResolvedValue(undefined);
        kur({}, { soru: { rekat: 3, tarih: '2026-12-28', vakit: 'ogle' }, soruKildim });
        const e = render(<RekatAyarlariSayfasi />);
        expect(e.getByText('Öğle: 3 rekât')).toBeTruthy();
        fireEvent.press(e.getByLabelText('Kıldım'));
        expect(soruKildim).toHaveBeenCalled();
    });

    it('sayım bitince sonuç sayfada durur; yeni sayım başlayınca kalkar', () => {
        const kabul = { tarih: '2026-12-28', vakit: 'aksam' };
        kur({}, { kabul });
        const e = render(<RekatAyarlariSayfasi />);
        expect(e.getByText('Akşam: kılındı')).toBeTruthy();
        e.unmount();
        kur({}, { kabul, durum: { sayiyor: false, rekat: 0, beklenen: 3 } });
        expect(render(<RekatAyarlariSayfasi />).queryByText('Akşam: kılındı')).toBeNull();
    });

    it('sünnetler de sayılıyorsa hangi namazda olduğu yazar; vitire sünnet denmez', () => {
        const yaz = (sunnet: boolean, farz: boolean, beklenen: number) => {
            kur({ ayarlar: { ...VARSAYILAN_REKAT_AYARLARI, sunnet } }, { durum: { sayiyor: true, rekat: 2, beklenen, farz } });
            const e = render(<RekatAyarlariSayfasi />);
            const v = ['Farz', 'Sünnet', 'Vitir'].filter((a) => e.queryByText(a));
            e.unmount();
            return v;
        };
        expect([yaz(true, true, 4), yaz(true, false, 2), yaz(true, false, 3), yaz(false, true, 4)]).toEqual([['Farz'], ['Sünnet'], ['Vitir'], []]);
    });

    it("telefon mu saat mi seçimi yalnız Android'de; kilit notu yalnız iPhone'da", () => {
        kur({ saatVar: true, ayarlar: { ...VARSAYILAN_REKAT_AYARLARI, oto: true } });
        const a = render(<RekatAyarlariSayfasi />);
        expect(a.queryByText('Akıllı saat')).toBeTruthy();
        expect(a.queryByText(/Ekranı kilitlemeyin/)).toBeNull();
        a.unmount();
        jest.replaceProperty(Platform, 'OS', 'ios');
        const i = render(<RekatAyarlariSayfasi />);
        expect(i.queryByText('Akıllı saat')).toBeNull();
        expect(i.queryByText(/Ekranı kilitlemeyin/)).toBeTruthy();
    });

    it('algılayıcısı olmayan telefonda düğme yok, nedeni yazılı', () => {
        kur({ sayar: false });
        const e = render(<RekatAyarlariSayfasi />);
        expect(e.queryByLabelText('Rekât say')).toBeNull();
        expect(e.getByText('Bu telefonda sayma için gereken algılayıcı yok')).toBeTruthy();
    });

    it.each(['android', 'ios'] as const)('%s İngilizce: Türkçe metin kalmaz', (os) => {
        const geriAl = ingilizceyeGec();
        jest.replaceProperty(Platform, 'OS', os);
        kur({ yolculukta: true, saatVar: true, bilinen: ['ogle'], ayarlar: { ...VARSAYILAN_REKAT_AYARLARI, oto: true } }, { soru: { rekat: 3, tarih: '2026-12-28', vakit: 'ogle' } });
        const e = render(<RekatAyarlariSayfasi />);
        expect(turkceKalanlar(e.toJSON() as never, ['Rekat', 'Telefon', 'Saat', 'Namaz'])).toEqual([]);
        e.unmount();
        act(() => geriAl());
    });
});
