import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';
import { act, renderHook, waitFor } from '@testing-library/react-native';
import { DEPOLAMA_ANAHTARLARI } from '../../../core/constants/UygulamaSabitleri';

const mockKur = jest.fn().mockResolvedValue('tamam');
jest.mock('../../store/hooks', () => ({ useAppSelector: (f: (s: unknown) => unknown) => f({ konum: { koordinatlar: { lat: 41, lng: 29 } } }) }));
jest.mock('../../../domain/services/IosCamiAramaServisi', () => ({
    yakinCamileriBul: jest.fn().mockResolvedValue([{ id: 'osm:n1', ad: 'Mihrimah Sultan', lat: 41, lng: 29, mesafeM: 120 }]),
}));
jest.mock('../../../domain/services/KonumTakipServisi', () => ({
    KonumTakipServisi: { getInstance: () => ({ camiIzlemesiniKur: mockKur }) },
}));
jest.mock('../../../domain/services/iosBildirimGorunusu', () => ({ iosGorunusu: () => ({}) }));
jest.mock('expo-notifications', () => ({ dismissNotificationAsync: jest.fn(), cancelScheduledNotificationAsync: jest.fn() }));

import { useIosCamideyim } from '../useIosCamideyim';

beforeEach(async () => {
    jest.clearAllMocks();
    jest.replaceProperty(Platform, 'OS', 'ios');
    await AsyncStorage.clear();
});

it('haritadan eklenen yer, favori ve "Cami değil" kalıcıdır; cami bildirimi açıkken bölgeler yenilenir', async () => {
    await AsyncStorage.setItem(DEPOLAMA_ANAHTARLARI.IOS_CAMI_BILDIRIMI, JSON.stringify({ aktif: true }));
    const { result } = await renderHook(() => useIosCamideyim());
    await waitFor(() => expect(result.current.yuklendi).toBe(true));
    expect(result.current.sinirAyari).toBe(false);
    expect(result.current.yakinlar[0]).toMatchObject({ id: 'osm:n1', poligonVar: false });

    let id = '';
    await act(async () => {
        id = await result.current.yerEkle({ lat: 41.01, lng: 29.01, ad: 'İş yerinin mescidi' });
    });
    await act(async () => {
        await result.current.yerGuncelle('osm:n1', { durum: 'haric', ad: 'Mihrimah Sultan' });
    });
    expect(result.current.ayarlar.yerler[id]).toMatchObject({ kendi: true, ad: 'İş yerinin mescidi' });
    expect(result.current.ayarlar.yerler['osm:n1']).toMatchObject({ durum: 'haric' });
    expect(mockKur).toHaveBeenCalledTimes(2);

    const disk = JSON.parse((await AsyncStorage.getItem(DEPOLAMA_ANAHTARLARI.IOS_CAMI_YERLERI)) as string);
    expect(Object.keys(disk).sort()).toEqual([id, 'osm:n1'].sort());

    await act(async () => {
        await result.current.yerSil(id);
    });
    expect(result.current.ayarlar.yerler[id]).toBeUndefined();
});

it('cami bildirimi kapalıyken yer değişince izin istenmez, bölge kurulmaz', async () => {
    const { result } = await renderHook(() => useIosCamideyim());
    await waitFor(() => expect(result.current.yuklendi).toBe(true));
    await act(async () => {
        await result.current.yerGuncelle('osm:n1', { durum: 'favori' });
    });
    expect(mockKur).not.toHaveBeenCalled();
});
