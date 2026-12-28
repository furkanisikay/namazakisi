import * as Notifications from 'expo-notifications';
import { act, renderHook } from '@testing-library/react-native';
import { useKocOnerisiIstegi } from '../useKocOnerisiIstegi';

jest.mock('../../../domain/services/KocOneriServisi', () => ({ KOC_ONERI_TIPI: 'koc_oneri' }));
const yanit = (date: number, tip = 'koc_oneri') => ({ notification: { date, request: { content: { data: { tip, oneri: 'sesliOkuma', vakit: 'ikindi' } } } } });
const sonYanit = Notifications.getLastNotificationResponse as jest.Mock;

beforeEach(() => {
  sonYanit.mockReset().mockReturnValue(null);
  (Notifications.addNotificationResponseReceivedListener as jest.Mock).mockReturnValue({ remove: jest.fn() });
});

it('öneriye dokununca bir kez açılır; yeniden kurulumda aynı dokunuş açmaz', async () => {
  sonYanit.mockReturnValue(yanit(Date.now()));
  const a = await renderHook(() => useKocOnerisiIstegi(true));
  expect(a.result.current.oneri).toEqual({ id: 'sesliOkuma', vakit: 'ikindi' });
  await act(async () => a.result.current.kapat());
  expect(a.result.current.oneri).toBeNull();
  expect((await renderHook(() => useKocOnerisiIstegi(true))).result.current.oneri).toBeNull();
});

it.each([
  ['başka bildirim', () => yanit(Date.now() + 1, 'gun_sonu')],
  ['dünkü dokunuş', () => yanit(Date.now() - 24 * 3600_000)],
])('açılmaz: %s', async (_, y) => {
  sonYanit.mockReturnValue(y());
  expect((await renderHook(() => useKocOnerisiIstegi(true))).result.current.oneri).toBeNull();
});
