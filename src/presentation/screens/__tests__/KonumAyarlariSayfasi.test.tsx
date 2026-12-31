import React from 'react';
import { Switch, Linking, Platform } from 'react-native';
import { useRoute } from '@react-navigation/native';
import { act, render, fireEvent, waitFor } from '@testing-library/react-native';
import { useAppDispatch, useAppSelector } from '../../store/hooks';
import { useRenkler } from '../../../core/theme';
import { useFeedback } from '../../../core/feedback';
import { KonumTakipServisi } from '../../../domain/services/KonumTakipServisi';
import * as Location from 'expo-location';
import { konumAyarlariniGuncelle } from '../../store/konumSlice';
import { metin } from '../../../core/dil/aktifDil';
import { ingilizceyeGec, turkceKalanlar } from '../../../__tests__/yardimci/ingilizceDenetimi';
import { yerBilgisiniBul } from '../../../data/local/yerBilgisi';

jest.mock('../../../data/local/yerBilgisi', () => ({ yerBilgisiniBul: jest.fn(async () => ({ gpsAdres: null })) }));

const tr = metin();
const sozluk = tr.konum.ayarlar;

// Mocklar
// Navigasyon mock'u ZORUNLU: sayfa arama vurgusu için `useVurguKurulumu`
// (→ `useRoute`) ve `AyarCapasi` (→ `useFocusEffect`) kullanıyor. Mock'suz
// gercek `useRoute` "Couldn't find a route object" fırlatır.
jest.mock('@react-navigation/native', () => ({
  useNavigation: jest.fn(),
  useRoute: jest.fn(() => ({ params: undefined })),
  useFocusEffect: (cb: () => void | (() => void)) => {
    const ReactModulu = require('react');
    ReactModulu.useEffect(cb, [cb]);
  },
}));
jest.mock('../../store/hooks');
jest.mock('../../../core/theme', () => ({ useRenkler: jest.fn() }));
jest.mock('../../../core/feedback', () => ({ useFeedback: jest.fn() }));
jest.mock('../../store/konumSlice', () => ({
  konumAyarlariniGuncelle: jest.fn((arg) => ({ type: 'konum/guncelle', payload: arg })),
  konumAyarlariniYukle: jest.fn(() => ({ type: 'konum/yukle' })),
}));
jest.mock('../../store/konumYayma', () => ({ konumuYay: () => ({ type: 'test/yay' }) }));
jest.mock('expo-location', () => ({
  getForegroundPermissionsAsync: jest.fn(async () => ({ status: 'granted' })),
  requestForegroundPermissionsAsync: jest.fn(async () => ({ status: 'granted' })),
  getCurrentPositionAsync: jest.fn(),
  Accuracy: { Balanced: 3 },
}));
jest.mock('../../../domain/services/KonumTakipServisi', () => ({
  KonumTakipServisi: { getInstance: jest.fn() },
}));
const mockGuncelleKonumManuel = jest.fn();
jest.mock('../../../domain/services/NamazVaktiHesaplayiciServisi', () => ({
  NamazVaktiHesaplayiciServisi: { getInstance: jest.fn(() => ({ guncelleKonumManuel: mockGuncelleKonumManuel })) },
}));
jest.mock('../../../domain/services/TurkiyeKonumServisi', () => ({}));
jest.mock('../../hooks/useKonumMetni', () => ({ useKonumMetni: () => 'İstanbul' }));
// Seçicinin `onKonumSec` geri çağrısı yakalanır (ilçe seçimi yolunu sürmek için).
const mockSecici: { onKonumSec?: (il: unknown, ilce?: unknown) => Promise<void> } = {};
jest.mock('../../components/IlIlceSecici', () => ({
  IlIlceSecici: (p: { onKonumSec: (il: unknown, ilce?: unknown) => Promise<void> }) => {
    mockSecici.onKonumSec = p.onKonumSec;
    return null;
  },
}));
jest.mock('../../components/KonumIzniDisclosureModali', () => ({
  KonumIzniDisclosureModali: () => null,
}));
jest.mock('@expo/vector-icons/FontAwesome5', () => {
  const { Text } = require('react-native');
  return (props: any) => <Text>{props.name}</Text>;
});
jest.mock('@expo/vector-icons', () => {
  const { Text } = require('react-native');
  return { FontAwesome5: (props: any) => <Text>{props.name}</Text> };
});
jest.mock('../../hooks/useDonanimGeriTusu', () => ({
  useDonanimGeriTusu: jest.fn(),
}));

// react-native Linking.openSettings'i gözlemle
jest.spyOn(Linking, 'openSettings').mockImplementation(() => Promise.resolve());

const mockRenkler = {
  arkaplan: '#ffffff',
  kartArkaplan: '#f0f0f0',
  birincil: '#4CAF50',
  metin: '#333333',
  metinIkincil: '#666666',
  sinir: '#cccccc',
  hata: '#F44336',
  bilgi: '#2196F3',
  basarili: '#10b981',
  durum: {
    basarili: '#4CAF50',
    bilgi: '#2196F3',
    uyari: '#FFC107',
    hata: '#F44336',
  },
};

const konumState = {
  konumModu: 'oto',
  akilliTakipAktif: false,
  takipHassasiyeti: 'dengeli',
  koordinatlar: { lat: 41.0, lng: 29.0 },
  sonGpsGuncellemesi: null,
  seciliIlId: null,
  seciliIlceId: null,
  seciliIlAdi: '',
  seciliIlceAdi: '',
};

describe('KonumAyarlariSayfasi — izin/hata bildirim modalı', () => {
  const dispatchMock = jest.fn();
  const servisMock = {
    aktifMi: jest.fn().mockResolvedValue(false),
    arkaPlanIzniVarMi: jest.fn().mockResolvedValue(true),
    baslat: jest.fn(),
    durdur: jest.fn().mockResolvedValue(undefined),
  };

  beforeEach(() => {
    jest.clearAllMocks();
    (useRenkler as jest.Mock).mockReturnValue(mockRenkler);
    (useFeedback as jest.Mock).mockReturnValue({
      butonTiklandiFeedback: jest.fn().mockResolvedValue(undefined),
    });
    (useAppDispatch as unknown as jest.Mock).mockReturnValue(dispatchMock);
    (useAppSelector as unknown as jest.Mock).mockImplementation((selector: any) =>
      selector({ konum: konumState })
    );
    (KonumTakipServisi.getInstance as jest.Mock).mockReturnValue(servisMock);
    servisMock.aktifMi.mockResolvedValue(false);
    servisMock.arkaPlanIzniVarMi.mockResolvedValue(true);
  });

  const SayfaYukle = () => {
    const { KonumAyarlariSayfasi } = require('../KonumAyarlariSayfasi');
    return render(<KonumAyarlariSayfasi />);
  };

  it('hatasız render olur', async () => {
    const { getByTestId } = SayfaYukle();
    await waitFor(() => expect(getByTestId('konum-durum-karti')).toBeTruthy());
  });

  it('sade tasarım: koordinatlar "Gelişmiş" katında, varsayılan kapalı', async () => {
    const { getByTestId, queryByText, getByLabelText, findByText } = SayfaYukle();
    await waitFor(() => expect(getByTestId('konum-durum-karti')).toBeTruthy());
    expect(queryByText('Enlem')).toBeNull();
    fireEvent.press(getByLabelText('Gelişmiş'));
    expect(await findByText('Enlem')).toBeTruthy();
  });

  it('elle konumda "Başka bir ülke" dünya şehri seçicisini açar; kayıtlı dünya şehri seçili gelir', async () => {
    (useAppSelector as unknown as jest.Mock).mockImplementation((selector: any) =>
      selector({
        konum: {
          ...konumState,
          konumModu: 'manuel',
          seciliIlAdi: 'Kuala Lumpur',
          dunyaSehri: { ad: 'Kuala Lumpur', ulke: 'MY', bolge: 'Kuala Lumpur', saatDilimi: 'Asia/Kuala_Lumpur' },
        },
      })
    );
    const { getByTestId, getByLabelText } = SayfaYukle();
    await waitFor(() => expect(getByTestId('konum-durum-karti')).toBeTruthy());
    expect(getByTestId('manuel-bolge-dunya').props.accessibilityState).toMatchObject({ selected: true });
    expect(getByLabelText('Şehir: Kuala Lumpur, Malezya. Değiştirmek için dokunun')).toBeTruthy();
    fireEvent.press(getByTestId('manuel-bolge-turkiye'));
    await waitFor(() => expect(getByTestId('manuel-bolge-turkiye').props.accessibilityState).toMatchObject({ selected: true }));
  });

  it('iPhone: izin verilmezse hata değil, açılışta yenileme yedeği anlatılır (#249)', async () => {
    servisMock.baslat.mockResolvedValue(false);
    const { getByText, getByTestId, UNSAFE_getByType } = SayfaYukle();
    await waitFor(() => expect(getByTestId('konum-durum-karti')).toBeTruthy());

    fireEvent(UNSAFE_getByType(Switch), 'valueChange', true);

    await waitFor(() => expect(getByText(/uygulamayı her açtığınızda konumunuz yenilenir/)).toBeTruthy());
  });

  it('takip başlatılamazsa "İzin Gerekli" onay modalı (Alert DEĞİL) gösterilir', async () => {
    jest.replaceProperty(Platform, 'OS', 'android');
    servisMock.baslat.mockResolvedValue(false);
    const { getByText, getByTestId, UNSAFE_getByType } = SayfaYukle();
    await waitFor(() => expect(getByTestId('konum-durum-karti')).toBeTruthy());

    // Seyahatte otomatik güncelleme switch'ini AÇ
    fireEvent(UNSAFE_getByType(Switch), 'valueChange', true);

    await waitFor(() => {
      expect(getByText('İzin Gerekli')).toBeTruthy();
      expect(getByText('Ayarlara Git')).toBeTruthy();
    });
  });

  it('"Ayarlara Git"e basınca Linking.openSettings çağrılır', async () => {
    servisMock.baslat.mockResolvedValue(false);
    const { getByText, getByTestId, getByLabelText, UNSAFE_getByType } = SayfaYukle();
    await waitFor(() => expect(getByTestId('konum-durum-karti')).toBeTruthy());

    fireEvent(UNSAFE_getByType(Switch), 'valueChange', true);
    await waitFor(() => expect(getByText('Ayarlara Git')).toBeTruthy());

    fireEvent.press(getByLabelText('Ayarlara Git'));
    expect(Linking.openSettings).toHaveBeenCalledTimes(1);
  });

  it('takip başlatma hata fırlatırsa tema-uyumlu hata modalı gösterilir', async () => {
    servisMock.baslat.mockRejectedValue(new Error('boom'));
    const errSpy = jest.spyOn(console, 'error').mockImplementation(() => {});
    const { getByText, getByTestId, UNSAFE_getByType } = SayfaYukle();
    await waitFor(() => expect(getByTestId('konum-durum-karti')).toBeTruthy());

    fireEvent(UNSAFE_getByType(Switch), 'valueChange', true);

    await waitFor(() => {
      expect(getByText('Bir hata oluştu')).toBeTruthy();
    });
    errSpy.mockRestore();
  });

  /**
   * Arama vurgusu — Task 6a temsilci testi.
   *
   * Ayarlar aramasından bir sonuca dokunulduğunda hedef sayfa
   * `{ vurgula: '<çapa>' }` parametresiyle açılır ve `AyarCapasi` o kontrolü
   * görünüre kaydırır. Burada ölçülen şey kaydırmanın TETİKLENİP
   * tetiklenmediğidir; ölçüm/animasyon ayrıntıları `AyarCapasi` testlerinde.
   */
  describe('arama vurgusu', () => {
    it('vurgula parametresiyle açılınca sayfa çökmeden render olur', async () => {
      (useRoute as jest.Mock).mockReturnValue({ params: { vurgula: 'konumModu' } });

      const { getByTestId } = SayfaYukle();

      await waitFor(() => expect(getByTestId('konum-durum-karti')).toBeTruthy());
    });

    it('çapalanan kontrol vurgu parametresiyle de görünür kalır', async () => {
      // Nöbetçi: `AyarCapasi`'nin tint overlay'i bir kez çocukları SARIYORDU ve
      // sarılan her kontrolü görünmez yapıyordu. Sayfa düzeyinde de koru.
      (useRoute as jest.Mock).mockReturnValue({ params: { vurgula: 'konumModu' } });

      const { getByText } = SayfaYukle();

      await waitFor(() => expect(getByText('KONUM BELİRLEME YÖNTEMİ')).toBeTruthy());
    });
  });
});

describe('KonumAyarlariSayfasi — konum değişince bildir anahtarı', () => {
  const dispatchMock = jest.fn();
  const servisMock = {
    aktifMi: jest.fn().mockResolvedValue(true),
    arkaPlanIzniVarMi: jest.fn().mockResolvedValue(true),
    baslat: jest.fn(),
    durdur: jest.fn().mockResolvedValue(undefined),
  };

  // getByLabelText Switch'in iç host öğesini döndürür (`value` orada yok); bileşeni tipiyle bul.
  const anahtariBul = (ekran: ReturnType<typeof render>) =>
    ekran.UNSAFE_getAllByType(Switch).find((sw) => sw.props.accessibilityLabel === 'Konum değişince bildir');

  const kur = (ek: Record<string, unknown> = {}) => {
    (useAppSelector as unknown as jest.Mock).mockImplementation((selector: (durum: { konum: unknown }) => unknown) =>
      selector({ konum: { ...konumState, akilliTakipAktif: true, ...ek } })
    );
    const { KonumAyarlariSayfasi } = require('../KonumAyarlariSayfasi');
    return render(<KonumAyarlariSayfasi />);
  };

  beforeEach(() => {
    jest.clearAllMocks();
    (useRenkler as jest.Mock).mockReturnValue(mockRenkler);
    (useFeedback as jest.Mock).mockReturnValue({
      butonTiklandiFeedback: jest.fn().mockResolvedValue(undefined),
    });
    (useAppDispatch as unknown as jest.Mock).mockReturnValue(dispatchMock);
    (KonumTakipServisi.getInstance as jest.Mock).mockReturnValue(servisMock);
    servisMock.aktifMi.mockResolvedValue(true);
  });

  it('Android: takip açıkken görünür, varsayılan AÇIK (alan yoksa) ve kapatma ayarı kaydeder', async () => {
    jest.replaceProperty(Platform, 'OS', 'android');
    const ekran = kur();

    const anahtar = await waitFor(() => { const a = anahtariBul(ekran); expect(a).toBeTruthy(); return a!; });
    expect(anahtar.props.value).toBe(true);

    fireEvent(anahtar, 'valueChange', false);
    expect(konumAyarlariniGuncelle).toHaveBeenCalledWith({ konumDegisimBildirimi: false });
  });

  it('Android: kullanıcı kapattıysa anahtar kapalı görünür', async () => {
    jest.replaceProperty(Platform, 'OS', 'android');
    const ekran = kur({ konumDegisimBildirimi: false });

    const anahtar = await waitFor(() => { const a = anahtariBul(ekran); expect(a).toBeTruthy(); return a!; });
    expect(anahtar.props.value).toBe(false);
  });

  it('iOS: anahtar da çizilir (bölge takibi iPhone\'da da arka planda çalışır)', async () => {
    jest.replaceProperty(Platform, 'OS', 'ios');
    const { getByLabelText } = kur();

    await waitFor(() => expect(getByLabelText('Konum değişince bildir')).toBeTruthy());
  });
});

describe('KonumAyarlariSayfasi — manuel ilçe seçimi', () => {
  const dispatchMock = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();
    (useRenkler as jest.Mock).mockReturnValue(mockRenkler);
    (useFeedback as jest.Mock).mockReturnValue({
      butonTiklandiFeedback: jest.fn().mockResolvedValue(undefined),
    });
    (useAppDispatch as unknown as jest.Mock).mockReturnValue(dispatchMock);
    (KonumTakipServisi.getInstance as jest.Mock).mockReturnValue({
      aktifMi: jest.fn().mockResolvedValue(false),
      arkaPlanIzniVarMi: jest.fn().mockResolvedValue(false),
      baslat: jest.fn(),
      durdur: jest.fn().mockResolvedValue(undefined),
    });
    (useAppSelector as unknown as jest.Mock).mockImplementation((selector: (durum: { konum: unknown }) => unknown) =>
      selector({ konum: { ...konumState, konumModu: 'manuel' } })
    );
  });

  it('NÖBETÇİ: ilçe seçilince İLÇE MERKEZİ yazılır ve vakit hesabı oraya kurulur (il merkezi değil)', async () => {
    const { KonumAyarlariSayfasi } = require('../KonumAyarlariSayfasi');
    render(<KonumAyarlariSayfasi />);
    await waitFor(() => expect(mockSecici.onKonumSec).toBeDefined());

    // API ilçe koordinatı vermediği için ilçe nesnesi eskiden il merkeziyle gelirdi.
    const il = { id: 34, ad: 'İstanbul', plakaKodu: '34', lat: 41.0082, lng: 28.9784 };
    const ilce = { id: 1622, ilId: 34, ad: 'Silivri', lat: 41.0082, lng: 28.9784 };
    await mockSecici.onKonumSec!(il, ilce);

    const yuk = (konumAyarlariniGuncelle as unknown as jest.Mock).mock.calls[0][0];
    expect(yuk.seciliIlceAdi).toBe('Silivri');
    expect(yuk.koordinatlar.lng).toBeLessThan(28.5);
    expect(mockGuncelleKonumManuel).toHaveBeenCalledWith(yuk.koordinatlar);
  });

  it('yalnız il seçilince il merkezi kalır', async () => {
    const { KonumAyarlariSayfasi } = require('../KonumAyarlariSayfasi');
    render(<KonumAyarlariSayfasi />);
    await waitFor(() => expect(mockSecici.onKonumSec).toBeDefined());

    const il = { id: 6, ad: 'Ankara', plakaKodu: '06', lat: 39.9334, lng: 32.8597 };
    await mockSecici.onKonumSec!(il);

    const yuk = (konumAyarlariniGuncelle as unknown as jest.Mock).mock.calls[0][0];
    expect(yuk.koordinatlar).toEqual({ lat: 39.9334, lng: 32.8597 });
  });
});

describe('KonumAyarlariSayfasi — GPS turu ve yayma', () => {
  const dispatchMock = jest.fn();
  const tipler = () => dispatchMock.mock.calls.map(([a]) => a.type);
  const ANKARA = { id: 6, ad: 'Ankara', plakaKodu: '06', lat: 39.9334, lng: 32.8597 };
  const ac = async () => {
    const { KonumAyarlariSayfasi } = require('../KonumAyarlariSayfasi');
    const e = render(<KonumAyarlariSayfasi />);
    await waitFor(() => expect(mockSecici.onKonumSec).toBeDefined());
    return e;
  };

  beforeEach(() => {
    jest.clearAllMocks();
    jest.mocked(useRenkler).mockReturnValue(mockRenkler as never);
    jest.mocked(useFeedback).mockReturnValue({ butonTiklandiFeedback: jest.fn().mockResolvedValue(undefined) } as never);
    (useAppDispatch as unknown as jest.Mock).mockReturnValue(dispatchMock);
    (KonumTakipServisi.getInstance as jest.Mock).mockReturnValue({ aktifMi: jest.fn().mockResolvedValue(false), durdur: jest.fn() });
    (useAppSelector as unknown as jest.Mock).mockImplementation((sec: (d: { konum: unknown }) => unknown) =>
      sec({ konum: { ...konumState, konumModu: 'manuel' } })
    );
    (Location.requestForegroundPermissionsAsync as jest.Mock).mockResolvedValue({ status: 'granted' });
  });

  it('seçilen şehir kaydın ardından bütün tüketicilere yayılır', async () => {
    await ac();
    await act(async () => mockSecici.onKonumSec!(ANKARA));
    expect(tipler()).toEqual(['konum/guncelle', 'test/yay']);
  });

  it('GPS beklerken elle seçilen şehri geç gelen GPS sonucu ezmez', async () => {
    let coz: (v: unknown) => void = () => undefined;
    (Location.getCurrentPositionAsync as jest.Mock).mockReturnValue(new Promise((r) => (coz = r)));
    const e = await ac();
    fireEvent.press(e.getByLabelText(sozluk.otoSec));
    await waitFor(() => expect(Location.getCurrentPositionAsync).toHaveBeenCalled());
    await act(async () => mockSecici.onKonumSec!(ANKARA));
    await act(async () => coz({ coords: { latitude: 52.5, longitude: 13.4 } }));
    const modlar = jest.mocked(konumAyarlariniGuncelle).mock.calls.map(([a]) => a.konumModu);
    expect(modlar).toEqual(['manuel']);
    expect(mockGuncelleKonumManuel).toHaveBeenCalledTimes(1);
  });

  it('bulunan yerin adı ve tam koordinatı kaydedilir', async () => {
    (Location.getCurrentPositionAsync as jest.Mock).mockResolvedValue({ coords: { latitude: 52.51987, longitude: 13.40453 } });
    jest.mocked(yerBilgisiniBul).mockResolvedValueOnce({ gpsAdres: { semt: '', ilce: '', il: 'Berlin' }, ulkeKodu: 'DE' });
    const e = await ac();
    fireEvent.press(e.getByLabelText(sozluk.otoSec));
    await waitFor(() => expect(konumAyarlariniGuncelle).toHaveBeenCalled());
    expect(jest.mocked(konumAyarlariniGuncelle).mock.calls[0][0]).toMatchObject({
      koordinatlar: { lat: 52.51987, lng: 13.40453 },
      gpsAdres: { ilce: '', il: 'Berlin' },
      ulkeKodu: 'DE',
    });
  });

  it.each([
    ['izin yok', () => (Location.requestForegroundPermissionsAsync as jest.Mock).mockResolvedValue({ status: 'denied' }), tr.konum.yenile.izinYok],
    ['ölçüm yok', () => (Location.getCurrentPositionAsync as jest.Mock).mockRejectedValue(new Error('kapalı')), tr.kurulum.konum.bulunamadi],
  ])('konum alınamazsa nedeni söylenir (%s)', async (_ad, hazirla, mesaj) => {
    hazirla();
    const e = await ac();
    fireEvent.press(e.getByLabelText(sozluk.otoSec));
    expect(await e.findByText(mesaj)).toBeTruthy();
    expect(konumAyarlariniGuncelle).not.toHaveBeenCalled();
  });
});

describe('KonumAyarlariSayfasi — İngilizce', () => {
  let geriAl: () => void;
  const servisMock = {
    aktifMi: jest.fn().mockResolvedValue(true),
    arkaPlanIzniVarMi: jest.fn().mockResolvedValue(true),
    baslat: jest.fn(),
    durdur: jest.fn().mockResolvedValue(undefined),
  };
  const YASAKLI = ['Konum', 'Otomatik', 'Elle', 'Yenile', 'Dengeli', 'Hassas', 'Enlem', 'Boylam', 'Manuel', 'Kapat'];
  const yerAdi = (m: string) => m === 'İstanbul';

  beforeEach(() => {
    jest.clearAllMocks();
    geriAl = ingilizceyeGec();
    jest.replaceProperty(Platform, 'OS', 'android');
    (useRenkler as jest.Mock).mockReturnValue(mockRenkler);
    (useFeedback as jest.Mock).mockReturnValue({ butonTiklandiFeedback: jest.fn().mockResolvedValue(undefined) });
    (useAppDispatch as unknown as jest.Mock).mockReturnValue(jest.fn());
    (KonumTakipServisi.getInstance as jest.Mock).mockReturnValue(servisMock);
  });
  afterEach(() => {
    geriAl();
    jest.restoreAllMocks();
  });

  const SayfaYukle = (konum: Record<string, unknown>) => {
    (useAppSelector as unknown as jest.Mock).mockImplementation(
      (selector: (s: { konum: Record<string, unknown> }) => unknown) => selector({ konum }),
    );
    const { KonumAyarlariSayfasi } = require('../KonumAyarlariSayfasi');
    return render(<KonumAyarlariSayfasi />);
  };

  it('otomatik mod: durum kartı, yolculuk takibi, gelişmiş katı İngilizce', async () => {
    const e = SayfaYukle({
      ...konumState,
      akilliTakipAktif: true,
      sonGpsGuncellemesi: new Date(Date.now() - 5 * 60 * 1000).toISOString(),
    });
    await waitFor(() => expect(e.getByText('Update prayer times when traveling')).toBeTruthy());
    expect(e.getByText('Updated 5 minutes ago')).toBeTruthy();
    fireEvent.press(e.getByLabelText('Advanced'));
    expect(await e.findByText('Latitude')).toBeTruthy();
    expect(e.getByText('41.0000°N')).toBeTruthy();
    expect(turkceKalanlar(e.toJSON() as never, YASAKLI).filter((m) => !yerAdi(m))).toEqual([]);
  });

  it('elle mod: Türkiye / başka ülke sekmeleri İngilizce', async () => {
    const e = SayfaYukle({ ...konumState, konumModu: 'manuel' });
    await waitFor(() => expect(e.getByText('Another country')).toBeTruthy());
    expect(turkceKalanlar(e.toJSON() as never, YASAKLI).filter((m) => !yerAdi(m))).toEqual([]);
  });
});
