/**
 * AnaSayfa — iki yaşanmış bug için NÖBETÇİ testler.
 *
 * 1) Tarih seçici geri çağrısı STABİL olmalı.
 *    Ana ekran her yeniden çizimde (eskiden saniyelik geri sayım yüzünden saniyede
 *    bir; D-03'ten beri sayaç kendi bileşeninde) prop'larını yeniden üretir.
 *    `@react-native-community/datetimepicker` Android dialog'unu
 *    `[onChange, value.getTime(), mode]` bağımlılıklı bir effect içinde açar →
 *    `onChange` her render'da yeni referans olursa dialog yeniden açılır ve
 *    kullanıcının seçtiği gün `value`ya (bugüne) geri döner.
 *
 * 2) Pager açılışta AKTİF GÜNDE doğmalı.
 *    Gece yarısından sonra (yatsı sürerken, şu an < imsak) aktif gün DÜNdür →
 *    `initialPage` "bugün indeksi − 1" olmalı. Sabit bugün indeksiyle doğup
 *    sonradan imperatif komutla düzeltmek native tarafta yutulabiliyordu.
 *
 * Not: sabit takvim tarihi YAZILMAZ (AGENTS.md) — indeksler `bugunuAl()`e
 * göreceli doğrulanır. SAHTE ZAMANLAYICI DA KULLANILMAZ: `jest.useFakeTimers` +
 * `setSystemTime` bu tam-sayfa render testlerini CI runner'ında asıyordu
 * (yerelde 0.1 sn, CI'da 30 sn'lik testTimeout — üstelik hep aynı testler
 * değil). Senaryolar imsak mock'undan kurulur; yeniden çizim `rerender` ile
 * tetiklenir (ana ekran artık saniyede bir kendiliğinden çizilmez — D-03).
 */
import React from 'react';
import { render, fireEvent, act, waitFor, within } from '@testing-library/react-native';
import { useNavigation } from '@react-navigation/native';
import { useAppDispatch, useAppSelector } from '../../store/hooks';
import { useRenkler, useTema } from '../../../core/theme';
import { useFeedback } from '../../../core/feedback';
import { bugunuAl, gunEkle } from '../../../core/utils/TarihYardimcisi';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { NamazAdi } from '../../../core/constants/UygulamaSabitleri';
import { localNamazDurumunuGuncelle } from '../../../data/local/LocalNamazServisi';
import { VARSAYILAN_NAFILE_AYARLARI } from '../../../core/nafile/nafileTipleri';
import { useEkranSinifi } from '../../hooks/useEkranSinifi';
import { ilkKutlamaSelector } from '../../store/seriSlice';
import * as dongu from '../../components/hareket/dongu';
import { tr } from '../../../core/dil/sozluk/tr';

// AnaSayfa sabitleri: GECMIS_GUN_SAYISI = 90 → bugünün sayfa indeksi 90.
const BUGUN_INDEKSI = 90;

// ── Sahte imsak (fajr) saati — testten teste değişebilsin diye mutable kutu ──
const mockAdhanAyari = { fajrSaat: 5, fajrDakika: 30 };

// ── PagerView: aldığı prop'ları ve imperatif çağrıları dışa verir ────────────
interface PagerProplari {
  initialPage: number;
  children?: React.ReactNode;
}
const mockPagerProplari: PagerProplari[] = [];
const mockPagerSetPage = jest.fn();
const mockPagerSetPageWithoutAnimation = jest.fn();
/** Pager'ın her mount'unda (doğuşunda) aldığı açılış sayfası. */
const mockPagerDogumlari: number[] = [];

// ── DateTimePicker: aldığı prop'ları dışa verir (referans stabilitesi ölçümü) ─
interface TarihSeciciProplari {
  value: Date;
  minimumDate: Date;
  maximumDate: Date;
  onChange: (...args: unknown[]) => void;
}
const mockTarihSeciciProplari: TarihSeciciProplari[] = [];

/** Pager cocuklarini ciz (yalniz sayfa duzeni testleri; varsayilan KAPALI). */
const mockPagerCocuklari = { ciz: false };

jest.mock('react-native-pager-view', () => {
  const ReactMock = require('react');
  const { View } = require('react-native');
  const Pager = ReactMock.forwardRef((props: PagerProplari, ref: unknown) => {
    mockPagerProplari.push(props);
    ReactMock.useEffect(() => {
      mockPagerDogumlari.push(props.initialPage);
    }, []);
    ReactMock.useImperativeHandle(ref, () => ({
      setPage: mockPagerSetPage,
      setPageWithoutAnimation: mockPagerSetPageWithoutAnimation,
    }));
    // Cocuklari RENDER ETME: gercek pager 92 gun sayfasi (3 ay geri + bugun + yarin)
    // alir ve bu testlerin olctugu sey yalnizca Pager'a giden PROP'lar. Coverage
    // enstrumantasyonu altinda 92 sayfayi cizmek suiti CI runner'inda 30 sn'lik
    // testTimeout'u asacak kadar yavaslatiyordu (yerelde ~3 sn, CI'da timeout).
    // Istisna: duzen testleri (issue #283) sayfa icerigini olcer → yalniz onlar acar.
    return mockPagerCocuklari.ciz ? <View>{props.children}</View> : <View />;
  });
  return { __esModule: true, default: Pager };
});

jest.mock('@react-native-community/datetimepicker', () => {
  const { View } = require('react-native');
  return {
    __esModule: true,
    default: (props: TarihSeciciProplari) => {
      mockTarihSeciciProplari.push(props);
      return <View testID="tarih-secici" />;
    },
  };
});

jest.mock('adhan', () => {
  const vakitOlustur = (tarih: Date, saat: number, dakika: number) =>
    new Date(tarih.getFullYear(), tarih.getMonth(), tarih.getDate(), saat, dakika, 0, 0);
  return {
    Coordinates: jest.fn(),
    CalculationMethod: { Turkey: jest.fn(() => ({})) },
    PrayerTimes: jest.fn().mockImplementation((_koordinat: unknown, tarih: Date) => ({
      fajr: vakitOlustur(tarih, mockAdhanAyari.fajrSaat, mockAdhanAyari.fajrDakika),
      sunrise: vakitOlustur(tarih, 7, 0),
      dhuhr: vakitOlustur(tarih, 13, 0),
      asr: vakitOlustur(tarih, 16, 0),
      maghrib: vakitOlustur(tarih, 19, 0),
      isha: vakitOlustur(tarih, 20, 30),
    })),
  };
});

// ── Navigasyon / store / tema / feedback ─────────────────────────────────────
jest.mock('@react-navigation/native', () => ({ useNavigation: jest.fn() }));
jest.mock('../../store/hooks');
jest.mock('../../../core/theme', () => ({ useRenkler: jest.fn(), useTema: jest.fn() }));
jest.mock('../../../core/feedback', () => ({ useFeedback: jest.fn() }));
jest.mock('../../../core/feedback/HaptikServisi', () => ({
  HaptikServisi: { uyariTitresimi: jest.fn(), gucluTitresim: jest.fn() },
}));

jest.mock('../../store/namazSlice', () => ({
  namazlariYukle: jest.fn((arg) => ({ type: 'namaz/yukle', payload: arg })),
  namazDurumunuDegistir: jest.fn((arg) => ({ type: 'namaz/degistir', payload: arg })),
  tumNamazlariTamamla: jest.fn((arg) => ({ type: 'namaz/tumunuTamamla', payload: arg })),
  tumNamazlariSifirla: jest.fn((arg) => ({ type: 'namaz/tumunuSifirla', payload: arg })),
  tarihiDegistir: jest.fn((arg) => ({ type: 'namaz/tarih', payload: arg })),
}));
jest.mock('../../store/seriSlice', () => ({
  seriVerileriniYukle: jest.fn(() => ({ type: 'seri/yukle' })),
  seriKontrolet: jest.fn((arg) => ({ type: 'seri/kontrol', payload: arg })),
  puanlamayiYenidenHesapla: jest.fn((arg) => ({ type: 'seri/reconcile', payload: arg })),
  kutlamayiKaldir: jest.fn(() => ({ type: 'seri/kutlamaKaldir' })),
  seriOzetiSelector: jest.fn(() => ({ mevcutSeri: 0, enUzunSeri: 0, toparlanmaModu: false })),
  ilkKutlamaSelector: jest.fn(() => null),
}));
jest.mock('../../store/store', () => ({ store: { getState: jest.fn(() => ({})) } }));

// ── Alt bileşenler: hafif taklitler ──────────────────────────────────────────
const mockKutlamaGorunur: boolean[] = [];
jest.mock('../../components', () => {
  const { View } = require('react-native');
  return {
    KutlamaAnimasyonu: () => <View />,
    KutlamaModal: (p: { gorunur: boolean }) => { mockKutlamaGorunur.push(p.gorunur); return <View />; },
    AnimasyonluButon: () => <View />,
    ToparlanmaModal: () => <View />,
  };
});
jest.mock('../../components/home/HomeHeader', () => {
  const { Text } = require('react-native');
  return {
    HomeHeader: (props: { onTarihTikla: () => void }) => (
      <Text onPress={props.onTarihTikla}>tarih-ac</Text>
    ),
  };
});
const mockVakitKartiProplari: { vakitAraligi?: string }[] = [];
jest.mock('../../components/home/VakitKarti', () => {
  const { View } = require('react-native');
  return {
    VakitKarti: (props: { vakitAraligi?: string }) => {
      mockVakitKartiProplari.push(props);
      return <View testID="vakit-karti" />;
    },
  };
});
const mockVakitAkisiProplari: { onVakitTikla?: (ad: string, val: boolean) => void }[] = [];
// Geri sayım kendi bileşeninde saniyede bir çizilir (D-03); burada SABİT tutulur ki
// ana ekranın kendi çizim sayısı ölçülebilsin (bkz. NÖBETÇİ D-03).
jest.mock('../../components/home/GeriSayimMetni', () => ({
  GeriSayimMetni: () => null,
  useKalanSure: () => '01:00:00',
  hedefMsCoz: () => null,
  kalanSureMetni: () => '01:00:00',
}));
jest.mock('../../components/home/VakitAkisi', () => {
  const { View } = require('react-native');
  return {
    VakitAkisi: (props: { onVakitTikla?: (ad: string, val: boolean) => void }) => {
      mockVakitAkisiProplari.push(props);
      return <View testID="vakit-akisi" />;
    },
  };
});
jest.mock('../../hooks/useEkranSinifi', () => ({ useEkranSinifi: jest.fn(() => 'kompakt') }));
// Masaüstü postürü (issue #283): varsayılan DÜZ; düzen testleri değeri değiştirir.
const mockPostur: { deger: { tur: string; mentese: unknown } } = { deger: { tur: 'duz', mentese: null } };
jest.mock('../../hooks/useKatlanmaPosturu', () => ({ useKatlanmaPosturu: () => mockPostur.deger }));
const mockHaftaAnahtarlari: string[] = [];
jest.mock('../../components/home/GenisEkranEkleri', () => ({
  BuHaftaPaneli: ({ okumaAnahtari }: { okumaAnahtari: string }) => {
    mockHaftaAnahtarlari.push(okumaAnahtari);
    return null;
  },
}));
jest.mock('../../components/home/SeriKartiModal', () => {
  const { View } = require('react-native');
  return { SeriKartiModal: () => <View /> };
});
const mockKerahatModalProplari: { gorunur: boolean; onOnayla: () => void }[] = [];
jest.mock('../../components/home/KerahatOnayModal', () => {
  const { View } = require('react-native');
  return {
    KerahatOnayModal: (props: { gorunur: boolean; onOnayla: () => void }) => {
      mockKerahatModalProplari.push(props);
      return <View />;
    },
  };
});
// "Her farzla bir kaza" (issue #294): karar hook'ta (kendi testi var); burada yalnız
// ana ekranın onu DOĞRU girdiyle çağırdığı ölçülür.
const mockKazaDegerlendir = jest.fn();
jest.mock('../../hooks/useFarzSonrasiKazaOnerisi', () => ({
  useFarzSonrasiKazaOnerisi: () => ({
    oneri: null,
    isleniyor: false,
    degerlendir: mockKazaDegerlendir,
    kildim: jest.fn(),
    simdiDegil: jest.fn(),
    birDahaSorma: jest.fn(),
  }),
}));
jest.mock('../../components/home/KazaOneriModal', () => {
  const { View } = require('react-native');
  return { KazaOneriModal: () => <View /> };
});
// Sade görünüm (issue #295): bileşen native TTS köprüsünü çeker (requireNativeModule
// tuzağı) → hafif taklit; ana ekranın ona DOĞRU girdiyi verdiği ölçülür.
interface SadeProplari {
  vakit: string | null;
  tamamlandi: boolean;
  kayitHazir: boolean;
  mekruhMu: boolean;
  onKildim: () => void;
  onTumUygulama: () => void;
}
const mockSadeProplari: SadeProplari[] = [];
jest.mock('../../components/sade/SadeGorunum', () => {
  const { View } = require('react-native');
  return {
    SadeGorunum: (props: SadeProplari) => {
      mockSadeProplari.push(props);
      return <View testID="sade-gorunum" />;
    },
  };
});
/** `state.sadeGorunum` — undefined iken dilim YOK (eski davranış birebir). */
const mockSadeDurumu: { deger: unknown } = { deger: undefined };

jest.mock('react-native-safe-area-context', () => {
  const { View } = require('react-native');
  return { SafeAreaView: (props: { children?: React.ReactNode }) => <View>{props.children}</View> };
});
jest.mock('@expo/vector-icons', () => {
  const { Text } = require('react-native');
  return { FontAwesome5: (props: { name: string }) => <Text>{props.name}</Text> };
});
jest.mock('@expo/vector-icons/FontAwesome5', () => {
  const { Text } = require('react-native');
  return (props: { name: string }) => <Text>{props.name}</Text>;
});

// ── Domain servisleri (native köprü / yan etki yok) ──────────────────────────
const mockVakitBilgisi: {
  vakit: 'ogle' | 'yatsi';
  saat: Date;
  kalanSureMs: number;
  sonrakiVakitAdi: string;
  sonrakiVakitGiris: string;
} = {
  vakit: 'ogle',
  saat: new Date(),
  kalanSureMs: 3600000,
  sonrakiVakitAdi: 'İkindi',
  sonrakiVakitGiris: '',
};
jest.mock('../../../domain/services/NamazVaktiHesaplayiciServisi', () => ({
  NamazVaktiHesaplayiciServisi: {
    getInstance: () => ({
      yapilandir: jest.fn(),
      getSuankiVakitBilgisi: () => mockVakitBilgisi,
    }),
  },
}));
const mockMuhafizBaslat = jest.fn();
jest.mock('../../../domain/services/NamazMuhafiziServisi', () => ({
  NamazMuhafiziServisi: {
    getInstance: () => ({
      yapilandir: jest.fn(),
      acilistaKilinanlariYukle: jest.fn().mockResolvedValue(undefined),
      baslat: (...a: unknown[]) => mockMuhafizBaslat(...a),
      durdur: jest.fn(),
      namazKilindiIsaretle: jest.fn(),
      namazKilindiTemizle: jest.fn(),
    }),
  },
}));
jest.mock('../../../domain/services/KazaHesaplayiciServisi', () => ({
  mekruhVakitKontrolEt: jest.fn(() => ({ mekruhMu: false, aciklama: null })),
}));
jest.mock('../../../domain/services/ArkaplanMuhafizServisi', () => ({
  ArkaplanMuhafizServisi: {
    getInstance: () => ({ vakitKilindisiniGeriAl: jest.fn().mockResolvedValue(undefined) }),
  },
}));
jest.mock('../../../domain/services/VakitSayacBildirimServisi', () => ({
  VakitSayacBildirimServisi: {
    getInstance: () => ({ yapilandirVePlanla: jest.fn().mockResolvedValue(undefined) }),
  },
}));
jest.mock('../../../domain/services/BildirimServisi', () => ({
  BildirimServisi: {
    getInstance: () => ({ vakitKilindiTemizle: jest.fn().mockResolvedValue(undefined) }),
  },
}));
jest.mock('../../../domain/services/ArkaplanGorevServisi', () => ({
  ArkaplanGorevServisi: {
    getInstance: () => ({ kaydetVeBaslat: jest.fn().mockResolvedValue(false) }),
  },
}));
jest.mock('../../../domain/services/OnizlemeSesServisi', () => ({
  OnizlemeSesServisi: { bildirimSesiniCal: jest.fn().mockResolvedValue(undefined) },
}));
jest.mock('../../../core/utils/Logger', () => ({
  Logger: { info: jest.fn(), warn: jest.fn(), error: jest.fn(), debug: jest.fn() },
}));

const mockRenkler = {
  arkaplan: '#ffffff',
  kartArkaplan: '#f0f0f0',
  birincil: '#4CAF50', birincilMetin: '#FFFFFF',
  metin: '#333333',
  metinIkincil: '#666666',
  sinir: '#cccccc',
  durum: { basarili: '#4CAF50' },
};

/**
 * Senaryo kurulumu SİSTEM SAATİNE DEĞİL, imsak (fajr) mock'una dayanır.
 *
 * Ölçülen şey saatin kendisi değil, `şu an < imsak` koşuludur — ve o koşul adhan
 * mock'undan gelir. `jest.setSystemTime` ile sahte bir "şimdi" kurmak testleri CI
 * runner'ında KARARSIZ hâle getiriyordu: sahte zamanlayıcı + React `act`
 * etkileşimi yüzünden yerelde 0.1 sn süren üç test CI'da 30 sn'lik testTimeout'a
 * takılıyordu (hep aynı üçü de değil — flaky). İmsağı gerçek "şimdi"nin iki yanına
 * koymak aynı iki dalı sahte saat olmadan, deterministik biçimde kurar.
 *
 * Sayaç hedefi ileriye kurulur (geçmiş hedef vakit sınırı zamanlayıcısını 1 sn'lik
 * yeniden denemeye düşürürdü).
 */
const geceYarisiSenaryosu = () => {
  // İmsak günün SONUNDA → şu an kesinlikle imsaktan önce → aktif gün DÜN
  mockAdhanAyari.fajrSaat = 23;
  mockAdhanAyari.fajrDakika = 59;
  mockVakitBilgisi.sonrakiVakitGiris = new Date(Date.now() + 3 * 60 * 60 * 1000).toISOString();
};

const gunduzSenaryosu = () => {
  // İmsak gün BAŞINDA → şu an kesinlikle imsaktan sonra → aktif gün BUGÜN
  mockAdhanAyari.fajrSaat = 0;
  mockAdhanAyari.fajrDakika = 0;
  mockVakitBilgisi.sonrakiVakitGiris = new Date(Date.now() + 4 * 60 * 60 * 1000).toISOString();
};

describe('AnaSayfa', () => {
  // Kaydeden thunk'lar `unwrap` ile beklenir: varsayılan, kayıt başarılı.
  const kayitBasarili = (_eylem?: unknown): unknown => Object.assign(Promise.resolve(), { unwrap: () => Promise.resolve({ gec: false }) });
  const dispatchMock = jest.fn(kayitBasarili);
  const feedbackMock = {
    tumNamazlarTamamlandiFeedback: jest.fn().mockResolvedValue(undefined),
    namazTamamlandiFeedback: jest.fn().mockResolvedValue(undefined),
  };

  /**
   * Redux useSelector ÜRETİMDE stabil referans döndürür. Mock'ta da TEK ve SABİT
   * bir state nesnesi kullanılmalı: her render'da yeni nesne dönerse
   * `konum.koordinatlar` referansı değişir ve effect'ler sonsuz döngüye girer.
   */
  const stateOlustur = (mevcutTarih: string, ek: { muhafizAktif?: boolean; ikindiKilindi?: boolean } = {}) =>
    Object.freeze({
      namaz: {
        mevcutTarih,
        yukleniyor: false,
        hata: null,
        gunlukNamazlar: {
          tarih: mevcutTarih,
          namazlar: [
            { namazAdi: 'Sabah', tamamlandi: false },
            { namazAdi: 'Öğle', tamamlandi: false },
            { namazAdi: 'İkindi', tamamlandi: !!ek.ikindiKilindi },
            { namazAdi: 'Akşam', tamamlandi: false },
            { namazAdi: 'Yatsı', tamamlandi: false },
          ],
        },
      },
      // sonYukleme null → seri/puanlama senkron effect'i çalışmaz (bu testlerin konusu değil)
      seri: { ozelGunAyarlari: null, sonYukleme: null, seriDurumu: null, migreEdildi: false },
      muhafiz: {
        aktif: !!ek.muhafizAktif,
        yogunluk: 'normal',
        esikler: { seviye1: 45, seviye2: 25, seviye3: 10, seviye4: 3 },
        sikliklar: { seviye1: 45, seviye2: 10, seviye3: 5, seviye4: 3 },
      },
      konum: {
        konumModu: 'manuel',
        koordinatlar: { lat: 41.0082, lng: 28.9784 },
        seciliIlAdi: 'İstanbul',
        seciliIlceAdi: 'Fatih',
      },
      vakitSayac: { ayarlar: { aktif: false } },
      cumaHatirlatma: { ayarlar: { aktif: false, oncedenDk: 60 } },
      nafile: { ayarlar: VARSAYILAN_NAFILE_AYARLARI, yuklendi: true, hata: null },
      sadeGorunum: mockSadeDurumu.deger,
    });

  /**
   * Ekranı kurar. Mount'ta çözülen promise'ler (arka plan görevi, muhafız
   * hidrasyonu) test gövdesi bittikten sonra çözülüp "not wrapped in act(...)"
   * uyarısı üretmesin diye mikro görevler act içinde boşaltılır.
   */
  const kur = async (mevcutTarih: string, ek: { muhafizAktif?: boolean; ikindiKilindi?: boolean } = {}) => {
    const state = stateOlustur(mevcutTarih, ek);
    (useAppSelector as unknown as jest.Mock).mockImplementation(
      (selector: (s: typeof state) => unknown) => selector(state)
    );
    const { AnaSayfa } = require('../AnaSayfa');
    const sonuc = render(<AnaSayfa />);
    await act(async () => { await Promise.resolve(); });
    return sonuc;
  };

  /**
   * Ana ekranı AYNI bileşen türüyle yeniden çizer (eski saniyelik tick'in yerine; D-03).
   * Farklı bir sarmalayıcıyla `rerender` etmek ekranı yeniden mount ederdi.
   */
  const yenidenCiz = (ekran: Awaited<ReturnType<typeof kur>>) => {
    const { AnaSayfa } = require('../AnaSayfa');
    ekran.rerender(<AnaSayfa />);
  };

  beforeEach(() => {
    jest.clearAllMocks();
    mockPagerProplari.length = 0;
    mockPagerDogumlari.length = 0;
    mockTarihSeciciProplari.length = 0;
    mockPagerCocuklari.ciz = false;
    mockVakitAkisiProplari.length = 0;
    mockKerahatModalProplari.length = 0;
    mockSadeProplari.length = 0;
    mockSadeDurumu.deger = undefined;
    (useEkranSinifi as jest.Mock).mockReturnValue('kompakt');
    mockPostur.deger = { tur: 'duz', mentese: null };
    mockAdhanAyari.fajrSaat = 5;
    mockAdhanAyari.fajrDakika = 30;
    (useNavigation as jest.Mock).mockReturnValue({ navigate: jest.fn() });
    (useRenkler as jest.Mock).mockReturnValue(mockRenkler);
    (useTema as jest.Mock).mockReturnValue({ koyuMu: false });
    (useFeedback as jest.Mock).mockReturnValue(feedbackMock);
    (useAppDispatch as unknown as jest.Mock).mockReturnValue(dispatchMock);
  });

  // ── NÖBETÇİ 0 — vakit listesi YEREL takvim gününe göre hesaplanır ─────────
  it('vakit listesi gösterilen günün YEREL gece yarısıyla hesaplanır (UTC ile değil)', async () => {
    // new Date('YYYY-MM-DD') UTC gece yarısıdır: TR'de (UTC+3) 03:00, UTC'nin gerisindeki
    // bölgelerde ise ÖNCEKİ GÜN olur ve liste bir önceki günün vakitlerini gösterirdi.
    // Not: CI UTC'de koştuğu için eski kod orada tesadüfen geçer; yerel (TR) koşum yakalar.
    const bugun = bugunuAl();
    const [y, a, g] = bugun.split('-').map(Number);
    await kur(bugun);

    const { PrayerTimes } = jest.requireMock('adhan');
    const tarihler: Date[] = (PrayerTimes as jest.Mock).mock.calls.map((c: unknown[]) => c[1] as Date);
    expect(tarihler).toContainEqual(new Date(y, a - 1, g));
  });

  // ── NÖBETÇİ 1 — tarih seçici geri çağrısı stabil ──────────────────────────
  describe('Tarih seçici prop stabilitesi (dialog yeniden açılma bug\'ı)', () => {
    const tarihSeciciyiAc = async () => {
      gunduzSenaryosu();
      const ekran = await kur(bugunuAl());
      fireEvent.press(ekran.getByText('tarih-ac'));
      return ekran;
    };

    it('yeniden render olsa da onChange AYNI REFERANS kalır', async () => {
      const ekran = await tarihSeciciyiAc();

      expect(mockTarihSeciciProplari.length).toBeGreaterThan(0);
      const ilk = mockTarihSeciciProplari[mockTarihSeciciProplari.length - 1];
      const renderSayisi = mockTarihSeciciProplari.length;

      // Test vakum olmasın: yeniden render olduğu sayaçla KANITLANIR.
      yenidenCiz(ekran);
      expect(mockTarihSeciciProplari.length).toBeGreaterThan(renderSayisi);

      const son = mockTarihSeciciProplari[mockTarihSeciciProplari.length - 1];
      expect(son.onChange).toBe(ilk.onChange);
    });

    it('yeniden render olsa da value/minimumDate/maximumDate timestamp\'i DEĞİŞMEZ', async () => {
      const ekran = await tarihSeciciyiAc();

      const ilk = mockTarihSeciciProplari[mockTarihSeciciProplari.length - 1];
      const renderSayisi = mockTarihSeciciProplari.length;

      yenidenCiz(ekran);
      expect(mockTarihSeciciProplari.length).toBeGreaterThan(renderSayisi);

      const son = mockTarihSeciciProplari[mockTarihSeciciProplari.length - 1];
      // datetimepicker effect'i `value.getTime()`e bakar → timestamp sabit kalmalı
      expect(son.value.getTime()).toBe(ilk.value.getTime());
      expect(son.value).toBe(ilk.value);
      expect(son.minimumDate.getTime()).toBe(ilk.minimumDate.getTime());
      expect(son.maximumDate.getTime()).toBe(ilk.maximumDate.getTime());
    });
  });

  // ── NÖBETÇİ 2 — pager açılışta aktif günde doğar ──────────────────────────
  describe('Pager açılış sayfası (initialPage)', () => {
    it('gece yarısından SONRA (şu an < imsak) aktif gün DÜN → initialPage = bugün-1', async () => {
      // İmsak henüz gelmemiş → yatsı sürüyor, aktif gün dün
      geceYarisiSenaryosu();
      await kur(bugunuAl());

      expect(mockPagerProplari.length).toBeGreaterThan(0);
      expect(mockPagerProplari[0].initialPage).toBe(BUGUN_INDEKSI - 1);
    });

    it('normal gündüzde (şu an > imsak) initialPage = bugün indeksi', async () => {
      gunduzSenaryosu();
      await kur(bugunuAl());

      expect(mockPagerProplari.length).toBeGreaterThan(0);
      expect(mockPagerProplari[0].initialPage).toBe(BUGUN_INDEKSI);
    });

    it('açılış sayfası ilk render\'da DONDURULUR — sonraki render\'larda değişmez', async () => {
      geceYarisiSenaryosu();
      const ekran = await kur(bugunuAl());

      // Yeniden render; açılış sayfası yine de değişmemeli
      const renderSayisi = mockPagerProplari.length;
      yenidenCiz(ekran);
      expect(mockPagerProplari.length).toBeGreaterThan(renderSayisi);

      const tumIndeksler = mockPagerProplari.map((p) => p.initialPage);
      expect(new Set(tumIndeksler).size).toBe(1);
      expect(tumIndeksler[0]).toBe(BUGUN_INDEKSI - 1);
    });

    /**
     * Açılışta imperatif bir düzeltme komutu gitse bile hedefi AKTİF GÜN olmalı;
     * "gelecek gün" toast'ını tetikleyen geri-snap (aktif güne dönüş) OLMAMALI.
     * Eski davranışta pager bugünde doğuyor ve düzeltme komutu native'de
     * yutulabildiği için uygulama gece yarısından sonra yanlış günde açılıyordu.
     */
    it('gece yarısı senaryosunda hiçbir sayfa komutu BUGÜNÜ hedeflemez', async () => {
      geceYarisiSenaryosu();
      await kur(bugunuAl());

      const hedefler = [
        ...mockPagerSetPage.mock.calls,
        ...mockPagerSetPageWithoutAnimation.mock.calls,
      ].map((c) => c[0]);
      expect(hedefler.every((h) => h === BUGUN_INDEKSI - 1)).toBe(true);
    });

    /**
     * Pager doğru sayfada DOĞDUĞU için açılışta hiçbir sayfa komutu gitmemeli.
     *
     * Gereksiz komut zararsız görünür ama DEĞİLDİR: komut sayfayı değiştirmediği
     * için `onPageSelected` hiç tetiklenmez, dolayısıyla komuttan önce set edilen
     * programatik-geçiş bayrağı TÜKETİLEMEZ ve asılı kalır. Kullanıcının bir
     * sonraki ELLE kaydırması "programatik" sanılır → gelecek güne kayma engeli
     * ve uyarısı o sefer için yutulur.
     */
    it('açılışta pager zaten aktif gündeyse sayfa komutu HİÇ gönderilmez', async () => {
      geceYarisiSenaryosu();
      await kur(bugunuAl());

      expect(mockPagerSetPage).not.toHaveBeenCalled();
      expect(mockPagerSetPageWithoutAnimation).not.toHaveBeenCalled();
    });

    /**
     * Konum diskten açılıştan SONRA gelir: ilk hesap varsayılan konumla aktif günü dün
     * bulur, pager orada doğar; gerçek konumla aktif gün bugün olur. İmperatif sayfa
     * komutu native'de layout'tan önce yutulabildiği (ve ardından hiçbir olay gelmediği)
     * için pager komut almaz, hedef sayfada YENİDEN doğar; yoksa ana ekran dünde kalır.
     */
    it('aktif gün açılıştan sonra değişince pager hedef sayfada yeniden doğar', async () => {
      geceYarisiSenaryosu();
      const ekran = await kur(gunEkle(bugunuAl(), -1));
      expect(mockPagerProplari[0].initialPage).toBe(BUGUN_INDEKSI - 1);

      {
        // Konum diskten geldi: koordinat değişir, aktif gün yeniden hesaplanır (bugün).
        gunduzSenaryosu();
        const ilk = stateOlustur(gunEkle(bugunuAl(), -1));
        const yeni = { ...ilk, konum: { ...ilk.konum, koordinatlar: { lat: 3.139, lng: 101.6869 } } };
        (useAppSelector as unknown as jest.Mock).mockImplementation(
          (selector: (s: typeof yeni) => unknown) => selector(yeni)
        );
        await act(async () => {
          yenidenCiz(ekran);
          await Promise.resolve();
        });
        expect(mockPagerDogumlari).toEqual([BUGUN_INDEKSI - 1, BUGUN_INDEKSI]);
        expect(mockPagerSetPage).not.toHaveBeenCalled();
        expect(mockPagerSetPageWithoutAnimation).not.toHaveBeenCalled();
      }
    });
  });

  describe('Gün dönümü ve gün geçişi', () => {
    type AkisProplari = {
      gunTarihiIso: string;
      aktifGunMu: boolean;
      gelecekGunMu: boolean;
      tamamlananSayisi: number;
      namazlar: { tamamlandi: boolean }[];
    };
    const sonAkis = () => mockVakitAkisiProplari.at(-1) as unknown as AkisProplari;

    it('NÖBETÇİ: ekran açıkken gece yarısı geçince sayfa aktif günde kalır (yatsı işaretlenebilsin)', async () => {
      gunduzSenaryosu();
      mockPagerCocuklari.ciz = true;
      const bugun = bugunuAl();
      const ekran = await kur(bugun);
      const casus = jest
        .spyOn(jest.requireActual('../../../core/utils/TarihYardimcisi'), 'bugunuAl')
        .mockReturnValue(gunEkle(bugun, 1));
      try {
        const once = mockVakitAkisiProplari.length;
        yenidenCiz(ekran);
        expect(casus).toHaveBeenCalled();
        expect(mockVakitAkisiProplari.length).toBeGreaterThan(once);
        expect(sonAkis()).toMatchObject({ gunTarihiIso: bugun, aktifGunMu: true, gelecekGunMu: false });
      } finally {
        casus.mockRestore();
      }
    });

    it('NÖBETÇİ: kayıt başka güne aitken işaretleri çizilmez, dokunuş bu güne yazılmaz', async () => {
      gunduzSenaryosu();
      mockPagerCocuklari.ciz = true;
      const bugun = bugunuAl();
      const taban = stateOlustur(bugun, { ikindiKilindi: true });
      const state = {
        ...taban,
        namaz: {
          ...taban.namaz,
          gunlukNamazlar: {
            tarih: gunEkle(bugun, -1),
            namazlar: taban.namaz.gunlukNamazlar.namazlar.map((n) => (n.namazAdi === 'Öğle' ? { ...n, tamamlandi: true } : n)),
          },
        },
      };
      (useAppSelector as unknown as jest.Mock).mockImplementation((selector: (s: typeof state) => unknown) => selector(state));
      const { AnaSayfa } = require('../AnaSayfa');
      render(<AnaSayfa />);
      await act(async () => { await Promise.resolve(); });

      expect(sonAkis().tamamlananSayisi).toBe(0);
      expect(sonAkis().namazlar.some((n) => n.tamamlandi)).toBe(false);
      await act(async () => { mockVakitAkisiProplari.at(-1)!.onVakitTikla!('Öğle', true); });
      // Basılı tutma da (cemaatle) önceki günün "kılındı"sını bu güne taşımaz.
      await act(async () => { (mockVakitKartiProplari.at(-1) as { onCemaatle?: () => void }).onCemaatle!(); });
      expect(dispatchMock).not.toHaveBeenCalledWith(expect.objectContaining({ type: 'namaz/degistir' }));
    });

    it('NÖBETÇİ: kaydedilemeyen "Kıldım" için dua değil hata gösterilir, hatırlatmalar iptal edilmez', async () => {
      gunduzSenaryosu();
      mockPagerCocuklari.ciz = true;
      await kur(bugunuAl());
      const { BildirimServisi } = jest.requireMock('../../../domain/services/BildirimServisi');
      const temizle = jest.spyOn(BildirimServisi, 'getInstance');
      const bildirim = jest.spyOn(jest.requireActual('../../components/common/KisaBildirim'), 'kisaBildirimGoster').mockImplementation(() => undefined);
      dispatchMock.mockImplementation((a?: unknown): unknown =>
        (a as { type?: string } | undefined)?.type === 'namaz/degistir' ? { unwrap: () => Promise.reject(new Error('disk dolu')) } : Promise.resolve()
      );
      try {
        await act(async () => { await mockVakitAkisiProplari.at(-1)!.onVakitTikla!('Öğle', true); });
        expect(dispatchMock).toHaveBeenCalledWith(expect.objectContaining({ type: 'namaz/degistir' }));
        expect(bildirim.mock.calls).toEqual([[tr.kaza.ayrinti.hata]]);
        expect(temizle).not.toHaveBeenCalled();
      } finally {
        bildirim.mockRestore();
        temizle.mockRestore();
        dispatchMock.mockReset();
        dispatchMock.mockImplementation(kayitBasarili);
      }
    });

    it('NÖBETÇİ: seri denetimi sürerken gelen işaretleme düşmez, sırası gelince denetlenir', async () => {
      gunduzSenaryosu();
      const bugun = bugunuAl();
      const seri = { ...stateOlustur(bugun).seri, sonYukleme: 'x' };
      const durumlar = [{ ...stateOlustur(bugun), seri }, { ...stateOlustur(bugun, { ikindiKilindi: true }), seri }];
      let sira = 0;
      (useAppSelector as unknown as jest.Mock).mockImplementation((s: (d: unknown) => unknown) => s(durumlar[sira]));
      let bitir: () => void = () => {};
      dispatchMock.mockImplementation((a) =>
        (a as { type: string }).type === 'seri/kontrol' && sira === 0 ? new Promise<void>((c) => { bitir = c; }) : Promise.resolve()
      );
      const { AnaSayfa } = require('../AnaSayfa');
      const ekran = render(<AnaSayfa />);
      const denetimler = () => (dispatchMock.mock.calls as unknown as [{ type?: string; payload: { bugunNamazlar: unknown } }][]).filter(([a]) => a?.type === 'seri/kontrol').map(([a]) => a.payload.bugunNamazlar);
      try {
        await waitFor(() => expect(denetimler()).toHaveLength(1));
        sira = 1;
        await act(async () => { yenidenCiz(ekran); });
        expect(denetimler()).toHaveLength(1);
        await act(async () => { bitir(); });
        await waitFor(() => expect(denetimler()).toHaveLength(2));
        expect(denetimler()[1]).toBe(durumlar[1].namaz.gunlukNamazlar);
      } finally {
        dispatchMock.mockReset();
        dispatchMock.mockImplementation(kayitBasarili);
      }
    });
  });

  // ── Katlanabilir / tablet düzeni (issue #283) ─────────────────────────────
  describe('Katlanabilir/tablet düzeni', () => {
    it('telefonda (kompakt) düzen DEĞİŞMEZ: tek sütun, iki bölme yok', async () => {
      gunduzSenaryosu();
      mockPagerCocuklari.ciz = true;
      const ekran = await kur(bugunuAl());

      expect(ekran.getByTestId('vakit-karti')).toBeTruthy();
      expect(ekran.getByTestId('vakit-akisi')).toBeTruthy();
      expect(ekran.queryByTestId('anasayfa-iki-bolme')).toBeNull();
    });

    it.each(['orta', 'genis'] as const)(
      '%s pencerede vakit kartı SOL, Günlük Akış SAĞ bölmede çizilir',
      async (sinif) => {
        gunduzSenaryosu();
        mockPagerCocuklari.ciz = true;
        (useEkranSinifi as jest.Mock).mockReturnValue(sinif);
        const ekran = await kur(bugunuAl());

        const sol = ekran.getByTestId('anasayfa-sol-bolme');
        const sag = ekran.getByTestId('anasayfa-sag-bolme');
        expect(within(sol).getByTestId('vakit-karti')).toBeTruthy();
        expect(within(sol).queryByTestId('vakit-akisi')).toBeNull();
        expect(within(sag).getByTestId('vakit-akisi')).toBeTruthy();
        expect(within(sag).queryByTestId('vakit-karti')).toBeNull();
      }
    );

    it('dünün vakti işaretlenince "Bu hafta" çizelgesi yeniden okunur', async () => {
      gunduzSenaryosu();
      mockPagerCocuklari.ciz = true;
      (useEkranSinifi as jest.Mock).mockReturnValue('genis');
      await kur(bugunuAl());
      const once = mockHaftaAnahtarlari.at(-1);

      await act(async () => {
        await localNamazDurumunuGuncelle(gunEkle(bugunuAl(), -1), NamazAdi.Yatsi, true);
      });
      await waitFor(() => expect(mockHaftaAnahtarlari.at(-1)).not.toBe(once));
      // Sonraki testlerde dünün sorusu çıkmasın.
      await AsyncStorage.clear();
    });

    it.each(['kompakt', 'genis'] as const)(
      'masaüstü postüründe (%s) üstte büyük geri sayım, altta akış; Kıldım kartı çizilmez',
      async (sinif) => {
        gunduzSenaryosu();
        mockPagerCocuklari.ciz = true;
        (useEkranSinifi as jest.Mock).mockReturnValue(sinif);
        mockPostur.deger = { tur: 'masaustu', mentese: { sol: 0, ust: 440, sag: 800, alt: 440 } };
        const ekran = await kur(bugunuAl());

        const ust = ekran.getByTestId('anasayfa-masaustu-ust');
        const alt = ekran.getByTestId('anasayfa-masaustu-alt');
        expect(within(ust).getByTestId('masaustu-geri-sayim')).toBeTruthy();
        expect(within(alt).getByTestId('vakit-akisi')).toBeTruthy();
        expect(within(ust).queryByTestId('vakit-akisi')).toBeNull();
        // Dik duran yarı salt gösterimdir: Kıldım düğmeli vakit kartı yok, işaretleme akıştan.
        expect(ekran.queryByTestId('vakit-karti')).toBeNull();
        expect(ekran.queryByTestId('anasayfa-iki-bolme')).toBeNull();
      }
    );

    it('kitap postürü (dikey menteşe) masaüstü düzeni AÇMAZ', async () => {
      gunduzSenaryosu();
      mockPagerCocuklari.ciz = true;
      (useEkranSinifi as jest.Mock).mockReturnValue('orta');
      mockPostur.deger = { tur: 'kitap', mentese: { sol: 400, ust: 0, sag: 400, alt: 800 } };
      const ekran = await kur(bugunuAl());
      expect(ekran.queryByTestId('anasayfa-masaustu')).toBeNull();
      expect(ekran.getByTestId('anasayfa-iki-bolme')).toBeTruthy();
    });

    it('iki bölmeli düzen pager açılış sayfasını ETKİLEMEZ (gece yarısı = dün)', async () => {
      geceYarisiSenaryosu();
      (useEkranSinifi as jest.Mock).mockReturnValue('genis');
      await kur(bugunuAl());

      expect(mockPagerProplari[0].initialPage).toBe(BUGUN_INDEKSI - 1);
      expect(mockPagerSetPage).not.toHaveBeenCalled();
      expect(mockPagerSetPageWithoutAnimation).not.toHaveBeenCalled();
    });
  });
  describe('Vakit kartı aralığı', () => {
    afterEach(() => {
      mockVakitBilgisi.vakit = 'ogle';
      mockVakitBilgisi.saat = new Date();
    });

    it('yatsıda bitiş "..." DEĞİL, servisin verdiği çıkış (ertesi imsak) saatidir', async () => {
      gunduzSenaryosu();
      mockPagerCocuklari.ciz = true;
      const cikis = new Date();
      cikis.setHours(5, 7, 0, 0);
      mockVakitBilgisi.vakit = 'yatsi';
      mockVakitBilgisi.saat = cikis;
      mockVakitKartiProplari.length = 0;

      await kur(bugunuAl());

      const son = mockVakitKartiProplari[mockVakitKartiProplari.length - 1];
      expect(son.vakitAraligi).toBe('20:30 - 05:07');
    });
  });

  // ── "Her farzla bir kaza" (issue #294) ────────────────────────────────────
  describe('Kaza önerisi tetiklemesi', () => {
    const vakitTikla = (ad: string, val: boolean) =>
      act(async () => {
        mockVakitAkisiProplari[mockVakitAkisiProplari.length - 1].onVakitTikla!(ad, val);
        await Promise.resolve();
      });

    it('aktif günde o anki vakit "kıldım" işaretlenince öneri doğru girdiyle değerlendirilir', async () => {
      gunduzSenaryosu();
      mockPagerCocuklari.ciz = true;
      await kur(bugunuAl());
      await vakitTikla('Öğle', true);

      expect(mockKazaDegerlendir).toHaveBeenCalledWith(
        expect.objectContaining({
          kilinanNamaz: 'Öğle',
          tamamlandi: true,
          gosterilenGun: bugunuAl(),
          aktifGun: bugunuAl(),
          suankiVakitNamazi: 'Öğle',
          koordinat: { lat: 41.0082, lng: 28.9784 },
        })
      );
    });

    it('geri almada da çağrılır (bekleyen değerlendirme iptal edilsin) — tamamlandi=false', async () => {
      gunduzSenaryosu();
      mockPagerCocuklari.ciz = true;
      await kur(bugunuAl());
      await vakitTikla('Öğle', false);
      expect(mockKazaDegerlendir).toHaveBeenCalledWith(expect.objectContaining({ tamamlandi: false }));
    });

    it('KERAHAT vaktinde önce kerahat onayı açılır; öneri onay beklenirken değerlendirilmez', async () => {
      const { mekruhVakitKontrolEt } = jest.requireMock('../../../domain/services/KazaHesaplayiciServisi');
      (mekruhVakitKontrolEt as jest.Mock).mockReturnValue({ mekruhMu: true, aciklama: 'gurub' });
      try {
        gunduzSenaryosu();
        mockPagerCocuklari.ciz = true;
        await kur(bugunuAl());
        await vakitTikla('Öğle', true);
        expect(mockKazaDegerlendir).not.toHaveBeenCalled();
        expect(mockKerahatModalProplari[mockKerahatModalProplari.length - 1].gorunur).toBe(true);
      } finally {
        (mekruhVakitKontrolEt as jest.Mock).mockReturnValue({ mekruhMu: false, aciklama: null });
      }
    });
  });

  // ── Tek durum alanı + Kıldım (sade tasarım, Dalga 2) ──────────────────────
  describe('Tek durum alanı', () => {
    it('kerahat + toparlanma birlikteyken YALNIZ kerahat görünür, diğeri "+1 daha" arkasında', async () => {
      const { mekruhVakitKontrolEt } = jest.requireMock('../../../domain/services/KazaHesaplayiciServisi');
      const { seriOzetiSelector } = jest.requireMock('../../store/seriSlice');
      (mekruhVakitKontrolEt as jest.Mock).mockReturnValue({ mekruhMu: true, aciklama: 'gurub' });
      (seriOzetiSelector as jest.Mock).mockReturnValue({
        mevcutSeri: 0,
        enUzunSeri: 0,
        toparlanmaModu: true,
        toparlanmaIlerleme: { tamamlanan: 1, hedef: 2 },
      });
      try {
        gunduzSenaryosu();
        mockPagerCocuklari.ciz = true;
        const ekran = await kur(bugunuAl());
        expect(ekran.getByTestId('durum-kerahat')).toBeTruthy();
        expect(ekran.queryByTestId('durum-toparlanma')).toBeNull();
        fireEvent.press(ekran.getByText('+1 daha'));
        expect(ekran.getByTestId('durum-toparlanma')).toBeTruthy();
        expect(ekran.getByText('Toparlanma · 1/2 gün')).toBeTruthy();
      } finally {
        (mekruhVakitKontrolEt as jest.Mock).mockReturnValue({ mekruhMu: false, aciklama: null });
        (seriOzetiSelector as jest.Mock).mockReturnValue({ mevcutSeri: 0, enUzunSeri: 0, toparlanmaModu: false });
      }
    });

    const GURUB = { mekruhMu: true, tur: 'gurub', aciklama: 'Güneş batış vaktidir (gurub). Bu vakitte namaz kılınması mekruhtur. Akşam ezanını bekleyiniz.' };

    it('NÖBETÇİ: gurubda bugünün ikindisi kılınmadıysa "bekleyiniz" DEMEZ; kerahat onayı da aynı metni taşır', async () => {
      const { mekruhVakitKontrolEt } = jest.requireMock('../../../domain/services/KazaHesaplayiciServisi');
      (mekruhVakitKontrolEt as jest.Mock).mockReturnValue(GURUB);
      try {
        gunduzSenaryosu();
        mockPagerCocuklari.ciz = true;
        const ekran = await kur(bugunuAl());
        expect(ekran.getByText(/Bugünün ikindisini henüz kılmadıysanız şimdi kılabilirsiniz/)).toBeTruthy();
        expect(ekran.queryByText(/bekleyiniz/)).toBeNull();
        const modal = mockKerahatModalProplari[mockKerahatModalProplari.length - 1] as unknown as { aciklama: string };
        expect(modal.aciklama).toMatch(/şimdi kılabilirsiniz/);
      } finally {
        (mekruhVakitKontrolEt as jest.Mock).mockReturnValue({ mekruhMu: false, aciklama: null });
      }
    });

    it('gurubda ikindi kılındıysa servisin metni ("bekleyiniz") kalır', async () => {
      const { mekruhVakitKontrolEt } = jest.requireMock('../../../domain/services/KazaHesaplayiciServisi');
      (mekruhVakitKontrolEt as jest.Mock).mockReturnValue(GURUB);
      try {
        gunduzSenaryosu();
        mockPagerCocuklari.ciz = true;
        const ekran = await kur(bugunuAl(), { ikindiKilindi: true });
        expect(ekran.getByText(/Akşam ezanını bekleyiniz/)).toBeTruthy();
      } finally {
        (mekruhVakitKontrolEt as jest.Mock).mockReturnValue({ mekruhMu: false, aciklama: null });
      }
    });

    it('NÖBETÇİ: muhafız + kerahat birlikteyse muhafız ÖNDE, kerahat aynı kartta not (gizlenmez)', async () => {
      const { mekruhVakitKontrolEt } = jest.requireMock('../../../domain/services/KazaHesaplayiciServisi');
      (mekruhVakitKontrolEt as jest.Mock).mockReturnValue(GURUB);
      try {
        gunduzSenaryosu();
        mockPagerCocuklari.ciz = true;
        const ekran = await kur(bugunuAl(), { muhafizAktif: true });
        await waitFor(() => expect(mockMuhafizBaslat).toHaveBeenCalled());
        const geriCagri = mockMuhafizBaslat.mock.calls[mockMuhafizBaslat.mock.calls.length - 1][0] as (m: string, s: number) => void;
        await act(async () => geriCagri('İkindi vaktinin çıkmasına 10 dk kaldı', 3));
        expect(ekran.getByTestId('durum-muhafiz')).toBeTruthy();
        expect(ekran.getByTestId('durum-muhafiz-kerahat-notu')).toBeTruthy();
        expect(ekran.queryByTestId('durum-kerahat')).toBeNull();
        expect(ekran.queryByTestId('durum-alani-daha')).toBeNull();
      } finally {
        (mekruhVakitKontrolEt as jest.Mock).mockReturnValue({ mekruhMu: false, aciklama: null });
      }
    });

    it('hiç uyarı yokken durum alanı çizilmez', async () => {
      gunduzSenaryosu();
      mockPagerCocuklari.ciz = true;
      const ekran = await kur(bugunuAl());
      expect(ekran.queryByTestId('durum-alani')).toBeNull();
    });

    it('vakit kartının "Kıldım" ve sayaç-bitti geri çağrıları yeniden çizimde AYNI REFERANS kalır', async () => {
      gunduzSenaryosu();
      mockPagerCocuklari.ciz = true;
      const ekran = await kur(bugunuAl());
      const ilk = mockVakitKartiProplari[mockVakitKartiProplari.length - 1] as { onTamamla?: unknown; onSayacBitti?: unknown };
      const sayi = mockVakitKartiProplari.length;
      yenidenCiz(ekran);
      expect(mockVakitKartiProplari.length).toBeGreaterThan(sayi);
      const son = mockVakitKartiProplari[mockVakitKartiProplari.length - 1] as { onTamamla?: unknown; onSayacBitti?: unknown };
      expect(son.onTamamla).toBe(ilk.onTamamla);
      expect(typeof son.onSayacBitti).toBe('function');
      expect(son.onSayacBitti).toBe(ilk.onSayacBitti);
    });

    it('vakit kartından GERİ ALMA: aynı işaretleme yolu, false yönü; geri çağrı kararlı', async () => {
      gunduzSenaryosu();
      mockPagerCocuklari.ciz = true;
      const ekran = await kur(bugunuAl());
      const son = mockVakitKartiProplari[mockVakitKartiProplari.length - 1] as {
        onGeriAl?: () => void; kayitKimligi?: string;
      };
      expect(son.kayitKimligi).toBe(`${bugunuAl()}_Öğle`);
      await act(async () => {
        son.onGeriAl?.();
        await Promise.resolve();
      });
      const { namazDurumunuDegistir } = jest.requireMock('../../store/namazSlice');
      expect(namazDurumunuDegistir).toHaveBeenCalledWith({ tarih: bugunuAl(), namazAdi: 'Öğle', tamamlandi: false });
      const sayi = mockVakitKartiProplari.length;
      yenidenCiz(ekran);
      expect(mockVakitKartiProplari.length).toBeGreaterThan(sayi);
      const sonraki = mockVakitKartiProplari[mockVakitKartiProplari.length - 1] as { onGeriAl?: unknown };
      expect(sonraki.onGeriAl).toBe(son.onGeriAl);
    });

    it('NÖBETÇİ: KERAHAT vaktinde karttan geri alma onay modalı AÇMAZ, doğrudan kaldırır; öneri yalnız iptal (false) ile çağrılır', async () => {
      const { mekruhVakitKontrolEt } = jest.requireMock('../../../domain/services/KazaHesaplayiciServisi');
      (mekruhVakitKontrolEt as jest.Mock).mockReturnValue({ mekruhMu: true, aciklama: 'gurub' });
      try {
        gunduzSenaryosu();
        mockPagerCocuklari.ciz = true;
        await kur(bugunuAl());
        mockKerahatModalProplari.length = 0;
        const son = mockVakitKartiProplari[mockVakitKartiProplari.length - 1] as { onGeriAl?: () => void };
        await act(async () => {
          son.onGeriAl?.();
          await Promise.resolve();
        });
        expect(mockKerahatModalProplari.some((p) => p.gorunur)).toBe(false);
        const { namazDurumunuDegistir } = jest.requireMock('../../store/namazSlice');
        expect(namazDurumunuDegistir).toHaveBeenCalledWith({ tarih: bugunuAl(), namazAdi: 'Öğle', tamamlandi: false });
        expect(mockKazaDegerlendir).not.toHaveBeenCalledWith(expect.objectContaining({ tamamlandi: true }));
      } finally {
        (mekruhVakitKontrolEt as jest.Mock).mockReturnValue({ mekruhMu: false, aciklama: null });
      }
    });
  });

  // ── Sade görünüm (issue #295) ─────────────────────────────────────────────
  describe('Sade görünüm seçim dalı', () => {
    const sadeAcik = (ek: Record<string, unknown> = {}) => {
      mockSadeDurumu.deger = {
        ayarlar: { aktif: true },
        yuklendi: true,
        yukleniyor: false,
        geciciCikis: false,
        hata: null,
        ...ek,
      };
    };
    const sonSade = () => mockSadeProplari[mockSadeProplari.length - 1];

    it('açıkken ana ekranın YERİNE sade görünüm çizilir (pager yok)', async () => {
      gunduzSenaryosu();
      sadeAcik();
      const ekran = await kur(bugunuAl());
      expect(ekran.getByTestId('sade-gorunum')).toBeTruthy();
      expect(mockPagerProplari.length).toBe(0);
      expect(sonSade().vakit).toBe('ogle');
      expect(sonSade().kayitHazir).toBe(true);
      expect(sonSade().tamamlandi).toBe(false);
    });

    it('"Kıldım" AYNI işaretleme yolundan geçer (aktif gün, şu anki vakit)', async () => {
      gunduzSenaryosu();
      sadeAcik();
      await kur(bugunuAl());
      await act(async () => {
        sonSade().onKildim();
        await Promise.resolve();
      });
      const { namazDurumunuDegistir } = jest.requireMock('../../store/namazSlice');
      expect(namazDurumunuDegistir).toHaveBeenCalledWith({ tarih: bugunuAl(), namazAdi: 'Öğle', tamamlandi: true });
    });

    it('KERAHAT vaktinde "Kıldım" ENGELLENMEZ ama önce onay modalı açılır', async () => {
      const { mekruhVakitKontrolEt } = jest.requireMock('../../../domain/services/KazaHesaplayiciServisi');
      (mekruhVakitKontrolEt as jest.Mock).mockReturnValue({ mekruhMu: true, aciklama: 'gurub' });
      try {
        gunduzSenaryosu();
        sadeAcik();
        await kur(bugunuAl());
        expect(sonSade().mekruhMu).toBe(true);
        await act(async () => {
          sonSade().onKildim();
          await Promise.resolve();
        });
        const { namazDurumunuDegistir } = jest.requireMock('../../store/namazSlice');
        expect(namazDurumunuDegistir).not.toHaveBeenCalled();
        expect(mockKerahatModalProplari[mockKerahatModalProplari.length - 1].gorunur).toBe(true);
      } finally {
        (mekruhVakitKontrolEt as jest.Mock).mockReturnValue({ mekruhMu: false, aciklama: null });
      }
    });

    it('ayar diskten okunmadan karar verilmez: yükleniyor gösterilir', async () => {
      gunduzSenaryosu();
      sadeAcik({ yuklendi: false, ayarlar: { aktif: false } });
      const ekran = await kur(bugunuAl());
      expect(await ekran.findByRole('progressbar')).toBeTruthy();
      expect(mockPagerProplari.length).toBe(0);
    });

    it('geçici çıkışta normal ekran + kalıcı "Sade görünüme dönün" bağlantısı (durum alanında DEĞİL)', async () => {
      gunduzSenaryosu();
      sadeAcik({ geciciCikis: true });
      // Sayfa içeriği çizilmese de bağlantı görünür: uyarılar arasında kaybolmaz.
      const ekran = await kur(bugunuAl());
      expect(ekran.queryByTestId('sade-gorunum')).toBeNull();
      expect(mockPagerProplari.length).toBeGreaterThan(0);
      fireEvent.press(ekran.getByLabelText('Sade görünüme dönün'));
      expect(dispatchMock).toHaveBeenCalledWith({ type: 'sadeGorunum/geciciCikisiBitir', payload: undefined });
    });

    it('dilim yoksa (eski kayıt/test) ana ekran BİREBİR eskisi gibi', async () => {
      gunduzSenaryosu();
      const ekran = await kur(bugunuAl());
      expect(ekran.queryByTestId('sade-gorunum')).toBeNull();
      expect(ekran.queryByLabelText('Sade görünüme dönün')).toBeNull();
      expect(mockPagerProplari.length).toBeGreaterThan(0);
    });
  });

  // ── NÖBETÇİ (D-03) — ana ekran saniyede bir yeniden ÇİZİLMEZ ──────────────
  // Geri sayım kendi küçük bileşeninde (GeriSayimMetni) yaşar; ana ekranın tamamı
  // (92 sayfalık pager, modallar, akış) yalnız gerçek bir durum değişince çizilir.
  // Ölçüm gerçek zamanlıdır (sahte zamanlayıcı CI'da asılır): ~3 sn bekle, React
  // `Profiler` ile commit sayısını say. Eski kodda ≥3 (saniyede bir) idi.
  // ── NÖBETÇİ (D-10) — ilgisiz muhafız alanı ön plan muhafızını SÖKMEZ ─────
  it('NÖBETÇİ D-10: ilgisiz muhafız alanı değişince muhafız yeniden kurulmaz; zamanlama değişince kurulur', async () => {
    gunduzSenaryosu();
    const state = stateOlustur(bugunuAl(), { muhafizAktif: true });
    const durumuKur = (st: unknown) =>
      (useAppSelector as unknown as jest.Mock).mockImplementation(
        (selector: (s: unknown) => unknown) => selector(st)
      );
    durumuKur(state);
    const { AnaSayfa } = require('../AnaSayfa');
    const ekran = render(<AnaSayfa />);
    await waitFor(() => expect(mockMuhafizBaslat).toHaveBeenCalledTimes(1));

    // Matrisi etkilemeyen alan (rıza kaydı): eskiden JSON anahtarı değişip muhafız sökülürdü.
    durumuKur({ ...state, muhafiz: { ...state.muhafiz, sesliOnayi: true } });
    ekran.rerender(<AnaSayfa />);
    await act(async () => { await Promise.resolve(); });
    expect(mockMuhafizBaslat).toHaveBeenCalledTimes(1);

    // Motoru besleyen alan (eşik) değişince yeni matrisle yeniden kurulur.
    durumuKur({
      ...state,
      muhafiz: { ...state.muhafiz, sesliOnayi: true, esikler: { seviye1: 50, seviye2: 25, seviye3: 10, seviye4: 3 } },
    });
    ekran.rerender(<AnaSayfa />);
    await waitFor(() => expect(mockMuhafizBaslat).toHaveBeenCalledTimes(2));
  });

  it('NÖBETÇİ: başka sekmedeyken kutlama penceresi AÇILMAZ, ana ekrana dönünce açılır', async () => {
    gunduzSenaryosu();
    (ilkKutlamaSelector as unknown as jest.Mock).mockReturnValue({ tip: 'rozet_kazanildi' });
    const odak = jest.spyOn(dongu, 'useEkranOdakta').mockReturnValue(false);
    try {
      const ekran = await kur(bugunuAl());
      expect(mockKutlamaGorunur.at(-1)).toBe(false);
      odak.mockReturnValue(true);
      yenidenCiz(ekran);
      expect(mockKutlamaGorunur.at(-1)).toBe(true);
    } finally {
      odak.mockRestore();
      (ilkKutlamaSelector as unknown as jest.Mock).mockReturnValue(null);
    }
  });

  it('NÖBETÇİ D-03: ana ekran ~3 sn boyunca saniyelik YENİDEN ÇİZİLMEZ', async () => {
    gunduzSenaryosu();
    mockPagerCocuklari.ciz = true;
    const state = stateOlustur(bugunuAl(), { muhafizAktif: true });
    (useAppSelector as unknown as jest.Mock).mockImplementation(
      (selector: (s: typeof state) => unknown) => selector(state)
    );
    const { AnaSayfa } = require('../AnaSayfa');
    const commitler: string[] = [];
    render(
      <React.Profiler id="ana" onRender={(_id, evre) => { commitler.push(evre); }}>
        <AnaSayfa />
      </React.Profiler>
    );
    await act(async () => { await Promise.resolve(); });
    const yerlesik = commitler.length;
    // act sonunda güncellemeler TEK commit'e toplanır; saniyelik çizimi saklamasın diye
    // bekleyiş 200 ms'lik dilimlere bölünür (her dilim kendi commit'ini yapar).
    for (let i = 0; i < 16; i++) {
      await act(async () => { await new Promise((r) => setTimeout(r, 200)); });
    }
    const ek = commitler.length - yerlesik;
    // 0 değil ≤1: pencere bir dakika sınırını kesebilir — kerahat effect'i dakikada bir
    // çizdirir (nafile satırlarının tazelenme kaynağı). Sıkılaştırma, flaky olur.
    expect(ek).toBeLessThanOrEqual(1);
  }, 15000);
});
