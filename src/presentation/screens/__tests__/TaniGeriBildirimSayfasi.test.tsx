import React from 'react';
import { Linking } from 'react-native';
import { act, fireEvent, render, waitFor } from '@testing-library/react-native';

const mockNavigate = jest.fn();
const mockGoBack = jest.fn();
let mockParams: { konu?: string } | undefined;
const mockIzinAl = jest.fn(async (..._a: unknown[]) => true);
jest.mock('../../components/izin/izinAl', () => ({ izinAl: (...a: unknown[]) => mockIzinAl(...a), modalKapansin: async () => undefined, izinHostuBagla: () => () => undefined }));
jest.mock('@react-navigation/native', () => ({
  useNavigation: () => ({ navigate: mockNavigate, goBack: mockGoBack }),
  useRoute: () => ({ params: mockParams }),
}));
jest.mock('@expo/vector-icons/FontAwesome5', () => ({ __esModule: true, default: 'FontAwesome5' }));
jest.mock('react-native-safe-area-context', () => ({
  SafeAreaView: ({ children }: { children: React.ReactNode }) => <>{children}</>,
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));
jest.mock('../../hooks/useHareketAzalt', () => ({ useHareketAzalt: () => true }));
jest.mock('../../store/hooks', () => ({
  useAppDispatch: () => jest.fn(),
  useAppSelector: (s: (st: unknown) => unknown) =>
    s({ tani: { hatirlatmaAcik: true }, konum: { konumModu: 'manuel', seciliIlAdi: 'İstanbul', gpsAdres: null } }),
}));
const mockGonder = jest.fn();
const mockPaylas = jest.fn();
jest.mock('../../../domain/services/TaniGonderServisi', () => ({
  mektubuGonder: (...a: unknown[]) => mockGonder(...a),
  mektubuPaylas: (...a: unknown[]) => mockPaylas(...a),
}));
jest.mock('../../../domain/services/TaniRaporuServisi', () => ({
  teknikKayitMetni: async () => 'TEKNİK KAYIT METNİ',
  telefonSatiri: () => 'Pixel 8, Android 16',
}));
const mockIzin = jest.fn();
jest.mock('../../../domain/services/BildirimIzinOkuyucu', () => ({ izinDurumunuOku: () => mockIzin() }));

import { TaniGeriBildirimSayfasi } from '../TaniGeriBildirimSayfasi';
import { ingilizceyeGec, turkceKalanlar } from '../../../__tests__/yardimci/ingilizceDenetimi';

const ciz = async () => {
  const e = render(<TaniGeriBildirimSayfasi />);
  await act(async () => {});
  return e;
};

beforeEach(() => {
  jest.clearAllMocks();
  mockParams = undefined;
  mockIzin.mockResolvedValue('verildi');
  mockGonder.mockResolvedValue('acildi');
});

describe('TaniGeriBildirimSayfasi', () => {
  test('istek: yazı ve zarftaki iki satır gider, teknik kayıt gitmez', async () => {
    const e = await ciz();
    expect(e.queryByText('Teknik kayıt')).toBeNull();
    fireEvent.changeText(e.getByLabelText('Uygulamada ne olsun isterdiniz?'), 'Güneş saati');
    fireEvent.press(e.getByText('E-postayla gönderin'));
    await waitFor(() => expect(e.getByText('Allah razı olsun')).toBeTruthy());
    const [mektup, kayit] = mockGonder.mock.calls[0];
    expect(mektup).toMatchObject({ baslik: 'İsteğim var', yazi: 'Güneş saati' });
    expect(mektup.ekler).toHaveLength(2);
    expect(kayit).toBeNull();
    fireEvent.press(e.getByText('Tamam'));
    expect(mockGoBack).toHaveBeenCalled();
  });

  test('zarftan çıkarılan telefon ve kayıt GÖNDERİLMEZ', async () => {
    mockParams = { konu: 'kapandi' };
    const e = await ciz();
    fireEvent.press(e.getByText('Pixel 8, Android 16'));
    fireEvent.press(e.getByText('Teknik kayıt'));
    expect(e.getByText('TEKNİK KAYIT METNİ')).toBeTruthy();
    fireEvent.press(e.getByText('Zarftan çıkarın'));
    fireEvent.press(e.getByText('Tamam'));
    fireEvent.press(e.getByText('E-postayla gönderin'));
    await waitFor(() => expect(mockGonder).toHaveBeenCalled());
    const [mektup, kayit] = mockGonder.mock.calls[0];
    expect(mektup.baslik).toBe('Uygulama kapandı');
    expect(JSON.stringify(mektup.ekler)).not.toContain('Pixel');
    expect(kayit).toBeNull();
    await act(async () => {});
  });

  test('sorunda kayıt okunan metnin aynısıyla gider', async () => {
    mockParams = { konu: 'takildi' };
    const e = await ciz();
    fireEvent.press(e.getByText('E-postayla gönderin'));
    await waitFor(() => expect(mockGonder).toHaveBeenCalled());
    expect(mockGonder.mock.calls[0][1]).toBe('TEKNİK KAYIT METNİ');
    await act(async () => {});
  });

  test('şehir yalnız vakit sorununda ve kişi ekleyince gider', async () => {
    const e = await ciz();
    fireEvent.press(e.getByText('Sorun var'));
    await act(async () => {});
    expect(e.queryByText('Şehri ekleyin')).toBeNull();
    fireEvent.press(e.getByText('Vakit yanlış'));
    fireEvent.press(e.getByText('E-postayla gönderin'));
    await waitFor(() => expect(mockGonder).toHaveBeenCalledTimes(1));
    expect(mockGonder.mock.calls[0][0].ekler).not.toContain('İstanbul');
    await act(async () => {});
  });

  test('bildirimler kapalıysa nedenini söyler ve ortak izin kartını açar', async () => {
    mockIzin.mockResolvedValue('reddedildi');
    mockParams = { konu: 'bildirim' };
    const e = await ciz();
    expect(e.getByText('Bildirimler kapalı')).toBeTruthy();
    fireEvent.press(e.getByText('Açın'));
    await waitFor(() => expect(mockIzinAl).toHaveBeenCalledWith('bildirim'));
  });

  test('vazgeçince mektup yerinde kalır; e-posta uygulaması yoksa paylaşım önerilir', async () => {
    mockGonder.mockResolvedValueOnce('iptal').mockResolvedValueOnce('postaYok');
    const e = await ciz();
    fireEvent.changeText(e.getByLabelText('Uygulamada ne olsun isterdiniz?'), 'Güneş saati');
    fireEvent.press(e.getByText('E-postayla gönderin'));
    await act(async () => {});
    expect(e.getByDisplayValue('Güneş saati')).toBeTruthy();
    fireEvent.press(e.getByText('E-postayla gönderin'));
    await waitFor(() => expect(e.getByText('E-posta uygulaması bulunamadı')).toBeTruthy());
    fireEvent.press(e.getByText('Paylaşın'));
    expect(mockPaylas.mock.calls[0][0].yazi).toBe('Güneş saati');
  });

  test('GitHub herkese açık: telefon ve kayıt adrese konmaz', async () => {
    mockParams = { konu: 'kapandi' };
    const ac = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined as never);
    const e = await ciz();
    fireEvent.press(e.getByText('GitHub’da yazın'));
    const adres = decodeURIComponent(ac.mock.calls[0][0]);
    expect(adres).toContain('https://github.com/furkanisikay/namazakisi/issues/new');
    expect(adres).not.toContain('Pixel');
    expect(adres).not.toContain('TEKNİK');
  });

  test('İngilizcede Türkçe kalmaz', async () => {
    const geriAl = ingilizceyeGec();
    mockParams = { konu: 'vakit' };
    const e = await ciz();
    expect(turkceKalanlar(e.toJSON() as never, ['Sorun', 'Kaza'], ).filter((x: string) => !x.includes('İstanbul'))).toEqual([]);
    geriAl();
  });
});
