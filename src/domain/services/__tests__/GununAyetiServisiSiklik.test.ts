/**
 * Ayetin değişme sıklığı: kayıt native plana yansır, bozuk ya da okunamayan kayıt günde bire düşer,
 * açık ekranlar değişimi duyar.
 */
import { NativeModules, Platform } from 'react-native';

jest.mock('../../../../modules/expo-siri-kisayollari/src', () => ({ siriVeriYazici: () => null }));
const mockDepo = new Map<string, unknown>();
jest.mock('../../../data/local/Depolama', () => ({
  Depolama: {
    oku: jest.fn((k: string) => Promise.resolve(mockDepo.get(k) ?? null)),
    yaz: jest.fn((k: string, v: unknown) => {
      mockDepo.set(k, v);
      return Promise.resolve();
    }),
  },
}));

import { GununAyetiServisi } from '../GununAyetiServisi';
import { DEPOLAMA_ANAHTARLARI } from '../../../core/constants/UygulamaSabitleri';

const ISTANBUL = { lat: 41.01, lng: 28.97 };
/** Yeni süreç: singleton'ın bellekteki sıklığı ve son yükü yoktur. */
const yeniServis = () => new GununAyetiServisi();

describe('GununAyetiServisi sıklık', () => {
  const kaydet = jest.fn((_json: string) => Promise.resolve());
  const eskiModul = NativeModules.WidgetVeri;
  const plan = (): { gun: string; vakitler: number[] }[] => JSON.parse(kaydet.mock.calls[kaydet.mock.calls.length - 1][0]).plan;
  beforeEach(() => {
    mockDepo.clear();
    kaydet.mockClear();
    jest.replaceProperty(Platform, 'OS', 'android');
    NativeModules.WidgetVeri = { gununAyetiKaydet: kaydet };
  });
  afterEach(() => {
    NativeModules.WidgetVeri = eskiModul;
    jest.restoreAllMocks();
  });

  it('varsayılan ve bozuk kayıt: 14 gün, günde bir', async () => {
    await yeniServis().yaz(ISTANBUL);
    expect(plan()).toHaveLength(14);
    mockDepo.set(DEPOLAMA_ANAHTARLARI.GUNUN_AYETI_SIKLIK, 5);
    const s = yeniServis();
    await s.yaz(ISTANBUL);
    expect(plan()).toHaveLength(14);
    expect(s.siklikAnlik()).toBe('gun');
  });

  it('saatlik seçim hemen yazılır, haber verilir ve yeni süreçte korunur', async () => {
    const s = yeniServis();
    await s.yaz(ISTANBUL);
    const dinleyen = jest.fn();
    const kapat = s.siklikDinle(dinleyen);
    await s.siklikKaydet(1);
    expect(dinleyen).toHaveBeenCalledTimes(1);
    expect(plan().length).toBeGreaterThan(7 * 24 - 2);
    expect(plan().every((p) => p.vakitler.length === 5)).toBe(true);
    kapat();
    const yeni = yeniServis();
    await yeni.yaz(ISTANBUL);
    expect(yeni.siklikAnlik()).toBe(1);
    expect(plan().length).toBeGreaterThan(7 * 24 - 2);
  });

  it('her vakitte: 14 gün, günde beş kayıt', async () => {
    const s = yeniServis();
    await s.yaz(ISTANBUL);
    await s.siklikKaydet('vakit');
    expect(plan()).toHaveLength(70);
  });
});
