/** Eksik yazılmış seri/rekorun yüklemede kayıtlardan BİR KEZ onarılması (gerçek depolama yolu). */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { configureStore } from '@reduxjs/toolkit';
import seriReducer, { seriOzetiSelector, seriVerileriniYukle } from '../seriSlice';
import { DEPOLAMA_ANAHTARLARI, NAMAZ_ISIMLERI } from '../../../core/constants/UygulamaSabitleri';
import { gunEkle } from '../../../core/utils/TarihYardimcisi';

jest.mock('../../../domain/services/BildirimServisi', () => ({
  BildirimServisi: { getInstance: jest.fn(() => ({ bildirimPlanla: jest.fn(), bildirimIptalEt: jest.fn() })) },
}));

const g = (i: number) => gunEkle('2026-03-01', i);
const tamGun = JSON.stringify(Object.fromEntries(NAMAZ_ISIMLERI.map((ad) => [ad, true])));
const gunleriYaz = (ilk: number, son: number) =>
  Promise.all(
    Array.from({ length: son - ilk + 1 }, (_, i) =>
      AsyncStorage.setItem(`${DEPOLAMA_ANAHTARLARI.NAMAZ_GUN_ONEK}${g(ilk + i)}`, tamGun)
    )
  );
const seriYaz = (sayi: number) =>
  AsyncStorage.setItem(
    DEPOLAMA_ANAHTARLARI.SERI_DURUMU,
    JSON.stringify({ mevcutSeri: sayi, enUzunSeri: sayi, sonTamGun: g(19), seriBaslangici: g(15), toparlanmaDurumu: null })
  );
const yukle = async () => {
  const store = configureStore({ reducer: { seri: seriReducer }, middleware: (m) => m({ serializableCheck: false }) });
  await store.dispatch(seriVerileriniYukle());
  return seriOzetiSelector(store.getState());
};

describe('seriVerileriniYukle — bir kezlik onarım', () => {
  beforeEach(() => AsyncStorage.clear());

  it('onarır, diske yazar ve ikinci yüklemede yeniden koşmaz', async () => {
    await seriYaz(5);
    await gunleriYaz(0, 19);
    expect(await yukle()).toMatchObject({ mevcutSeri: 20, enUzunSeri: 20 });
    expect(JSON.parse((await AsyncStorage.getItem(DEPOLAMA_ANAHTARLARI.SERI_DURUMU))!).enUzunSeri).toBe(20);

    await seriYaz(5);
    expect(await yukle()).toMatchObject({ enUzunSeri: 5 });
  });

  it('kayıt yokken işaret konmaz: sonradan gelen eski yedek de onarılır', async () => {
    expect(await yukle()).toMatchObject({ enUzunSeri: 0 });
    await seriYaz(5);
    await gunleriYaz(0, 19);
    expect(await yukle()).toMatchObject({ enUzunSeri: 20 });
  });
});
