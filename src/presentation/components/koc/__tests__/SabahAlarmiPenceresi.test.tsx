import * as React from 'react';
import { Platform } from 'react-native';
import { configureStore } from '@reduxjs/toolkit';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { Provider } from 'react-redux';
import { presetMatrisiOlustur } from '../../../../core/muhafiz/matrisIslemleri';
import muhafizReducer, { HATIRLATMA_PRESETLERI } from '../../../store/muhafizSlice';
import { SabahAlarmiPenceresi } from '../SabahAlarmiPenceresi';

jest.mock('@expo/vector-icons/FontAwesome5', () => 'FontAwesome5');
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }));
const mockIzin = { izinIste: jest.fn(), tamAlarm: true as boolean, tamAlarmAyariAc: jest.fn(), ayariAc: jest.fn() };
const mockRizaVer = jest.fn();
const mockPlanla = jest.fn();
const mockKabul = jest.fn((..._a: unknown[]) => Promise.resolve());
jest.mock('../../../hooks/useAlarmIzinleri', () => ({ useAlarmIzinleri: () => mockIzin }));
jest.mock('../../../hooks/useGenelRiza', () => ({ useGenelRiza: () => ({ ver: mockRizaVer }) }));
jest.mock('../../../hooks/useMuhafizPlanlama', () => ({ useMuhafizPlanlama: () => ({ planlamayiKuyrugaAl: mockPlanla }) }));
jest.mock('../../../hooks/useHareketAzalt', () => ({ useHareketAzalt: () => true }));
jest.mock('../../../hooks/useDonanimGeriTusu', () => ({ useDonanimGeriTusu: jest.fn() }));
jest.mock('../../../../domain/services/KocOneriServisi', () => ({ kocOnerisiKabulEdildi: (...a: unknown[]) => mockKabul(...a) }));

const ac = async (aktif = true) => {
    const store = configureStore({
        reducer: {
            muhafiz: muhafizReducer,
            konum: () => ({ koordinatlar: { lat: 41.0082, lng: 28.9784 } }),
            vakitSayac: () => ({ ayarlar: {} }),
        },
        preloadedState: {
            muhafiz: { ...muhafizReducer(undefined, { type: '@@x' }), aktif, matris: presetMatrisiOlustur(HATIRLATMA_PRESETLERI.normal.seviyeler, false) },
        } as never,
    });
    const onKapat = jest.fn();
    await render(<Provider store={store}><SabahAlarmiPenceresi onKapat={onKapat} /></Provider>);
    const alarmVar = () => store.getState().muhafiz.matris!.imsak.seviyeler.some((x) => x.kanallar.alarm === true);
    return { onKapat, alarmVar };
};

beforeEach(() => {
    jest.clearAllMocks();
    mockIzin.tamAlarm = true;
    mockIzin.izinIste.mockResolvedValue('izinli');
    jest.replaceProperty(Platform, 'OS', 'android');
});

it('tek dokunuşla kurar, aynı yerden kapatır', async () => {
    const { alarmVar } = await ac();
    await fireEvent.press(screen.getByTestId('koc-sabah-birincil'));
    await waitFor(() => expect(screen.getByText('Alarmınız kuruldu')).toBeTruthy());
    expect(alarmVar()).toBe(true);
    expect(mockRizaVer).toHaveBeenCalledWith({ alarmOnayi: true });
    expect(mockKabul).toHaveBeenCalledWith('sabahAlarmi', expect.any(String));
    await fireEvent.press(screen.getByTestId('koc-sabah-ikincil'));
    await waitFor(() => expect(screen.getByText('Sabahları alarmla kalkın')).toBeTruthy());
    expect(alarmVar()).toBe(false);
    expect(mockPlanla).toHaveBeenCalledTimes(2);
});

it.each(['ios', 'android'] as const)('%s izin vermezse alarm açılmış görünmez', async (os) => {
    jest.replaceProperty(Platform, 'OS', os);
    mockIzin.tamAlarm = false;
    mockIzin.izinIste.mockResolvedValue('reddedildi');
    const { alarmVar } = await ac();
    await fireEvent.press(screen.getByTestId('koc-sabah-birincil'));
    await waitFor(() => expect(screen.getByText('Alarm için telefonunuzun izni gerekiyor.')).toBeTruthy());
    expect(alarmVar()).toBe(false);
    expect(mockRizaVer).not.toHaveBeenCalled();
});

it('ayarlar okunmadan çizilmez', async () => {
    await ac(false);
    expect(screen.queryByTestId('koc-sabah-penceresi')).toBeNull();
});
