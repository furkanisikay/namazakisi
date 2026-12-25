/** Eksik yazılmış seri/rekorun yüklemede kayıtlardan BİR KEZ onarılması (gerçek depolama yolu). */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { configureStore } from '@reduxjs/toolkit';
import seriReducer, { ozelGunBaslat, ozelGunBitir, seriOzetiSelector, seriVerileriniYukle, seriyiSifirla } from '../seriSlice';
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
const storeOlustur = () =>
  configureStore({ reducer: { seri: seriReducer }, middleware: (m) => m({ serializableCheck: false }) });
const yukle = async () => {
  const store = storeOlustur();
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

describe('seriyiSifirla', () => {
  it('uygulama yeniden açılınca da sıfır kalır, kayıtlardan geri gelmez', async () => {
    await AsyncStorage.clear();
    await seriYaz(20);
    await gunleriYaz(0, 19);
    const store = storeOlustur();
    await store.dispatch(seriVerileriniYukle());
    await store.dispatch(seriyiSifirla()).unwrap();
    expect(store.getState().seri.sonYukleme).not.toBeNull();
    expect(seriOzetiSelector(store.getState())).toMatchObject({ mevcutSeri: 0, enUzunSeri: 0 });
    expect(await yukle()).toMatchObject({ mevcutSeri: 0, enUzunSeri: 0 });
  });
});

describe('ozelGunBitir', () => {
  it('erken bitirilen aralığın bitişini bugüne kısaltır', async () => {
    const store = storeOlustur();
    await store.dispatch(ozelGunBaslat({ baslangicTarihi: '2026-01-01', bitisTarihi: '2999-01-01' }));
    await store.dispatch(ozelGunBitir());
    const [kayit] = store.getState().seri.ozelGunAyarlari.gecmisKayitlar;
    expect(kayit.bitisTarihi < '2999').toBe(true);
    expect(kayit.baslangicTarihi).toBe('2026-01-01');
  });
});
