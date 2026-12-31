import * as Notifications from 'expo-notifications';
import { renderHook } from '@testing-library/react-native';
import { useBildirimGezinmesi } from '../useBildirimGezinmesi';

const mockHaricTut = jest.fn().mockResolvedValue('Ev yanı mescit');
jest.mock('../../../domain/services/IosCamiBildirimServisi', () => ({ iosCamiHaricTut: (...a: unknown[]) => mockHaricTut(...a) }));

const yanit = (id: string, actionIdentifier = 'nasil_kilinir_action', data: object = {}) => ({
  actionIdentifier,
  notification: { date: 1, request: { identifier: id, content: { data } } },
});
const nav = (hazir = true) => ({ isReady: jest.fn(() => hazir), navigate: jest.fn() });
const sonYanit = Notifications.getLastNotificationResponse as jest.Mock;
let dinleyici: (y: unknown) => void;

beforeEach(() => {
  sonYanit.mockReset().mockReturnValue(null);
  (Notifications.addNotificationResponseReceivedListener as jest.Mock).mockImplementation((fn) => {
    dinleyici = fn;
    return { remove: jest.fn() };
  });
});

it('soğuk açılışta gezinme hazır olunca rehberi teheccüdde bir kez açar', async () => {
  sonYanit.mockReturnValue(yanit('a'));
  const n = nav(false);
  const { result } = await renderHook(() => useBildirimGezinmesi(true, n as never));
  expect(n.navigate).not.toHaveBeenCalled();
  n.isReady.mockReturnValue(true);
  result.current();
  result.current();
  expect(n.navigate.mock.calls).toEqual([
    ['MainTabs', { screen: 'Ayarlar', params: { screen: 'NamazRehberi', params: { namaz: 'teheccud' }, initial: false } }],
  ]);
});

it('uygulama açıkken dinleyiciden açar; başka düğme gezdirmez', async () => {
  const n = nav();
  await renderHook(() => useBildirimGezinmesi(true, n as never));
  dinleyici(yanit('b', 'kildim'));
  expect(n.navigate).not.toHaveBeenCalled();
  dinleyici(yanit('b'));
  expect(n.navigate).toHaveBeenCalledTimes(1);
});

it('hutbesi inmiş cuma hatırlatmasına ve haftanın sorusuna dokununca o hutbeyi açar', async () => {
  const n = nav();
  await renderHook(() => useBildirimGezinmesi(true, n as never));
  const dokun = Notifications.DEFAULT_ACTION_IDENTIFIER;
  dinleyici(yanit('c1', dokun, { tip: 'cuma_hatirlatma' })); // hutbe inmemiş: gezinmez
  expect(n.navigate).not.toHaveBeenCalled();
  dinleyici(yanit('c2', dokun, { tip: 'cuma_hatirlatma', tarih: '2026-12-25' }));
  dinleyici(yanit('c3', dokun, { tip: 'hutbe_soru', tarih: '2026-12-25' }));
  expect(n.navigate).toHaveBeenCalledTimes(2);
  expect(n.navigate).toHaveBeenLastCalledWith('MainTabs', {
    screen: 'Ayarlar',
    params: { screen: 'CumaHutbesi', params: { tarih: '2026-12-25' }, initial: false },
  });
});

it('iPhone cami bildirimindeki "Cami değil": önce yeri kaydeder, sonra geri alma satırının olduğu sayfayı açar', async () => {
  const n = nav();
  await renderHook(() => useBildirimGezinmesi(true, n as never));
  dinleyici(yanit('d', 'cami_degil_action', { tip: 'muhafiz', yer: 'osm:n9' }));
  expect(mockHaricTut).toHaveBeenCalledWith('osm:n9');
  await new Promise((r) => setImmediate(r));
  expect(n.navigate).toHaveBeenCalledWith('MainTabs', { screen: 'Ayarlar', params: { screen: 'CamideyimAyarlari', initial: false } });
});
