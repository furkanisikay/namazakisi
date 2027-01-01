/** Kutu, hızlı ayar ve saat köprüleri: native taraf yoksa ya da eskiyse sessizce "yok" denir. */
import { NativeModules, Platform } from 'react-native';
import {
  hizliAyaraEkle, hizliAyarDurumu, kutuEkle, kutuKartiGosterilsinMi, kutuOnizlemesi, namazKutusuEklenebilirMi, namazKutusunuEkle,
} from '../namazKutusu';
import { saatteMagazayiAc, saatteUygulamaEksikMi } from '../saatteYukleme';

const eski = { kutu: NativeModules.WidgetVeri, saat: NativeModules.WearSenkron };
beforeEach(() => jest.replaceProperty(Platform, 'OS', 'android'));
afterEach(() => {
  NativeModules.WidgetVeri = eski.kutu;
  NativeModules.WearSenkron = eski.saat;
  jest.restoreAllMocks();
});

it.each(['ios', 'android'] as const)('%s: köprü yoksa hiçbiri sunulmaz', async (os) => {
  jest.replaceProperty(Platform, 'OS', os);
  // iPhone'da köprü bulunsa bile çağrılmaz.
  NativeModules.WidgetVeri = os === 'ios' ? { kutuSabitle: jest.fn(), widgetSabitlemeDestekleniyorMu: jest.fn().mockResolvedValue(true) } : undefined;
  NativeModules.WearSenkron = undefined;
  expect(await kutuKartiGosterilsinMi()).toBe(false);
  expect(await namazKutusuEklenebilirMi()).toBe(false);
  expect(await kutuOnizlemesi('genis')).toBeNull();
  expect(await kutuEkle('genis')).toBe(false);
  expect(await hizliAyarDurumu()).toBe('yok');
  expect(await hizliAyaraEkle()).toBe(false);
  expect(await saatteUygulamaEksikMi(true)).toBe(false);
  expect(await saatteMagazayiAc()).toBe(false);
});

it('köprü varsa telefonun cevabı aynen döner', async () => {
  const kutuSabitle = jest.fn().mockResolvedValue(true);
  NativeModules.WidgetVeri = {
    kutuSabitle,
    widgetSabitlemeDestekleniyorMu: jest.fn().mockResolvedValue(true),
    widgetEkliMi: jest.fn().mockResolvedValue(false),
    namazWidgetiniSabitle: jest.fn().mockRejectedValue(new Error('pencere açılmadı')),
    kutuOnizlemesi: jest.fn().mockResolvedValue('file:///kutu.png'),
    hizliAyarDurumu: jest.fn().mockResolvedValue('ekli'),
    hizliAyaraEkle: jest.fn().mockResolvedValue(true),
  };
  expect(await kutuKartiGosterilsinMi()).toBe(true);
  expect(await namazKutusuEklenebilirMi()).toBe(true);
  expect(await namazKutusunuEkle()).toBe(false);
  expect(await kutuOnizlemesi('ayet')).toBe('file:///kutu.png');
  expect(await kutuEkle('kucuk')).toBe(true);
  expect(kutuSabitle).toHaveBeenCalledWith('kucuk');
  expect(await hizliAyarDurumu()).toBe('ekli');
  expect(await hizliAyaraEkle()).toBe(true);
});

it('saat uygulaması herkese açık değilken saate hiç sorulmaz', async () => {
  const sor = jest.fn().mockResolvedValue(true);
  NativeModules.WearSenkron = { saatteUygulamaEksikMi: sor, saatteMagazayiAc: jest.fn().mockResolvedValue(true) };
  expect(await saatteUygulamaEksikMi(false)).toBe(false);
  expect(sor).not.toHaveBeenCalled();
  expect(await saatteUygulamaEksikMi(true)).toBe(true);
  expect(await saatteMagazayiAc()).toBe(true);
});
