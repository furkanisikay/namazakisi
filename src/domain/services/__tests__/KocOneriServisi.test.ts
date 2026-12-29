import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { DEPOLAMA_ANAHTARLARI } from '../../../core/constants/UygulamaSabitleri';
import { kocOnerisiSec } from '../../../core/koc/oneriler';
import { kocOnerisiKabulEdildi, kocOnerisiniTazele } from '../KocOneriServisi';

jest.mock('../../../core/koc/oneriler', () => ({ KOC_KAYIT_GUNU: 30, kocOnerisiSec: jest.fn() }));
jest.mock('../../../data/local/LocalKoordinatOkuyucu', () => ({ hamKoordinatOku: async () => ({ lat: 41, lng: 29 }) }));
jest.mock('../../../data/local/LocalCihazRoluServisi', () => ({ hatirlatmaKurulabilirMi: async () => true }));
jest.mock('../../../data/local/LocalMuhafizOkuyucu', () => ({ muhafizDurumunuOku: async () => null }));
jest.mock('../../../data/local/LocalGeceSessizligiOkuyucu', () => ({ geceSessizliginiOku: async () => null }));
jest.mock('../../../data/local/LocalOzelGunOkuyucu', () => ({ ozelGunSuzgeciniOku: async () => () => false }));
jest.mock('../../../data/local/LocalNamazServisi', () => ({ kayitDegistiDinleyicisiEkle: jest.fn() }));
jest.mock('../GunSonuHatirlaticiServisi', () => ({ kilinanVakitleriOku: async () => ({}) }));

const karar = kocOnerisiSec as jest.Mock;
const kur = Notifications.scheduleNotificationAsync as jest.Mock;
const iptal = Notifications.cancelScheduledNotificationAsync as jest.Mock;
const an = new Date(Date.now() + 3 * 3600_000);
const oneri = { id: 'sabahAlarmi', an, gun: '2026-12-28', vakit: 'imsak', vakitAni: an };
const hafiza = async () => JSON.parse((await AsyncStorage.getItem(DEPOLAMA_ANAHTARLARI.KOC_ONERILERI)) ?? 'null');

beforeEach(async () => {
  jest.clearAllMocks();
  jest.replaceProperty(Platform, 'OS', 'android');
  await AsyncStorage.clear();
  karar.mockReturnValue(oneri);
});

it('tek bildirim kurar, aynı kararda yeniden kurmaz', async () => {
  await kocOnerisiniTazele();
  await kocOnerisiniTazele();
  expect(kur).toHaveBeenCalledTimes(1);
  expect(kur.mock.calls[0][0]).toMatchObject({ identifier: 'koc_oneri_2026-12-28', content: { data: { tip: 'koc_oneri', oneri: 'sabahAlarmi' } } });
  expect((await hafiza()).planli.anMs).toBe(an.getTime());
});

it('Kıldım düğmesini öğreten bildirimin düğmesi o vakti işaretler', async () => {
  karar.mockReturnValue({ ...oneri, id: 'kildimDugmesi', vakit: 'ogle' });
  await kocOnerisiniTazele();
  expect(kur.mock.calls[0][0]).toMatchObject({
    identifier: 'muhafiz_2026-12-28_vakit_ogle_koc', // native Kıldım vakti kimlikten okur (`BildirimKildimKurallari`)
    content: { categoryIdentifier: 'muhafiz_category', data: { tip: 'gunSonu', vakit: 'ogle', tarih: '2026-12-28' } },
  });
});

it('gerek kalmayınca bekleyeni kaldırır ve gösterilmiş saymaz', async () => {
  await kocOnerisiniTazele();
  karar.mockReturnValue(null);
  await kocOnerisiniTazele();
  expect(iptal).toHaveBeenCalledWith('koc_oneri_2026-12-28');
  expect(await hafiza()).toEqual({ gosterimler: {}, kabuller: {} });
});

it('kabulü yazar', async () => {
  await kocOnerisiKabulEdildi('sabahAlarmi', '2026-12-28');
  expect((await hafiza()).kabuller).toEqual({ sabahAlarmi: '2026-12-28' });
});

it('öneri başka güne kayınca eskisini kaldırır', async () => {
  await kocOnerisiniTazele();
  karar.mockReturnValue({ ...oneri, gun: '2026-12-29', an: new Date(an.getTime() + 86_400_000) });
  await kocOnerisiniTazele();
  expect(iptal).toHaveBeenCalledWith('koc_oneri_2026-12-28');
  expect(kur.mock.calls[1][0].identifier).toBe('koc_oneri_2026-12-29');
});
