import { configureStore } from '@reduxjs/toolkit';
import AsyncStorage from '@react-native-async-storage/async-storage';
import konumReducer from '../konumSlice';
import { arkaPlanKonumunuAl, konumTakibiniEsitle } from '../konumTakipEsitleme';

const mockYenidenBaslat = jest.fn();
const mockSonKonum = jest.fn();
jest.mock('../../../domain/services/KonumTakipServisi', () => ({
  KonumTakipServisi: { getInstance: () => ({ yenidenBaslat: mockYenidenBaslat, sonKonumBilgisiniGetir: mockSonKonum }) },
}));

const ANAHTAR = '@namaz_akisi/konum_ayarlari';
const kayit = (ek: object) => JSON.stringify({ konumModu: 'oto', akilliTakipAktif: true, koordinatlar: { lat: 52.52, lng: 13.4 }, ulkeKodu: 'DE', ...ek });
const magaza = () => configureStore({ reducer: { konum: konumReducer } });

beforeEach(async () => {
  await AsyncStorage.clear();
  mockYenidenBaslat.mockReset().mockResolvedValue(true);
});

it('store daha yüklenmemişken de takip canlanır (ayar diskten okunur)', async () => {
  await AsyncStorage.setItem(ANAHTAR, kayit({}));
  await konumTakibiniEsitle(magaza());
  expect(mockYenidenBaslat).toHaveBeenCalledTimes(1);
});

it('arka planda yazılan ülke kodu store ve diskte korunur', async () => {
  await AsyncStorage.setItem(ANAHTAR, kayit({}));
  const store = magaza();
  await konumTakibiniEsitle(store);
  expect(store.getState().konum.ulkeKodu).toBe('DE');
  expect(JSON.parse((await AsyncStorage.getItem(ANAHTAR))!).ulkeKodu).toBe('DE');
});

it('kayıttan silinen ülke kodu store’da eski değeriyle kalmaz', async () => {
  await AsyncStorage.setItem(ANAHTAR, kayit({ ulkeKodu: 'TR' }));
  const store = magaza();
  await konumTakibiniEsitle(store);
  await AsyncStorage.setItem(ANAHTAR, kayit({ ulkeKodu: undefined }));
  await konumTakibiniEsitle(store);
  expect(store.getState().konum.ulkeKodu).toBeUndefined();
});

it('takibin diske yazdığı yeni konum store’a gelir', async () => {
  await AsyncStorage.setItem(ANAHTAR, kayit({}));
  mockYenidenBaslat.mockImplementation(async () => {
    await AsyncStorage.setItem(ANAHTAR, kayit({ koordinatlar: { lat: 48.1, lng: 11.5 } }));
    return true;
  });
  const store = magaza();
  await konumTakibiniEsitle(store);
  expect(store.getState().konum.koordinatlar).toEqual({ lat: 48.1, lng: 11.5 });
});

it.each([{ konumModu: 'manuel' }, { akilliTakipAktif: false }])('takip kapalıysa dokunmaz: %o', async (ek) => {
  await AsyncStorage.setItem(ANAHTAR, kayit(ek));
  await konumTakibiniEsitle(magaza());
  expect(mockYenidenBaslat).not.toHaveBeenCalled();
});

it('öne gelişte: arka planda yazılan şehir ağır tazeleme olmadan store’a gelir, değişmediyse yüklenmez', async () => {
  const ankara = { gpsAdres: { semt: '', ilce: 'Çankaya', il: 'Ankara' }, sonGpsGuncellemesi: '2027-01-01T17:41:00.000Z' };
  await AsyncStorage.setItem(ANAHTAR, kayit(ankara));
  mockSonKonum.mockResolvedValue(ankara);
  const store = magaza();
  await arkaPlanKonumunuAl(store);
  expect(store.getState().konum.gpsAdres?.il).toBe('Ankara');
  const once = store.getState().konum;
  await arkaPlanKonumunuAl(store);
  expect(store.getState().konum).toBe(once);
  expect(mockYenidenBaslat).not.toHaveBeenCalled();
});
