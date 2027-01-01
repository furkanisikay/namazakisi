import * as React from 'react';
import { Text } from 'react-native';
import { act, render } from '@testing-library/react-native';

const depo = new Map<string, string>();
const bildirim = jest.fn();
Object.assign(globalThis, {
  localStorage: { getItem: (a: string) => depo.get(a) ?? null, setItem: (a: string, d: string) => void depo.set(a, d) },
  Notification: Object.assign(bildirim, { permission: 'granted' }),
});

jest.mock('expo-notifications', () => ({}));
type Modul = {
  tetikAni: (t: object | null, simdi: Date) => number;
  scheduleNotificationAsync: (i: object) => Promise<string>;
  getAllScheduledNotificationsAsync: () => Promise<{ identifier: string }[]>;
  cancelScheduledNotificationAsync: (id: string) => Promise<void>;
};
const yukle = (): Modul => {
  let modul!: Modul;
  jest.isolateModules(() => {
    modul = require('../bildirimler');
  });
  return modul;
};

describe('tarayıcı bildirimleri', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    depo.clear();
    bildirim.mockClear();
  });
  afterEach(() => jest.useRealTimers());

  it('sayfa açıkken zamanında gösterir, iptal edileni göstermez', async () => {
    const b = yukle();
    await b.scheduleNotificationAsync({ identifier: 'a', content: { title: 'İkindi' }, trigger: { date: Date.now() + 60_000 } });
    await b.scheduleNotificationAsync({ identifier: 'b', content: { title: 'Akşam' }, trigger: { date: Date.now() + 60_000 } });
    await b.cancelScheduledNotificationAsync('b');
    jest.advanceTimersByTime(59_000);
    expect(bildirim).not.toHaveBeenCalled();
    jest.advanceTimersByTime(1_000);
    expect(bildirim).toHaveBeenCalledTimes(1);
    expect(bildirim.mock.calls[0][0]).toBe('İkindi');
    expect(await b.getAllScheduledNotificationsAsync()).toEqual([]);
  });

  it('plan sayfa yenilenince geri kurulur, 24 günden uzak bildirim hemen patlamaz', async () => {
    await yukle().scheduleNotificationAsync({ identifier: 'uzak', content: {}, trigger: { date: Date.now() + 40 * 86_400_000 } });
    jest.clearAllTimers();
    expect(await yukle().getAllScheduledNotificationsAsync()).toHaveLength(1);
    jest.advanceTimersByTime(39 * 86_400_000);
    expect(bildirim).not.toHaveBeenCalled();
    jest.advanceTimersByTime(86_400_000);
    expect(bildirim).toHaveBeenCalledTimes(1);
  });

  it('günlük tetik geçmişse ertesi güne düşer', () => {
    const simdi = new Date(2027, 0, 1, 22, 0);
    expect(yukle().tetikAni({ hour: 21, minute: 30 }, simdi)).toBe(new Date(2027, 0, 2, 21, 30).getTime());
  });
});

it('rehber sayfasının güvenlik kuralı tanınıyor ve siteye çevriliyor', () => {
  const html = jest.requireActual<typeof import('fs')>('fs').readFileSync('assets/rehber/sayfa.html', 'utf8');
  const { sayfayiUyarla } = jest.requireActual<typeof import('../gomuluSayfa')>('../gomuluSayfa');
  const kural = /Content-Security-Policy" content="([^"]*)"/.exec(sayfayiUyarla(html, 'https://ornek.test'));
  expect(kural?.[1]).toContain('script-src https://ornek.test');
  expect(kural?.[1]).not.toContain('file:');
  expect(sayfayiUyarla(html, 'x')).toContain('window.ReactNativeWebView=');
});

it('gün sayfaları: setPage seçili sayfayı değiştirir ve bildirir, sınırı aşmaz', () => {
  const GunSayfalari = jest.requireActual<typeof import('../gunSayfalari')>('../gunSayfalari').default;
  Object.assign(globalThis, { window: Object.assign(globalThis.window ?? {}, { addEventListener: jest.fn(), removeEventListener: jest.fn() }) });
  const ref = React.createRef<{ setPage: (n: number) => void }>();
  const secildi = jest.fn();
  render(
    <GunSayfalari ref={ref} initialPage={1} onPageSelected={secildi}>
      <Text>dün</Text>
      <Text>bugün</Text>
    </GunSayfalari>
  );
  act(() => ref.current?.setPage(5));
  expect(secildi).not.toHaveBeenCalled();
  act(() => ref.current?.setPage(0));
  expect(secildi).toHaveBeenCalledWith({ nativeEvent: { position: 0 } });
});

it('Drive belirteci: dokunuşla alınır, süresi dolunca sessizce verilmez', async () => {
  let yanit: object = { access_token: 'T', expires_in: 3600, scope: 'drive' };
  Object.assign(globalThis, {
    google: { accounts: { oauth2: { initTokenClient: (a: { callback: (y: object) => void }) => ({ requestAccessToken: () => a.callback(yanit) }) } } },
  });
  const yetki = jest.requireActual<typeof import('../../../modules/expo-google-yetki/src')>('../../../modules/expo-google-yetki/src/index.web');
  expect(yetki.googleYetkisiKullanilabilirMi()).toBe(false); // derlemede istemci kimliği yok → eşitleme sunulmaz
  expect(await yetki.googleYetkiAl(['drive'], false)).toEqual({ durum: 'cozumGerekli' });
  expect(await yetki.googleYetkiAl(['drive'], true)).toEqual({ durum: 'izin', belirtec: 'T', kapsamlar: ['drive'] });
  expect(await yetki.googleYetkiAl(['drive'], false)).toMatchObject({ durum: 'izin', belirtec: 'T' });
  const saat = jest.spyOn(Date, 'now').mockReturnValue(Date.now() + 3_600_000);
  expect(await yetki.googleYetkiAl(['drive'], false)).toEqual({ durum: 'cozumGerekli' });
  saat.mockRestore();
  yanit = { error: 'access_denied' };
  expect(await yetki.googleYetkiAl(['drive'], true)).toEqual({ durum: 'iptal' });
});

describe('tarayıcı dosyaları', () => {
  const { File, Directory, Paths, writeAsStringAsync, readAsStringAsync, cacheDirectory } = require('../dosyalar') as typeof import('../dosyalar');

  it('yazılan metin geri okunur', async () => {
    await writeAsStringAsync(`${cacheDirectory}yedek.json`, '{"a":1}');
    expect(await readAsStringAsync(`${cacheDirectory}yedek.json`)).toBe('{"a":1}');
    expect(new File(Paths.cache, 'yedek.json').textSync()).toBe('{"a":1}');
    expect(new File(Paths.document, 'yok').exists).toBe(false);
  });

  it('indirilen ses asıl adresinden çalar, taşınınca da', async () => {
    const klasor = new Directory(Paths.cache, 'ses');
    const gecici = new File(klasor, '1.tmp');
    const dosya = new File(klasor, '1.mp3');
    await File.downloadFileAsync('https://ornek.test/1.mp3', gecici);
    await gecici.move(dosya);
    expect([gecici.exists, dosya.exists, dosya.uri]).toEqual([false, true, 'https://ornek.test/1.mp3']);
    expect(klasor.list()).toHaveLength(1);
  });
});

it('izin düğmesi tarayıcıda nereye basılacağını söyler', async () => {
  const { KisaBildirimKatmani } = require('../../presentation/components/common/KisaBildirim');
  require('../baslangic');
  const { Linking } = require('react-native');
  const { findByText } = await render(<KisaBildirimKatmani />);
  await act(async () => Linking.openSettings());
  expect(await findByText(/adres çubuğunun/)).toBeTruthy();
});
