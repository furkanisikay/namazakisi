import * as Notifications from 'expo-notifications';
import { renderHook } from '@testing-library/react-native';
import { useNasilKilinirIstegi } from '../useNasilKilinirIstegi';

const yanit = (id: string, actionIdentifier = 'nasil_kilinir_action') => ({
  actionIdentifier,
  notification: { date: 1, request: { identifier: id } },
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
  const { result } = await renderHook(() => useNasilKilinirIstegi(true, n as never));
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
  await renderHook(() => useNasilKilinirIstegi(true, n as never));
  dinleyici(yanit('b', 'kildim'));
  expect(n.navigate).not.toHaveBeenCalled();
  dinleyici(yanit('b'));
  expect(n.navigate).toHaveBeenCalledTimes(1);
});
