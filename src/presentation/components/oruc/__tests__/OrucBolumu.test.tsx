/**
 * OrucBolumu (issue #426): sahura kaldırma anahtarı, haftalık günler ve takvim.
 * Sahte zamanlayıcı KULLANILMAZ (AGENTS.md CI asılma tuzağı): debounce'lu yazma unmount ile boşalır.
 */
import React from 'react';
import { fireEvent, render } from '@testing-library/react-native';
import { useAppDispatch, useAppSelector } from '../../../store/hooks';
import { useRenkler } from '../../../../core/theme';
import { orucAyariniGuncelle } from '../../../store/orucSlice';
import { orucAyarlariniNormalize, type OrucAyarlari } from '../../../../core/oruc/orucAyarlari';
import { bugunuAl, gunEkle } from '../../../../core/utils/TarihYardimcisi';
import { OrucBolumu } from '../OrucBolumu';
import { VurguSaglayici } from '../../ayar/VurguSaglayici';

jest.mock('../../../store/hooks');
jest.mock('../../../../core/theme', () => ({ useRenkler: jest.fn() }));
jest.mock('../../../store/orucSlice', () => ({
    orucAyariniGuncelle: jest.fn((d: unknown) => ({ type: 'oruc/guncelle', payload: d })),
}));
jest.mock('../../../store/hatirlatmaRizaSlice', () => ({
    hatirlatmaRizalariniYukle: jest.fn(() => ({ type: 'riza/yukle' })),
    hatirlatmaRizasiVer: jest.fn((d: unknown) => ({ type: 'riza/ver', payload: d })),
}));
jest.mock('../../../hooks/useBildirimButcesi', () => {
    const gercek = jest.requireActual('../../../hooks/useBildirimButcesi');
    return { ...gercek, useBildirimButcesi: () => gercek.butceNesnesiOlustur('android', null, null) };
});
jest.mock('../../../hooks/useDonanimGeriTusu', () => ({ useDonanimGeriTusu: jest.fn() }));
jest.mock('@react-navigation/native', () => ({ useNavigation: () => ({ navigate: jest.fn() }), useFocusEffect: jest.fn() }));
jest.mock('@expo/vector-icons/FontAwesome5', () => {
    const { Text } = require('react-native');
    return (props: { name: string }) => <Text>{props.name}</Text>;
});
jest.mock('@expo/vector-icons', () => {
    const { Text } = require('react-native');
    return { FontAwesome5: (props: { name: string }) => <Text>{props.name}</Text> };
});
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

const mockIftar = jest.fn();
const mockSahur = jest.fn();
let mockSayacVar = true;
jest.mock('../../../hooks/useRamazanSayaclari', () => ({
    useRamazanSayaclari: () => ({ kullanilabilir: mockSayacVar, iftar: false, sahur: true, iftarDegistir: mockIftar, sahurDegistir: mockSahur }),
}));

const RENKLER = {
    birincil: '#4CAF50',
    arkaplan: '#FAFAFA',
    kartArkaplan: '#FFFFFF',
    metin: '#15161A',
    metinIkincil: '#757575',
    sinir: '#E0E0E0',
    birincilMetin: '#FFFFFF',
    bilgi: '#2196F3',
    durum: { hata: '#F44336', uyari: '#FFC107', basarili: '#4CAF50', bilgi: '#2196F3', dikkat: '#E65100' },
};

const guncelleMock = orucAyariniGuncelle as unknown as jest.Mock;
const kur = (ayarlar: OrucAyarlari) => {
    (useAppDispatch as jest.Mock).mockReturnValue(jest.fn());
    (useAppSelector as jest.Mock).mockImplementation((sec: (s: unknown) => unknown) =>
        sec({ oruc: { ayarlar }, konum: { koordinatlar: { lat: 41.0082, lng: 28.9784 } } })
    );
    (useRenkler as jest.Mock).mockReturnValue(RENKLER);
    return render(
        <VurguSaglayici>
            <OrucBolumu />
        </VurguSaglayici>
    );
};

const KAPALI = orucAyarlariniNormalize({ aktif: false });
const ACIK = orucAyarlariniNormalize({ aktif: true, gunler: { haftaGunleri: [1, 2, 3, 4, 5, 6, 0] } });

beforeEach(() => jest.clearAllMocks());

describe('OrucBolumu', () => {
    it('kapalıyken sahura kaldırmayı açmak TEK yazımla aktif + adımları yollar', () => {
        const e = kur(KAPALI);
        expect(e.queryByTestId('yon-sabit-gerekcesi')).toBeNull();
        fireEvent(e.getByLabelText('Sahura kaldır'), 'valueChange', true);
        expect(guncelleMock).toHaveBeenCalledTimes(1);
        expect(guncelleMock.mock.calls[0][0]).toMatchObject({ aktif: true });
        expect(guncelleMock.mock.calls[0][0].adimlar.map((a: { esikDk: number }) => a.esikDk)).toEqual([45]);
    });

    it('açıkken yön gerekçesi ve sıradaki oruç cümlesi (imsak ve ilk hatırlatma saati) görünür', () => {
        const e = kur(ACIK);
        expect(e.getByTestId('yon-sabit-gerekcesi')).toBeTruthy();
        expect(e.getByTestId('oruc-siradaki').props.children).toMatch(/^Sıradaki oruç .+ İmsak \d{2}:\d{2}, ilk hatırlatma \d{2}:\d{2}\.$/);
    });

    it('haftalık gün çipi debounce ile yazılır; ekrandan çıkışta kaybolmaz', () => {
        const e = kur(KAPALI);
        fireEvent.press(e.getByTestId('oruc-hafta-1'));
        fireEvent.press(e.getByTestId('oruc-hafta-4'));
        expect(guncelleMock).not.toHaveBeenCalled();
        e.unmount();
        expect(guncelleMock).toHaveBeenCalledTimes(1);
        expect(guncelleMock.mock.calls[0][0].gunler.haftaGunleri).toEqual([1, 4]);
    });

    it('takvimde yarına dokunmak onu seçer; bugünden önceki günler dokunulmaz', () => {
        const yarin = gunEkle(bugunuAl(), 1);
        const e = kur(KAPALI);
        fireEvent.press(e.getByTestId(`oruc-gun-${yarin}`));
        const dun = e.queryByTestId(`oruc-gun-${gunEkle(bugunuAl(), -1)}`);
        if (dun) expect(dun.props.accessibilityState.disabled).toBe(true);
        e.unmount();
        expect(guncelleMock.mock.calls[0][0].gunler.tarihler).toContain(yarin);
    });

    it('iftar/sahur geri sayımı bu sayfada (Android bildirimi, iPhone canlı etkinliği), oruç günlerine bağlı olduğunu söyler', () => {
        mockSayacVar = true;
        const e = kur(KAPALI);
        expect(e.getByTestId('oruc-sayac-not').props.children).toBe('Sayaçlar yalnız oruç günlerinizde görünür.');
        fireEvent(e.getByTestId('oruc-sayac-iftar'), 'valueChange', true);
        expect(mockIftar).toHaveBeenCalledWith(true);
    });

    it('canlı etkinlik taşımayan iPhone build\'inde geri sayım bölümü yok', () => {
        mockSayacVar = false;
        const e = kur(KAPALI);
        expect(e.queryByTestId('oruc-sayac-iftar')).toBeNull();
        mockSayacVar = true;
    });
});
