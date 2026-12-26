/** Söz ilk "Kıldım"la görülmüş sayılır, kapının son sözü kapıyı açar, Fâtiha konuşması bir kez kendiliğinden açılır. */
import * as React from 'react';
import { act, renderHook, waitFor } from '@testing-library/react-native';
import { configureStore } from '@reduxjs/toolkit';
import { Provider } from 'react-redux';
import AsyncStorage from '@react-native-async-storage/async-storage';
import namazSozuReducer from '../../store/namazSozuSlice';
import { DEPOLAMA_ANAHTARLARI } from '../../../core/constants/UygulamaSabitleri';
import { namazSozleri } from '../../../core/namazSozu/namazSozu';
import { useNamazSozu } from '../useNamazSozu';

const GUN = '2026-03-10';

async function kur(gorulen: Record<string, string>, kilindi = false) {
  await AsyncStorage.setItem(DEPOLAMA_ANAHTARLARI.NAMAZ_SOZLERI, JSON.stringify(gorulen));
  const store = configureStore({ reducer: { namazSozu: namazSozuReducer } });
  const sarmal = ({ children }: { children: React.ReactNode }) => <Provider store={store}>{children}</Provider>;
  const h = renderHook(({ k }: { k: boolean }) => useNamazSozu(GUN, k, true), { wrapper: sarmal, initialProps: { k: kilindi } });
  await waitFor(() => expect(h.result.current.soz).not.toBeNull());
  return { ...h, store };
}

beforeEach(() => AsyncStorage.clear());

it('söz namaz kılınmadan görülmüş sayılmaz; kılınınca o gün boyunca aynı söz durur', async () => {
  const { result, rerender, store } = await kur({ konusma: '2026-03-01' });
  const id = result.current.soz!.id;
  expect(store.getState().namazSozu.gorulen[id]).toBeUndefined();
  rerender({ k: true });
  await waitFor(() => expect(store.getState().namazSozu.gorulen[id]).toBe(GUN));
  expect(result.current.soz!.id).toBe(id);
  expect(result.current.acikKapi).toBeNull();
});

it('kapının son sözü görülünce kapı açılır', async () => {
  const sozler = namazSozleri();
  const kapi = sozler[0].kapi;
  const son = sozler.filter((s) => s.kapi === kapi).pop()!;
  const gorulen = Object.fromEntries(sozler.filter((s) => s.kapi === kapi && s.id !== son.id).map((s) => [s.id, '2026-03-01']));
  const { result, rerender } = await kur({ ...gorulen, konusma: '2026-03-01' });
  expect(result.current.soz!.id).toBe(son.id);
  rerender({ k: true });
  await waitFor(() => expect(result.current.acikKapi?.kapi?.id).toBe(kapi), { timeout: 4000 });
  expect(result.current.acikKapi?.yeni).toBe(true);
  expect(result.current.acikKapi?.kapi?.acik).toBe(true);
});

it('Fâtiha konuşması ilk "Kıldım"da açılır, ikincisinde kendiliğinden açılmaz', async () => {
  const { result } = await kur({});
  act(() => result.current.kildimdanSonra());
  expect(result.current.mesgul).toBe(true);
  await waitFor(() => expect(result.current.konusma).toBe('acik'), { timeout: 4000 });
  act(() => result.current.konusmayiKapat());
  act(() => result.current.kildimdanSonra());
  expect(result.current.konusma).toBeNull();
});
