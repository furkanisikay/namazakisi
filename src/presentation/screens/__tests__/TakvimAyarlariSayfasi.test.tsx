/**
 * Takvim entegrasyonu (sade tasarım Dalga 4):
 *  - ana anahtar açılırken izin yoksa ÖNCE açıklama (rıza) modalı; sistem diyaloğu
 *    yalnız kabulden sonra (modal kapanınca) — doğrudan istenmez,
 *  - izin yokken "takvim bulunamadı" denmez; sebep + tek düğme,
 *  - son aktarımdan beri ayar değiştiyse kalıcı "bekleyen değişiklik" bandı.
 */
import React from 'react';
import { act, fireEvent, render, waitFor } from '@testing-library/react-native';
import { Linking } from 'react-native';
import { aktarimOzeti } from '../../../core/takvim/aktarimOzeti';
import { VARSAYILAN_TAKVIM_AYARLARI } from '../../store/takvimSlice';
import { ingilizceyeGec, turkceKalanlar } from '../../../__tests__/yardimci/ingilizceDenetimi';

const mockDepo = new Map<string, string>();
jest.mock('@react-native-async-storage/async-storage', () => ({
  __esModule: true,
  default: {
    getItem: jest.fn(async (k: string) => mockDepo.get(k) ?? null),
    removeItem: jest.fn(async (k: string) => {
      mockDepo.delete(k);
    }),
    setItem: jest.fn(async (k: string, v: string) => {
      mockDepo.set(k, v);
    }),
  },
}));

const mockIzin = { durum: 'verildi' as 'verildi' | 'sorulabilir' | 'reddedildi' | null };
const mockIste = jest.fn(async () => ({ status: 'granted' }));
jest.mock('../../../domain/services/CihazDurumOkuyucu', () => ({
  alaniOku: jest.fn(async () => mockIzin.durum),
}));
jest.mock('expo-calendar/legacy', () => ({ requestCalendarPermissionsAsync: () => mockIste() }));

const mockTakvimler = jest.fn(async () => [{ id: 'k1', title: 'Kişisel', color: '#00f' }]);
const mockOlustur = jest.fn();
const mockSil = jest.fn();
const mockGetir = jest.fn();
jest.mock('../../../domain/services/TakvimServisi', () => ({
  TakvimServisi: {
    getInstance: () => ({
      cihazTakvimleriniGetir: () => mockTakvimler(),
      etkinlikleriGetir: () => mockGetir(),
      etkinlikleriSil: (ids: string[]) => mockSil(ids),
    }),
  },
}));
jest.mock('../../../domain/services/NamazVaktiHesaplayiciServisi', () => ({
  NamazVaktiHesaplayiciServisi: { getInstance: () => ({ getGunlukVakitler: () => null }) },
}));
jest.mock('../../../core/feedback', () => ({ useFeedback: () => ({ butonTiklandiFeedback: jest.fn(async () => undefined) }) }));
jest.mock('@react-navigation/native', () => ({
  useRoute: () => ({ params: undefined }),
  useFocusEffect: (cb: () => void) => {
    const React = require('react');
    React.useEffect(cb, [cb]);
  },
}));
jest.mock('react-native-safe-area-context', () => ({
  SafeAreaView: ({ children }: { children: React.ReactNode }) => {
    const { View } = require('react-native');
    return <View>{children}</View>;
  },
}));
jest.mock('@expo/vector-icons/FontAwesome5', () => {
  const { Text } = require('react-native');
  return (props: { name: string }) => <Text>{props.name}</Text>;
});
jest.mock('../../hooks/useDonanimGeriTusu', () => ({ useDonanimGeriTusu: jest.fn() }));
jest.mock('../../components/common/KisaBildirim', () => ({ kisaBildirimGoster: jest.fn() }));
jest.mock('../../../core/theme', () => ({
  useRenkler: () => ({
    arkaplan: '#fff', kartArkaplan: '#f0f0f0', birincil: '#4CAF50', birincilMetin: '#FFFFFF', metin: '#333',
    metinIkincil: '#666', sinir: '#ccc', hata: '#F44336', bilgi: '#2196F3', basarili: '#4CAF50', dikkat: '#E65100',
    uyari: '#FFC107', durum: { hata: '#F44336', bilgi: '#2196F3', basarili: '#4CAF50', uyari: '#FFC107', dikkat: '#E65100' },
  }),
}));

const mockDispatch = jest.fn((x: unknown) => x);
const mockState = { takvim: { ayarlar: { ...VARSAYILAN_TAKVIM_AYARLARI }, olayOlusturuluyor: false }, konum: { koordinatlar: { lat: 41, lng: 29 } } };
jest.mock('../../store/hooks', () => ({
  useAppDispatch: () => mockDispatch,
  useAppSelector: (sec: (s: typeof mockState) => unknown) => sec(mockState),
}));
jest.mock('../../store/takvimSlice', () => {
  const gercek = jest.requireActual('../../store/takvimSlice');
  const olustur = Object.assign((a: unknown) => mockOlustur(a), {
    fulfilled: { match: (s: { tamam?: boolean } | undefined) => s?.tamam === true },
  });
  return {
    ...gercek,
    takvimOlaylariniOlustur: olustur,
    takvimAyarlariniYukle: () => ({ type: 'takvim/yukle' }),
    takvimAyarlariniGuncelle: (d: unknown) => ({ type: 'takvim/guncelle', payload: d }),
  };
});

const sayfa = () => require('../TakvimAyarlariSayfasi').TakvimAyarlariSayfasi as React.ComponentType;

beforeEach(() => {
  jest.clearAllMocks();
  mockDepo.clear();
  mockIzin.durum = 'verildi';
  mockState.takvim.ayarlar = { ...VARSAYILAN_TAKVIM_AYARLARI };
});

describe('TakvimAyarlariSayfasi — izin akışı', () => {
  it('izin yokken anahtarı açmak önce açıklama modalını açar, sistem diyaloğunu DOĞRUDAN istemez', async () => {
    mockIzin.durum = 'sorulabilir';
    const Sayfa = sayfa();
    const { getAllByLabelText, getByTestId } = render(<Sayfa />);
    await act(async () => {
      await Promise.resolve();
    });
    fireEvent.press(getAllByLabelText('Takvime ekleme')[0]);
    expect(getByTestId('takvim-riza-modali')).toBeTruthy();
    expect(mockIste).not.toHaveBeenCalled();
    expect(mockDispatch).not.toHaveBeenCalledWith({ type: 'takvim/guncelle', payload: { aktif: true } });
  });

  it('açıkken izin yoksa "takvim bulunamadı" denmez; izin satırı çıkar ve takvim listesi OKUNMAZ', async () => {
    mockIzin.durum = 'reddedildi';
    mockState.takvim.ayarlar = { ...VARSAYILAN_TAKVIM_AYARLARI, aktif: true };
    const Sayfa = sayfa();
    const { findByTestId, queryByText } = render(<Sayfa />);
    expect(await findByTestId('takvim-izin-satiri')).toBeTruthy();
    expect(queryByText(/düzenlenebilir takvim bulunamadı/)).toBeNull();
    expect(mockTakvimler).not.toHaveBeenCalled();
  });
});

describe('TakvimAyarlariSayfasi — izin akışı (inceleme düzeltmeleri)', () => {
  const ac = async (r: ReturnType<typeof render>) => {
    await waitFor(() => expect(r.getAllByLabelText('Takvime ekleme').length).toBeGreaterThan(0));
    await act(async () => {
      fireEvent.press(r.getAllByLabelText('Takvime ekleme')[0]);
      await Promise.resolve();
    });
  };

  it('izin VERİLMİŞSE anahtar modal açmadan doğrudan açılır', async () => {
    mockIzin.durum = 'verildi';
    const Sayfa = sayfa();
    const r = render(<Sayfa />);
    await ac(r);
    await waitFor(() => expect(mockDispatch).toHaveBeenCalledWith({ type: 'takvim/guncelle', payload: { aktif: true } }));
    expect(r.queryByTestId('takvim-riza-modali')).toBeNull();
  });

  it('kalıcı redde anahtar Ayarları açar, anahtar KAPALI kalır (aktif yazılmaz)', async () => {
    mockIzin.durum = 'reddedildi';
    const ayarlar = jest.spyOn(Linking, 'openSettings').mockResolvedValue(undefined);
    const Sayfa = sayfa();
    const r = render(<Sayfa />);
    await ac(r);
    await waitFor(() => expect(ayarlar).toHaveBeenCalled());
    expect(mockDispatch).not.toHaveBeenCalledWith({ type: 'takvim/guncelle', payload: { aktif: true } });
    ayarlar.mockRestore();
  });

  it('rıza sonrası izin VERİLMEZSE aktif yazılmaz, izin satırı görünür', async () => {
    mockIzin.durum = 'sorulabilir';
    const Sayfa = sayfa();
    const r = render(<Sayfa />);
    await ac(r);
    await act(async () => {
      fireEvent.press(r.getByLabelText('Devam edin'));
    });
    await waitFor(() => expect(mockIste).toHaveBeenCalled());
    expect(await r.findByTestId('takvim-izin-satiri')).toBeTruthy();
    expect(mockDispatch).not.toHaveBeenCalledWith({ type: 'takvim/guncelle', payload: { aktif: true } });
  });

  it('izin okunamazsa kart boş kalmaz: sebep + "Tekrar deneyin"', async () => {
    mockIzin.durum = null;
    mockState.takvim.ayarlar = { ...VARSAYILAN_TAKVIM_AYARLARI, aktif: true };
    const Sayfa = sayfa();
    const r = render(<Sayfa />);
    expect(await r.findByTestId('takvim-izin-okunamadi')).toBeTruthy();
    expect(r.getByLabelText('Tekrar deneyin')).toBeTruthy();
  });
});

describe('TakvimAyarlariSayfasi — bekleyen değişiklik', () => {
  it('hiç aktarılmadıysa bant yok', async () => {
    mockState.takvim.ayarlar = { ...VARSAYILAN_TAKVIM_AYARLARI, aktif: true, takvimId: 'k1' };
    const Sayfa = sayfa();
    const { queryByTestId, findByText } = render(<Sayfa />);
    expect(await findByText('Kişisel')).toBeTruthy();
    expect(queryByTestId('takvim-bekleyen-degisiklik')).toBeNull();
  });

  it('son aktarımdan beri ayar değiştiyse kalıcı bant + "Şimdi aktarın"', async () => {
    const eski = { ...VARSAYILAN_TAKVIM_AYARLARI, aktif: true, takvimId: 'k1' };
    mockDepo.set('@namaz_akisi/takvim_son_aktarim', aktarimOzeti(eski, mockState.konum.koordinatlar));
    mockState.takvim.ayarlar = { ...eski, kaciGunIlerisi: 14 };
    const Sayfa = sayfa();
    const { findByTestId, getByLabelText } = render(<Sayfa />);
    expect(await findByTestId('takvim-bekleyen-degisiklik')).toBeTruthy();
    expect(getByLabelText('Şimdi aktarın')).toBeTruthy();
  });

  it('konum değişince (etkinlik saatleri değişir) bant çıkar', async () => {
    const ayar = { ...VARSAYILAN_TAKVIM_AYARLARI, aktif: true, takvimId: 'k1' };
    mockDepo.set('@namaz_akisi/takvim_son_aktarim', aktarimOzeti(ayar, { lat: 39.93, lng: 32.86 }));
    mockState.takvim.ayarlar = ayar;
    const Sayfa = sayfa();
    const { findByTestId } = render(<Sayfa />);
    expect(await findByTestId('takvim-bekleyen-degisiklik')).toBeTruthy();
  });

  it('etkinlikler silinince son aktarım temizlenir, bant kalkar', async () => {
    const eski = { ...VARSAYILAN_TAKVIM_AYARLARI, aktif: true, takvimId: 'k1' };
    mockDepo.set('@namaz_akisi/takvim_son_aktarim', aktarimOzeti(eski, mockState.konum.koordinatlar));
    mockState.takvim.ayarlar = { ...eski, kaciGunIlerisi: 14 };
    const Sayfa = sayfa();
    const r = render(<Sayfa />);
    expect(await r.findByTestId('takvim-bekleyen-degisiklik')).toBeTruthy();
    const { TemizleModali } = require('../TakvimAyarlari/TemizleModali');
    await act(async () => {
      r.UNSAFE_getByType(TemizleModali).props.onSilindi();
    });
    await waitFor(() => expect(r.queryByTestId('takvim-bekleyen-degisiklik')).toBeNull());
    await waitFor(() => expect(mockDepo.has('@namaz_akisi/takvim_son_aktarim')).toBe(false));
  });

  it('ayar son aktarımla aynıysa bant yok', async () => {
    const ayar = { ...VARSAYILAN_TAKVIM_AYARLARI, aktif: true, takvimId: 'k1' };
    mockDepo.set('@namaz_akisi/takvim_son_aktarim', aktarimOzeti(ayar, mockState.konum.koordinatlar));
    mockState.takvim.ayarlar = ayar;
    const Sayfa = sayfa();
    const { queryByTestId, findByText } = render(<Sayfa />);
    expect(await findByText('Kişisel')).toBeTruthy();
    await waitFor(() => expect(queryByTestId('takvim-bekleyen-degisiklik')).toBeNull());
  });
});

describe('TakvimAyarlariSayfasi — aktarım sonucu', () => {
  const vakitli = {
    ...VARSAYILAN_TAKVIM_AYARLARI,
    aktif: true,
    takvimId: 'k1',
    vakitAyarlari: { ...VARSAYILAN_TAKVIM_AYARLARI.vakitAyarlari, ogle: { ...VARSAYILAN_TAKVIM_AYARLARI.vakitAyarlari.ogle, aktif: true } },
  };
  const ekle = async (r: ReturnType<typeof render>) => {
    const dugme = await r.findByTestId('takvime-ekle-dugmesi');
    await act(async () => {
      fireEvent.press(dugme);
    });
  };

  it('son aktarımın takvimi servise gider; hepsi yazılınca başarı penceresi açılır', async () => {
    mockDepo.set('@namaz_akisi/takvim_son_aktarim', aktarimOzeti({ ...vakitli, takvimId: 'eski' }, mockState.konum.koordinatlar));
    mockState.takvim.ayarlar = vakitli;
    mockOlustur.mockReturnValue({ tamam: true, payload: { olusturulanSayi: 7 } });
    const Sayfa = sayfa();
    const r = render(<Sayfa />);
    await r.findByTestId('takvim-secili-satir');
    await ekle(r);
    expect(mockOlustur).toHaveBeenCalledWith(expect.objectContaining({ oncekiTakvimId: 'eski' }));
    expect(r.queryByText('Takviminize eklendi')).toBeTruthy();
  });

  it('bir kısmı yazılamadıysa başarı penceresi açılmaz, hata söylenir', async () => {
    mockState.takvim.ayarlar = vakitli;
    mockOlustur.mockReturnValue({ tamam: true, payload: { olusturulanSayi: 3 } });
    const Sayfa = sayfa();
    const r = render(<Sayfa />);
    await r.findByTestId('takvim-secili-satir');
    await ekle(r);
    expect(r.queryByText('Takviminize eklendi')).toBeNull();
    expect(r.getByText('Etkinlikler oluşturulurken hata oluştu.')).toBeTruthy();
    r.unmount();
  });

  it('aktarım hatasında ham mesaj değil sözlük metni gösterilir', async () => {
    mockState.takvim.ayarlar = vakitli;
    mockOlustur.mockReturnValue({ tamam: false, payload: 'ham hata' });
    const Sayfa = sayfa();
    const r = render(<Sayfa />);
    await r.findByTestId('takvim-secili-satir');
    await ekle(r);
    expect(r.queryByText('ham hata')).toBeNull();
    expect(r.getByText('Etkinlikler oluşturulurken hata oluştu.')).toBeTruthy();
    r.unmount();
  });

  it('kayıtlı takvim cihazda yoksa seçilmemiş sayılır, aktarım başlamaz', async () => {
    mockState.takvim.ayarlar = { ...vakitli, takvimId: 'silinmis' };
    const Sayfa = sayfa();
    const r = render(<Sayfa />);
    expect(await r.findByText('Takvim seçilmedi')).toBeTruthy();
    await ekle(r);
    expect(mockOlustur).not.toHaveBeenCalled();
    r.unmount();
  });

  it('silinemeyen etkinlik varsa "temizlendi" denmez; listede kalan yeniden denenir', async () => {
    mockGetir.mockResolvedValue(['a', 'b'].map((id) => ({ id, title: id, startDate: new Date(), takvimId: 'k1' })));
    mockSil.mockResolvedValueOnce(['b']).mockResolvedValueOnce([]);
    const onSilindi = jest.fn();
    const { TemizleModali } = require('../TakvimAyarlari/TemizleModali');
    const r = render(
      <TemizleModali gorunur onKapat={jest.fn()} secilenTakvimId="k1" secilenTakvimAdi="Kişisel" cihazTakvimleri={[]} onSilindi={onSilindi} />
    );
    fireEvent.press(r.getByText('Etkinlikleri Tara'));
    fireEvent.press(await r.findByText('2 Etkinliği Sil'));
    expect(await r.findByText('Etkinlikler silinemedi. Tekrar deneyin.')).toBeTruthy();
    expect(onSilindi).not.toHaveBeenCalled();
    fireEvent.press(r.getByText('1 Etkinliği Sil'));
    await waitFor(() => expect(onSilindi).toHaveBeenCalledTimes(1));
    expect(mockSil).toHaveBeenLastCalledWith(['b']);
  });
});

describe('TakvimAyarlariSayfasi — İngilizce', () => {
  // "Kişisel" cihazın kendi takviminin adıdır (kullanıcı verisi), sözlük metni değil.
  const YASAKLI = ['Vakit', 'vakit', 'dk\\b', 'Kapat', 'Tamam', 'Sabah', 'Takvim'];
  const kalan = (r: ReturnType<typeof render>) =>
    turkceKalanlar(r.toJSON() as never, YASAKLI).filter((m: string) => !m.includes('Kişisel'));
  let geriAl: () => void;
  beforeEach(() => {
    geriAl = ingilizceyeGec();
  });
  afterEach(() => act(() => geriAl()));

  it('rıza modalı, izin reddi ve izin okunamadı durumları', async () => {
    mockIzin.durum = 'sorulabilir';
    const Sayfa = sayfa();
    const r = render(<Sayfa />);
    await waitFor(() => expect(r.getAllByLabelText('Add to calendar').length).toBeGreaterThan(0));
    expect(kalan(r)).toEqual([]);
    await act(async () => {
      fireEvent.press(r.getAllByLabelText('Add to calendar')[0]);
      await Promise.resolve();
    });
    expect(r.getByTestId('takvim-riza-modali')).toBeTruthy();
    expect(kalan(r)).toEqual([]);
    r.unmount();

    mockIzin.durum = 'reddedildi';
    mockState.takvim.ayarlar = { ...VARSAYILAN_TAKVIM_AYARLARI, aktif: true };
    const red = render(<Sayfa />);
    expect(await red.findByTestId('takvim-izin-satiri')).toBeTruthy();
    expect(kalan(red)).toEqual([]);
    red.unmount();

    mockIzin.durum = null;
    const okunamadi = render(<Sayfa />);
    expect(await okunamadi.findByTestId('takvim-izin-okunamadi')).toBeTruthy();
    expect(kalan(okunamadi)).toEqual([]);
  });

  it('açık takvim: vakit satırları, bekleyen bant, vakit düzenleyici ve silme modalı', async () => {
    const eski = { ...VARSAYILAN_TAKVIM_AYARLARI, aktif: true, takvimId: 'k1', takvimAdi: 'Kişisel' };
    mockDepo.set('@namaz_akisi/takvim_son_aktarim', aktarimOzeti(eski, mockState.konum.koordinatlar));
    mockState.takvim.ayarlar = { ...eski, kaciGunIlerisi: 14 };
    const Sayfa = sayfa();
    const r = render(<Sayfa />);
    expect(await r.findByTestId('takvim-bekleyen-degisiklik')).toBeTruthy();
    expect(kalan(r)).toEqual([]);
    await act(async () => {
      fireEvent.press(r.getAllByLabelText(/^Dhuhr: /)[0]);
    });
    expect(kalan(r)).toEqual([]);
    const { TemizleModali } = require('../TakvimAyarlari/TemizleModali');
    const temizle = render(
      <TemizleModali gorunur onKapat={jest.fn()} secilenTakvimId="k1" secilenTakvimAdi="Kişisel" cihazTakvimleri={[]} onSilindi={jest.fn()} />
    );
    expect(kalan(temizle)).toEqual([]);
  });
});
