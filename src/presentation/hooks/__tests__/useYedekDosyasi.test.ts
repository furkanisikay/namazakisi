import { Linking, Platform } from 'react-native';
import { act, renderHook } from '@testing-library/react-native';
import { useYedekDosyasi, yedekDosyasiMi } from '../useYedekDosyasi';

const nav = (kok: string) => ({
  isReady: jest.fn(() => true),
  getRootState: jest.fn(() => ({ routes: [{ name: kok }] })),
  navigate: jest.fn(),
});
const hedef = (uri: string) => [
  'MainTabs',
  { screen: 'Ayarlar', params: { screen: 'IceAktarmaSihirbazi', params: { uri, an: expect.any(Number) }, initial: false } },
];
let dinleyici: (o: { url: string }) => void;

beforeEach(() => {
  jest.replaceProperty(Platform, 'OS', 'android');
  jest.spyOn(Linking, 'addEventListener').mockImplementation(((_: string, fn: typeof dinleyici) => {
    dinleyici = fn;
    return { remove: jest.fn() };
  }) as never);
});
afterEach(() => jest.restoreAllMocks());

it('kurulum sürerken dokunulan dosyayı bekletir, ana ekran gelince bir kez açar', async () => {
  jest.spyOn(Linking, 'getInitialURL').mockResolvedValue('content://indirilenler/1');
  const n = nav('KurulumSihirbazi');
  const { result } = await renderHook(() => useYedekDosyasi(n as never));
  await act(async () => undefined);
  expect(n.navigate).not.toHaveBeenCalled();
  n.getRootState.mockReturnValue({ routes: [{ name: 'MainTabs' }] });
  result.current();
  result.current();
  expect(n.navigate.mock.calls).toEqual([hedef('content://indirilenler/1')]);
});

it('uygulama açıkken yalnız dosya adresini açar', async () => {
  const n = nav('MainTabs');
  await renderHook(() => useYedekDosyasi(n as never));
  dinleyici({ url: 'namazakisi://kible' });
  expect(n.navigate).not.toHaveBeenCalled();
  dinleyici({ url: 'content://indirilenler/2' });
  expect(n.navigate.mock.calls).toEqual([hedef('content://indirilenler/2')]);
});

it('her platform yalnız kendi dosya adresini tanır (Android başka uygulamanın file:// yolunu açmaz)', () => {
  expect(yedekDosyasiMi('file:///data/x.json')).toBe(false);
  jest.replaceProperty(Platform, 'OS', 'ios');
  expect(yedekDosyasiMi('file:///Inbox/x.json')).toBe(true);
  expect(yedekDosyasiMi('content://x')).toBe(false);
  expect(yedekDosyasiMi(null)).toBe(false);
});
