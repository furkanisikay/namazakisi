/**
 * LocalKonumServisi — konum persistence DAVRANIŞ testleri
 *
 * Kapsanan davranışlar:
 * - Getir: veri yok → null ile başarılı; geçerli veri → parse; getItem fırlatırsa → {basarili:false}
 * - Kaydet: doğru anahtara doğru JSON yazar; setItem fırlatırsa → {basarili:false}
 * - Temizle: removeItem çağrılır → veri kalmaz; hata yolu {basarili:false}
 */

import {
  localKonumAyarlariniGetir,
  localKonumAyarlariniKaydet,
  localKonumVerileriniTemizle,
  VARSAYILAN_KONUM_AYARLARI,
  type KonumAyarlari,
} from '../LocalKonumServisi';
import { DEPOLAMA_ANAHTARLARI } from '../../../core/constants/UygulamaSabitleri';

// In-memory AsyncStorage mock (mock* öneki: jest.mock fabrikası closure dışına erişebilsin).
// mockFirlat* bayrakları catch dallarını davranışsal test etmeye olanak verir.
const mockStore = new Map<string, string>();
const mockHata = {
  getItem: false,
  setItem: false,
  removeItem: false,
};
jest.mock('@react-native-async-storage/async-storage', () => ({
  __esModule: true,
  default: {
    getItem: async (k: string) => {
      if (mockHata.getItem) throw new Error('getItem patladi');
      return mockStore.has(k) ? mockStore.get(k)! : null;
    },
    setItem: async (k: string, v: string) => {
      if (mockHata.setItem) throw new Error('setItem patladi');
      mockStore.set(k, v);
    },
    removeItem: async (k: string) => {
      if (mockHata.removeItem) throw new Error('removeItem patladi');
      mockStore.delete(k);
    },
  },
}));

// Logger'ı sustur
jest.mock('../../../core/utils/Logger', () => ({
  Logger: { warn: jest.fn(), error: jest.fn(), info: jest.fn(), debug: jest.fn() },
}));

const KEY = DEPOLAMA_ANAHTARLARI.KONUM_AYARLARI;

/** Diske yazılı ham JSON'u çözer (test assertion'ları için). */
const diskOku = (): KonumAyarlari | null => {
  const ham = mockStore.get(KEY);
  return ham ? (JSON.parse(ham) as KonumAyarlari) : null;
};

beforeEach(() => {
  mockStore.clear();
  mockHata.getItem = false;
  mockHata.setItem = false;
  mockHata.removeItem = false;
});

describe('localKonumAyarlariniGetir', () => {
  test('kayıtlı veri yokken null ile başarılı döner (slice varsayılan kullansın)', async () => {
    const y = await localKonumAyarlariniGetir();
    expect(y.basarili).toBe(true);
    expect(y.veri).toBeNull();
  });

  test('kayıtlı geçerli veriyi parse edip döner', async () => {
    const kayit: KonumAyarlari = {
      ...VARSAYILAN_KONUM_AYARLARI,
      seciliIlAdi: 'Ankara',
      seciliIlId: 6,
      konumModu: 'oto',
    };
    mockStore.set(KEY, JSON.stringify(kayit));

    const y = await localKonumAyarlariniGetir();
    expect(y.basarili).toBe(true);
    expect(y.veri?.seciliIlAdi).toBe('Ankara');
    expect(y.veri?.seciliIlId).toBe(6);
    expect(y.veri?.konumModu).toBe('oto');
  });

  test('GÖÇ: manuel ilçe kaydındaki İL MERKEZİ koordinatı ilçe merkezine çekilir ve diske yazılır', async () => {
    const eski: KonumAyarlari = {
      ...VARSAYILAN_KONUM_AYARLARI,
      konumModu: 'manuel',
      seciliIlId: 34,
      seciliIlceId: 1622,
      seciliIlAdi: 'İstanbul',
      seciliIlceAdi: 'Silivri',
      koordinatlar: { lat: 41.0082, lng: 28.9784 },
    };
    mockStore.set(KEY, JSON.stringify(eski));

    const y = await localKonumAyarlariniGetir();
    expect(y.veri?.koordinatlar.lng).toBeLessThan(28.5);
    expect(diskOku()?.koordinatlar).toEqual(y.veri?.koordinatlar);
    expect(diskOku()?.seciliIlceAdi).toBe('Silivri');
  });

  test('GÖÇ: otomatik modda koordinata dokunulmaz, diske yazılmaz', async () => {
    const oto: KonumAyarlari = {
      ...VARSAYILAN_KONUM_AYARLARI,
      konumModu: 'oto',
      seciliIlId: 34,
      seciliIlceId: 1622,
      seciliIlceAdi: 'Silivri',
      koordinatlar: { lat: 41.0082, lng: 28.9784 },
    };
    const ham = JSON.stringify(oto);
    mockStore.set(KEY, ham);

    const y = await localKonumAyarlariniGetir();
    expect(y.veri?.koordinatlar).toEqual({ lat: 41.0082, lng: 28.9784 });
    expect(mockStore.get(KEY)).toBe(ham);
  });

  test('GÖÇ: düzeltme yazılamasa da okuma başarılı ve doğru koordinatla döner', async () => {
    mockStore.set(
      KEY,
      JSON.stringify({
        ...VARSAYILAN_KONUM_AYARLARI,
        konumModu: 'manuel',
        seciliIlId: 34,
        seciliIlceId: 1622,
        seciliIlceAdi: 'Silivri',
        koordinatlar: { lat: 41.0082, lng: 28.9784 },
      }),
    );
    mockHata.setItem = true;

    const y = await localKonumAyarlariniGetir();
    expect(y.basarili).toBe(true);
    expect(y.veri?.koordinatlar.lng).toBeLessThan(28.5);
  });

  test('AsyncStorage okuması fırlatırsa hata mesajıyla başarısız döner', async () => {
    mockHata.getItem = true;
    const y = await localKonumAyarlariniGetir();
    expect(y.basarili).toBe(false);
    expect(y.hata).toBe('getItem patladi');
  });
});

describe('localKonumAyarlariniKaydet', () => {
  test('ayarları doğru anahtara JSON olarak yazar', async () => {
    const ayarlar: KonumAyarlari = {
      ...VARSAYILAN_KONUM_AYARLARI,
      seciliIlAdi: 'Izmir',
      seciliIlId: 35,
    };
    const y = await localKonumAyarlariniKaydet(ayarlar);

    expect(y.basarili).toBe(true);
    expect(diskOku()?.seciliIlAdi).toBe('Izmir');
    expect(diskOku()?.seciliIlId).toBe(35);
  });

  test('yazma fırlatırsa başarısız döner ve diske yazılmaz', async () => {
    mockHata.setItem = true;
    const y = await localKonumAyarlariniKaydet(VARSAYILAN_KONUM_AYARLARI);

    expect(y.basarili).toBe(false);
    expect(y.hata).toBe('setItem patladi');
    expect(mockStore.has(KEY)).toBe(false);
  });
});

describe('localKonumVerileriniTemizle', () => {
  test('kayıtlı veriyi siler ve başarılı döner', async () => {
    mockStore.set(KEY, JSON.stringify(VARSAYILAN_KONUM_AYARLARI));

    const y = await localKonumVerileriniTemizle();

    expect(y.basarili).toBe(true);
    expect(mockStore.has(KEY)).toBe(false);
  });

  test('silme fırlatırsa hata mesajıyla başarısız döner', async () => {
    mockStore.set(KEY, JSON.stringify(VARSAYILAN_KONUM_AYARLARI));
    mockHata.removeItem = true;

    const y = await localKonumVerileriniTemizle();

    expect(y.basarili).toBe(false);
    expect(y.hata).toBe('removeItem patladi');
    // veri silinmeden durur
    expect(mockStore.has(KEY)).toBe(true);
  });
});
