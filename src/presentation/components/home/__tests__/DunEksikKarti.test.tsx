/** Sabah sorusu: kanca + kart birlikte, gerçek kayıt deposuyla. */
import React from 'react';
import { act, fireEvent, render, waitFor } from '@testing-library/react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

jest.mock('@expo/vector-icons/FontAwesome5', () => {
    const { Text } = require('react-native');
    return (p: { name: string }) => <Text>{`ikon:${p.name}`}</Text>;
});
jest.mock('../../../../core/theme', () => ({
    useRenkler: () => ({ metin: '#000', metinIkincil: '#666', sinir: '#ddd', kartArkaplan: '#fff', birincil: '#2E7D32', dikkat: '#E65100' }),
}));
jest.mock('../../../../core/feedback', () => ({ useFeedback: () => ({ namazTamamlandiFeedback: jest.fn() }) }));
const mockTemizle = jest.fn(async () => undefined);
jest.mock('../../../../domain/services/BildirimServisi', () => ({
    BildirimServisi: { getInstance: () => ({ vakitKilindiTemizle: mockTemizle }) },
    vakitAdiToNamazAdi: { imsak: 'Sabah', ogle: 'Öğle', ikindi: 'İkindi', aksam: 'Akşam', yatsi: 'Yatsı' },
}));
const mockKaza = jest.fn(async (_b: unknown) => ({ basarili: true }));
jest.mock('../../../../data/local/LocalKazaServisi', () => ({ localKazayaBorcEkle: (b: unknown) => mockKaza(b) }));
jest.mock('../../../store/kazaSlice', () => ({ kazaVerileriniYukle: () => ({ type: 'kaza/yukle' }) }));
const mockKisa = jest.fn();
jest.mock('../../common/KisaBildirim', () => ({ kisaBildirimGoster: (...a: unknown[]) => mockKisa(...a) }));
jest.mock('../../../hooks/useHesapSurumu', () => ({ useHesapSurumu: () => 0 }));

const mockKayitYaz = jest.fn();
jest.mock('../../../store/namazSlice', () => ({ namazDurumunuDegistir: (a: unknown) => ({ tip: 'yaz', a }) }));
const mockState = { seri: { ozelGunAyarlari: { ozelGunModuAktif: false, aktifOzelGun: null } }, kaza: { kazaDurumu: { otomatikKayitlar: [] } } };
jest.mock('../../../store/hooks', () => ({
    useAppSelector: (s: (d: unknown) => unknown) => s(mockState),
    useAppDispatch: () => (eylem: { tip?: string; a?: unknown }) =>
        eylem.tip === 'yaz' ? { unwrap: () => mockKayitYaz(eylem.a) } : eylem,
}));

import { DunEksikKarti } from '../DunEksikKarti';
import { useDunEksik } from '../../../hooks/useDunEksik';
import { localNamazDurumunuGuncelle } from '../../../../data/local/LocalNamazServisi';
import { NamazAdi } from '../../../../core/constants/UygulamaSabitleri';
import { bugunuAl, gunEkle } from '../../../../core/utils/TarihYardimcisi';

// Aktif gün YARIN verilir: dünü (= bugün) her saatte açık bir gündür, test saatten etkilenmez.
const AKTIF = gunEkle(bugunuAl(), 1);
const DUN = bugunuAl();
const DORT = [NamazAdi.Sabah, NamazAdi.Ogle, NamazAdi.Ikindi, NamazAdi.Aksam];

const Deneme = ({ aktif = AKTIF }: { aktif?: string }) => {
    const d = useDunEksik(aktif, { lat: 41.0082, lng: 28.9784 });
    return d.durum ? <DunEksikKarti durum={d.durum} dunEksik={d} /> : null;
};

beforeEach(async () => {
    jest.clearAllMocks();
    await AsyncStorage.clear();
    mockKaza.mockResolvedValue({ basarili: true });
    mockTemizle.mockResolvedValue(undefined);
    mockKayitYaz.mockImplementation(async (a: { tarih: string; namazAdi: NamazAdi; tamamlandi: boolean }) => {
        const y = await localNamazDurumunuGuncelle(a.tarih, a.namazAdi, a.tamamlandi);
        return { ...a, gec: y.veri?.gec === true };
    });
    for (const v of DORT) await localNamazDurumunuGuncelle(DUN, v, true);
});

describe('Sabah sorusu', () => {
    it('yalnız eksik vakti sorar; "Kıldım" düne yazar, günün tamamlandığını söyler', async () => {
        const e = render(<Deneme />);
        await waitFor(() => expect(e.getByText('Dün: Yatsı işaretli değil')).toBeTruthy());
        expect(e.getByText(/^Kıldıysanız işaretleyin\. Son: öğlenin girişi, \d\d:\d\d\.$/)).toBeTruthy();
        await act(async () => {
            fireEvent.press(e.getByTestId('dun-eksik-kildim'));
        });
        expect(mockKayitYaz).toHaveBeenCalledWith({ tarih: DUN, namazAdi: NamazAdi.Yatsi, tamamlandi: true, kaynak: 'dun' });
        await waitFor(() => expect(e.getByText('Dün: beş vakit tamam')).toBeTruthy());
        await waitFor(() => expect(mockTemizle).toHaveBeenCalledWith('yatsi', DUN));
        e.unmount();
    });

    it('"Kılmadım" namazı işaretlemez, kazayı KENDİSİ eklemez: önce sorar; uygulama yeniden açılınca soru dönmez', async () => {
        const e = render(<Deneme />);
        await waitFor(() => e.getByTestId('dun-eksik-kilmadim'));
        fireEvent.press(e.getByTestId('dun-eksik-kilmadim'));
        await waitFor(() => e.getByTestId('durum-dun-eksik-kaza'));
        expect(mockKaza).not.toHaveBeenCalled();
        expect(mockKayitYaz).not.toHaveBeenCalled();
        await act(async () => {
            fireEvent.press(e.getByTestId('dun-eksik-kazaya-ekle'));
        });
        expect(mockKaza).toHaveBeenCalledWith([{ gun: DUN, vakit: 'yatsi' }]);
        expect(mockKisa).toHaveBeenCalledWith('Yatsı kazası +1');
        e.unmount();

        const yeni = render(<Deneme />);
        await act(async () => {
            await new Promise((r) => setTimeout(r, 30));
        });
        expect(yeni.toJSON()).toBeNull();
        yeni.unmount();
    });

    it('süresi dolmuş gün sorulmaz', async () => {
        const eski = gunEkle(DUN, -5);
        for (const v of DORT) await localNamazDurumunuGuncelle(eski, v, true);
        const e = render(<Deneme aktif={gunEkle(eski, 1)} />);
        await act(async () => {
            await new Promise((r) => setTimeout(r, 30));
        });
        expect(e.toJSON()).toBeNull();
        e.unmount();
    });
});
