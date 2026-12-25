import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Notifications from 'expo-notifications';
import { NativeModules, Platform } from 'react-native';
import { VARSAYILAN_SERI_AYARLARI } from '../../../core/types/SeriTipleri';
import { bugunuAl, gunEkle } from '../../../core/utils/TarihYardimcisi';
import { localSeriAyarlariniKaydet, localSeriDurumunuKaydet } from '../../../data/local/LocalSeriServisi';
import { bosSeriDurumuOlustur } from '../SeriHesaplayiciServisi';
import { yasayanSeriTestSifirla, yasayanSeriyiGuncelle } from '../YasayanSeriServisi';

const zamanla = Notifications.scheduleNotificationAsync as unknown as jest.Mock;
const iptal = Notifications.cancelScheduledNotificationAsync as unknown as jest.Mock;
const seriKaydet = jest.fn();
const okuyucu = (kimlikler: string[]) => ({
  oku: async () => kimlikler.map((identifier) => ({ identifier })) as Notifications.NotificationRequest[],
});
/** Bugünün 10:00'ı: konum yokken gün 05:00'te başlar, dün 13:00'te kapanır. */
const sabah = () => new Date(new Date().setHours(10, 0, 0, 0));

beforeEach(async () => {
  jest.clearAllMocks();
  zamanla.mockResolvedValue('ok');
  iptal.mockResolvedValue(undefined);
  jest.replaceProperty(Platform, 'OS', 'android');
  NativeModules.WidgetVeri = { seriKaydet };
  yasayanSeriTestSifirla();
  await AsyncStorage.clear();
  await localSeriDurumunuKaydet({
    ...bosSeriDurumuOlustur(), mevcutSeri: 25, enUzunSeri: 25, sonTamGun: gunEkle(bugunuAl(), -1), korumaSayisi: 1, korumaBirikimi: 0,
  });
});
afterEach(() => {
  delete NativeModules.WidgetVeri;
  jest.restoreAllMocks();
});

test('çizelgeyi native yazar (aynı içerik ikinci kez yazılmaz) ve koruma ile buz bildirimlerini kurar', async () => {
  await yasayanSeriyiGuncelle(sabah(), okuyucu(['seri_koruma_eski', 'baska']));
  await yasayanSeriyiGuncelle(sabah(), okuyucu([]));
  expect(seriKaydet).toHaveBeenCalledTimes(1);
  const yuk = JSON.parse(seriKaydet.mock.calls[0][0]) as { surum: number; girisler: { hal: string; sayi: number }[] };
  expect(yuk.surum).toBe(1);
  expect(yuk.girisler.map((g) => `${g.hal} ${g.sayi}`)).toEqual(['canli 25', 'korundu 25', 'canli 25', 'buzlu 25']);
  expect(iptal.mock.calls).toEqual([['seri_koruma_eski']]);
  expect(zamanla.mock.calls.slice(0, 2).map((c) => c[0].identifier)).toEqual([
    `seri_koruma_${bugunuAl()}`, `seri_koruma_${gunEkle(bugunuAl(), 1)}`,
  ]);
});

test('"Günü tamamlamadıysam" kapalıysa bildirim kurulmaz, çizelge yine yazılır', async () => {
  await localSeriAyarlariniKaydet({ ...VARSAYILAN_SERI_AYARLARI, gunSonuBildirimAktif: false });
  await yasayanSeriyiGuncelle(sabah(), okuyucu(['seri_koruma_eski']));
  expect(zamanla).not.toHaveBeenCalled();
  expect(iptal).toHaveBeenCalledWith('seri_koruma_eski');
  expect(seriKaydet).toHaveBeenCalledTimes(1);
});
