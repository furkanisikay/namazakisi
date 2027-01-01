/** Rekât sayma sayfası: başlatma, soru, platform farkı ve dış bağlantı sınırı. */
import React from 'react';
import { act, fireEvent, render } from '@testing-library/react-native';
import { Platform } from 'react-native';
import { RekatAyarlariSayfasi } from '../RekatAyarlariSayfasi';
import { VARSAYILAN_REKAT_AYARLARI } from '../../../core/rekat/rekatAyarlari';
import { kisaBildirimGoster } from '../../components/common/KisaBildirim';
import { ingilizceyeGec, turkceKalanlar } from '../../../__tests__/yardimci/ingilizceDenetimi';

jest.mock('react-native-safe-area-context', () => ({
    SafeAreaView: jest.requireActual('react-native').View,
    useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));
jest.mock('../../../core/theme', () => ({
    useRenkler: () => new Proxy({}, { get: () => '#333333' }),
}));
jest.mock('../../components/common/KisaBildirim', () => ({ kisaBildirimGoster: jest.fn() }));
jest.mock('@expo/vector-icons/FontAwesome5', () => () => null);
let mockSahne: React.ComponentProps<typeof import('../../components/rekat/RekatSahnesi').RekatSahnesi>;
jest.mock('../../components/rekat/RekatSahnesi', () => ({
    RekatSahnesi: (p: React.ComponentProps<typeof import('../../components/rekat/RekatSahnesi').RekatSahnesi>) => {
        mockSahne = p;
        return null;
    },
}));

const mockBasla = jest.fn();
let mockSonuc: Record<string, unknown>;
jest.mock('../../hooks/useCamideyim', () => ({ useCamideyim: () => ({ kullanilabilir: true, ayarlar: { aktif: true }, durum: { izin: 'tamam' }, guncelle: jest.fn() }) }));
jest.mock('../../hooks/useRekatSayma', () => ({ useRekatSayma: () => mockSonuc }));

const kur = (ortam: Record<string, unknown> = {}, ust: Record<string, unknown> = {}) => {
    mockSonuc = {
        ortam: { ayarlar: VARSAYILAN_REKAT_AYARLARI, sayar: true, saatler: {}, yolculukta: false, saatVar: false, ...ortam },
        konumVar: true,
        durum: null,
        soru: null,
        kabul: null,
        guncelle: jest.fn(),
        dene: jest.fn(),
        geriAl: jest.fn().mockResolvedValue(undefined),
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

    it('eksik/fazla namaz kendiliğinden işaretlenmez, sorulur', async () => {
        const soruKildim = jest.fn().mockResolvedValue(undefined);
        kur({}, { soru: { rekat: 3, tarih: '2026-12-28', vakit: 'ogle', tam: false }, soruKildim });
        const e = render(<RekatAyarlariSayfasi />);
        expect(mockSahne.sonuc).toEqual({ baslik: 'Öğle: 3 rekât', tik: false });
        expect(e.getByText(/Eksik ya da fazla sayılmış olabilir/)).toBeTruthy();
        expect(e.queryByLabelText('Rekât say')).toBeNull();
        await act(async () => fireEvent.press(e.getByLabelText('Kıldım')));
        expect(soruKildim).toHaveBeenCalled();
    });

    it('her namazda sorulmasını isteyene tam sayımda "eksik olabilir" denmez', () => {
        kur({}, { soru: { rekat: 4, tarih: '2026-12-28', vakit: 'ogle', tam: true } });
        const e = render(<RekatAyarlariSayfasi />);
        expect(e.queryByText(/Eksik ya da fazla/)).toBeNull();
        expect(e.getByText('Namazınız bittiyse “Kıldım”a dokunun')).toBeTruthy();
    });

    it('biten sayım sahnede durur, yerinde geri alınır; yeni sayım başlayınca kalkar', async () => {
        const kabul = { tarih: '2026-12-28', vakit: 'aksam' };
        kur({}, { kabul });
        const e = render(<RekatAyarlariSayfasi />);
        expect(mockSahne.sonuc).toMatchObject({ baslik: 'Akşam: kılındı', tik: true });
        await act(async () => fireEvent.press(e.getByLabelText('Geri al')));
        expect(mockSonuc.geriAl).toHaveBeenCalledTimes(1);
        e.unmount();
        kur({}, { kabul, durum: { sayiyor: false, rekat: 0, beklenen: 3, vakit: 'aksam', farz: true } });
        expect(render(<RekatAyarlariSayfasi />).queryByLabelText('Geri al')).toBeNull();
        expect(mockSahne.sonuc).toBeUndefined();
    });

    it('hangi namaz sayıldığı yazar; vitire sünnet denmez', () => {
        const yaz = (farz: boolean, beklenen: number) => {
            kur({}, { durum: { sayiyor: true, rekat: 2, beklenen, farz, vakit: 'yatsi' } });
            render(<RekatAyarlariSayfasi />).unmount();
            return mockSahne.sayim?.ad;
        };
        expect([yaz(true, 4), yaz(false, 2), yaz(false, 3)]).toEqual(['Yatsı: Farz', 'Yatsı: Sünnet', 'Yatsı: Vitir']);
    });

    it('titreşim seçilince örnek yeniden oynar; aynı seçime yeniden yazılmaz', () => {
        const e = render(<RekatAyarlariSayfasi />);
        fireEvent.press(e.getByLabelText('Her rekâtta'));
        expect(mockSahne.oyun).toBe(1);
        expect(mockSonuc.guncelle).not.toHaveBeenCalled();
        fireEvent.press(e.getByLabelText('Yalnız fazla rekâtta'));
        expect(mockSahne.oyun).toBe(2);
        expect(mockSonuc.guncelle).toHaveBeenCalledWith({ yanilinca: true });
    });

    it('ayrılan vakti ilk ekran söyler; ayrıntı sayfası açılır', () => {
        const navigate = jest.fn();
        kur({ ayarlar: { ...VARSAYILAN_REKAT_AYARLARI, vakitler: { ikindi: { yanilinca: true } } } });
        const e = render(<RekatAyarlariSayfasi navigation={{ navigate }} />);
        expect(e.getByText('İkindi hariç')).toBeTruthy();
        expect(e.getByText('Ayrı: İkindi')).toBeTruthy();
        fireEvent.press(e.getByTestId('rekat-ayrinti'));
        expect(navigate).toHaveBeenCalledWith('RekatAyrinti');
    });

    it('kendiliğinden başlama: saat öğrenilmediyse ne yapılacağı, öğrenildiyse vakitler yazar', () => {
        const oto = { ...VARSAYILAN_REKAT_AYARLARI, oto: true };
        kur({ ayarlar: oto });
        const a = render(<RekatAyarlariSayfasi />);
        expect(a.getByText(/saatinizi öğrenince başlar/)).toBeTruthy();
        a.unmount();
        kur({ ayarlar: oto, saatler: { ogle: { giris: 0, sureDk: 180, ogrenilenDk: 25 } } });
        expect(render(<RekatAyarlariSayfasi />).getByText('Öğle')).toBeTruthy();
    });

    it("kilit notu yalnız iPhone'da; yolculuk satırı yalnız yolculukta", () => {
        const a = render(<RekatAyarlariSayfasi />);
        expect(a.queryByText(/Ekranı kilitlemeyin/)).toBeNull();
        expect(a.queryByText('Yolculuk namazı')).toBeNull();
        a.unmount();
        jest.replaceProperty(Platform, 'OS', 'ios');
        kur({ yolculukta: true });
        const i = render(<RekatAyarlariSayfasi />);
        expect(i.queryByText(/Ekranı kilitlemeyin/)).toBeTruthy();
        expect(i.queryByText('Yolculuk namazı')).toBeTruthy();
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
        kur({ yolculukta: true, saatVar: true, saatler: { ogle: { giris: 0, sureDk: 180, ogrenilenDk: 25 } }, ayarlar: { ...VARSAYILAN_REKAT_AYARLARI, oto: true, vakitler: { ikindi: { yanilinca: true } } } }, { soru: { rekat: 3, tarih: '2026-12-28', vakit: 'ogle' } });
        const e = render(<RekatAyarlariSayfasi />);
        expect(turkceKalanlar(e.toJSON() as never, ['Rekat', 'Telefon', 'Saat', 'Namaz'])).toEqual([]);
        e.unmount();
        act(() => geriAl());
    });
});
