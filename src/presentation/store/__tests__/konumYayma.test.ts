import { configureStore } from '@reduxjs/toolkit';
import AsyncStorage from '@react-native-async-storage/async-storage';
import konumReducer, { konumAyarlariniGuncelle } from '../konumSlice';
import { konumuYay } from '../konumYayma';
import { konumDegistiUygula } from '../../../domain/services/KonumDegisikligiServisi';

jest.mock('../../../domain/services/KonumDegisikligiServisi', () => ({ konumDegistiUygula: jest.fn() }));

const ANKARA = { lat: 39.93, lng: 32.86 };
const VAN = { lat: 38.5, lng: 43.38 };
const yay = konumDegistiUygula as jest.Mock;

const sec = (store: ReturnType<typeof magaza>, koordinatlar: typeof VAN) => {
  store.dispatch(konumAyarlariniGuncelle({ konumModu: 'manuel', koordinatlar }));
  return store.dispatch(konumuYay());
};
const magaza = () => configureStore({ reducer: { konum: konumReducer } });

beforeEach(async () => {
  await AsyncStorage.clear();
  yay.mockReset().mockResolvedValue(undefined);
});

it('yayma, yeni konum diske yazıldıktan sonra koşar', async () => {
  let disktekiKonum: unknown;
  yay.mockImplementation(async () => {
    disktekiKonum = JSON.parse((await AsyncStorage.getItem('@namaz_akisi/konum_ayarlari'))!).koordinatlar;
  });
  await sec(magaza(), VAN);
  expect(yay).toHaveBeenCalledWith(VAN);
  expect(disktekiKonum).toEqual(VAN);
});

it('art arda iki seçimde yalnız sonuncusu yayılır', async () => {
  const store = magaza();
  await Promise.all([sec(store, ANKARA), sec(store, VAN)]);
  expect(yay.mock.calls).toEqual([[VAN]]);
});

it('yayma patlasa da seçim akışı düşmez, sonraki seçim yayılır', async () => {
  const store = magaza();
  yay.mockRejectedValueOnce(new Error('x'));
  await expect(sec(store, ANKARA)).resolves.toBeUndefined();
  await sec(store, VAN);
  expect(yay).toHaveBeenLastCalledWith(VAN);
});
