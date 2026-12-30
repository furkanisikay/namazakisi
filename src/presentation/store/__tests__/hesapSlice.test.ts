import { configureStore } from '@reduxjs/toolkit';
import AsyncStorage from '@react-native-async-storage/async-storage';
import hesapReducer, { hesapAyariniKaydet } from '../hesapSlice';
import { aktifHesapAyari, aktifHesapSifirla } from '../../../core/vakit/aktifHesap';
import { HesapAyariServisi } from '../../../domain/services/HesapAyariServisi';
import { Depolama } from '../../../data/local/Depolama';

const mockYay = jest.fn().mockResolvedValue(undefined);
jest.mock('../../../domain/services/KonumDegisikligiServisi', () => ({ konumDegistiUygula: (k: unknown) => mockYay(k) }));

let koordinatlar = { lat: 41, lng: 29 };
const magaza = () => configureStore({ reducer: { hesap: hesapReducer, konum: () => ({ koordinatlar }) } });

beforeEach(async () => {
  await AsyncStorage.clear();
  HesapAyariServisi._sifirla();
  aktifHesapSifirla();
  mockYay.mockClear();
  koordinatlar = { lat: 41, lng: 29 };
});

it('iyimser ayar store’a düştüğü anda vakit hesabı da yeni yöntemdedir (açık ekran eski saatte kalmaz)', async () => {
  const store = magaza();
  const is = store.dispatch(hesapAyariniKaydet({ profil: 'jakim' }));
  expect(store.getState().hesap.ayar.profil).toBe('jakim');
  expect(aktifHesapAyari().profil).toBe('jakim');
  await is;
  expect(mockYay).toHaveBeenCalledTimes(1);
});

it('ayar yazılamazsa store ve vakit hesabı diskteki yönteme döner', async () => {
  const yaz = jest.spyOn(Depolama, 'yaz').mockRejectedValueOnce(new Error('disk dolu'));
  const store = magaza();
  await store.dispatch(hesapAyariniKaydet({ profil: 'jakim' }));
  yaz.mockRestore();
  expect(store.getState().hesap.ayar.profil).toBe('diyanet');
  expect(aktifHesapAyari().profil).toBe('diyanet');
});

it('konum yokken kaydedilen ayar sonraki yaymaları kilitlemez', async () => {
  const store = magaza();
  koordinatlar = { lat: 0, lng: 0 };
  await store.dispatch(hesapAyariniKaydet({ profil: 'jakim' }));
  expect(mockYay).not.toHaveBeenCalled();
  koordinatlar = { lat: 3, lng: 101 };
  await store.dispatch(hesapAyariniKaydet({ profil: 'diyanet' }));
  expect(mockYay).toHaveBeenCalledWith({ lat: 3, lng: 101 });
});
