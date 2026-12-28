import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { DEPOLAMA_ANAHTARLARI } from '../../../core/constants/UygulamaSabitleri';
import { sabahAlarmiOnerisi } from '../../../core/koc/sabahAlarmiOnerisi';
import { KOC_ONERI_ID, kocOnerisiKabulEdildi, kocOnerisiniTazele } from '../KocOneriServisi';

jest.mock('../../../core/koc/sabahAlarmiOnerisi', () => ({ SABAH_PENCERE_GUN: 14, sabahAlarmiOnerisi: jest.fn() }));
jest.mock('../../../data/local/LocalKoordinatOkuyucu', () => ({ hamKoordinatOku: async () => ({ lat: 41, lng: 29 }) }));
jest.mock('../../../data/local/LocalCihazRoluServisi', () => ({ hatirlatmaKurulabilirMi: async () => true }));
jest.mock('../../../data/local/LocalMuhafizOkuyucu', () => ({ muhafizDurumunuOku: async () => null }));
jest.mock('../../../data/local/LocalGeceSessizligiOkuyucu', () => ({ geceSessizliginiOku: async () => null }));
jest.mock('../../../data/local/LocalOzelGunOkuyucu', () => ({ ozelGunSuzgeciniOku: async () => () => false }));
jest.mock('../../../data/local/LocalNamazServisi', () => ({ kayitDegistiDinleyicisiEkle: jest.fn() }));
jest.mock('../GunSonuHatirlaticiServisi', () => ({ kilinanVakitleriOku: async () => ({}) }));

const karar = sabahAlarmiOnerisi as jest.Mock;
const kur = Notifications.scheduleNotificationAsync as jest.Mock;
const iptal = Notifications.cancelScheduledNotificationAsync as jest.Mock;
const an = new Date(Date.now() + 3 * 3600_000);
const oneri = { an, aksam: '2026-12-28', gun: '2026-12-29', alarm: an, gunes: an, imsak: an };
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
  expect(kur.mock.calls[0][0]).toMatchObject({ identifier: KOC_ONERI_ID, content: { data: { tip: 'koc_oneri', oneri: 'sabahAlarmi' } } });
  expect((await hafiza()).planli.anMs).toBe(an.getTime());
});

it('gerek kalmayınca bekleyeni kaldırır ve gösterilmiş saymaz', async () => {
  await kocOnerisiniTazele();
  karar.mockReturnValue(null);
  await kocOnerisiniTazele();
  expect(iptal).toHaveBeenCalledWith(KOC_ONERI_ID);
  expect(await hafiza()).toEqual({ gosterimler: {}, kabuller: {} });
});

it('kabulü yazar', async () => {
  await kocOnerisiKabulEdildi('sabahAlarmi', '2026-12-28');
  expect((await hafiza()).kabuller).toEqual({ sabahAlarmi: '2026-12-28' });
});
