import * as React from 'react';
import { configureStore } from '@reduxjs/toolkit';
import { renderHook } from '@testing-library/react-native';
import { Provider } from 'react-redux';
import { matrisKur } from '../../../core/bildirim/__tests__/defterFikstur';

const mockPlanla = jest.fn((..._a: unknown[]) => Promise.resolve());
jest.mock('../../../domain/services/ArkaplanMuhafizServisi', () => ({
    ArkaplanMuhafizServisi: { getInstance: () => ({ yapilandirVePlanla: (...a: unknown[]) => mockPlanla(...a) }) },
}));
jest.mock('../../../domain/services/VakitSayacBildirimServisi', () => ({
    VakitSayacBildirimServisi: { getInstance: () => ({ yapilandirVePlanla: jest.fn(() => Promise.resolve()) }) },
}));

import { MUHAFIZ_YENIDEN_PLANLAMA_GECIKMESI_MS, useMuhafizPlanlama } from '../useMuhafizPlanlama';

afterEach(() => jest.useRealTimers());

it('ekran söküldükten sonra "Geri al" geri yüklenen ayarı planlar', async () => {
    jest.useFakeTimers();
    const store = configureStore({
        reducer: {
            muhafiz: (_: unknown, a: { type: string }) => ({ aktif: a.type !== 'geriAl', yogunluk: 'hafif', matris: matrisKur() }),
            konum: () => ({ koordinatlar: { lat: 41, lng: 29 } }),
            vakitSayac: () => ({ ayarlar: { aktif: false } }),
        },
    });
    const { result, unmount } = await renderHook(() => useMuhafizPlanlama(), {
        wrapper: ({ children }: { children: React.ReactNode }) => <Provider store={store}>{children}</Provider>,
    });
    const { planlamayiKuyrugaAl } = result.current;
    await unmount();
    store.dispatch({ type: 'geriAl' });
    planlamayiKuyrugaAl();
    await jest.advanceTimersByTimeAsync(MUHAFIZ_YENIDEN_PLANLAMA_GECIKMESI_MS);
    expect(mockPlanla).toHaveBeenLastCalledWith(expect.objectContaining({ aktif: false, koordinatlar: { lat: 41, lng: 29 } }));
});
