/**
 * MuhafizAyarlariSayfasi (Faz 2 — vakit-merkezli ekran) render + etkileşim testleri.
 *
 * Gerçek timer'lardan kaçınmak için jest.useFakeTimers kullanılır (AGENTS.md test
 * konvansiyonu: ağır sayfa testlerinde gerçek timer'a girme).
 */
import React from 'react';
import { render, fireEvent, act } from '@testing-library/react-native';
import { useNavigation } from '@react-navigation/native';
import { useAppDispatch, useAppSelector, useAppStore } from '../../store/hooks';
import { useRenkler } from '../../../core/theme';
import { useFeedback } from '../../../core/feedback';
import {
  matrisiGuncelle,
  muhafizAyarlariniGuncelle,
  ozelMatrisYedegiGuncelle,
  ozelYogunluguGeriYukle,
} from '../../store/muhafizSlice';
import { eskidenMatriseGoc } from '../../../core/muhafiz/muhafizGoc';
import type { MuhafizMatrisi, UyariKanallari } from '../../../core/muhafiz/matrisTipleri';

// `useRoute` + `useFocusEffect` ZORUNLU: sayfa arama vurgusu için
// `useVurguKurulumu`/`AyarCapasi` kullanıyor. Eksik bırakılırsa ikisi de
// undefined olur ve sayfa render'da çöker (AGENTS.md'de kayıtlı tuzak).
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
jest.mock('../../hooks/useKonumMetni', () => ({ useKonumMetni: () => 'İstanbul' }));
jest.mock('../../hooks/useDonanimGeriTusu', () => ({ useDonanimGeriTusu: jest.fn() }));
// Geri tuşu geri çağrısını testte tetikleyebilmek için mock'a erişim
const { useDonanimGeriTusu } = require('../../hooks/useDonanimGeriTusu');
jest.mock('@expo/vector-icons/FontAwesome5', () => {
  const { Text } = require('react-native');
  return (props: { name: string }) => <Text>{props.name}</Text>;
});
jest.mock('@expo/vector-icons', () => {
  const { Text } = require('react-native');
  return { FontAwesome5: (props: { name: string }) => <Text>{props.name}</Text> };
});
// Native sesli-anons köprüsü (Faz 4/5). Gerçek modül `requireNativeModule` çağırır
// → jest ortamında yoktur. `trDestekleniyorMu` cevabı testten testte değişebilsin
// diye mutable bir kutu üzerinden okunur.
const ttsDurumu: { destekli: boolean; hataVer: boolean } = { destekli: true, hataVer: false };
const mockPlanlaAnons = jest.fn();
// Sistem ses secicisi: testte gercek Activity yok → secim sonucu kutudan okunur.
const sesSecimi: { sonuc: { uri: string; ad: string } | null } = { sonuc: null };
const mockSesSec = jest.fn(() => Promise.resolve(sesSecimi.sonuc));
// PLATFORM YETENEKLERI — bu suite ANDROID davranışını ölçer.
//
// Jest'in varsayılan `Platform.OS` değeri bu repoda **'ios'**
// (`preset: "react-native"` → `haste.defaultPlatform: 'ios'`) → hook
// mock'lanmazsa ekran iOS yetenekleriyle çizilir (titreşim anahtarı ve ses
// seçimi gizli, anons metni salt okunur) ve aşağıdaki Android testleri ölçmek
// istedikleri şeyi ölçemez. iOS tarafının kendi nöbetçisi:
// `MuhafizAyarlariSayfasi.ios.test.tsx`.
jest.mock('../../hooks/usePlatformYetenekleri', () => {
  const { ANDROID_YETENEKLERI } = jest.requireActual(
    '../../../core/muhafiz/ios/platformYetenekleri'
  );
  return { usePlatformYetenekleri: () => ANDROID_YETENEKLERI };
});

// TTS DESTEK HOOK'U — ekran testi "TTS durumu X iken ne çizilir"i ölçer.
//
// Hook'un kendisi ANDROID'e özgüdür: iOS'ta sesli anons TTS ile değil ön-kayıtlı
// ses klibiyle çalıştığı için `useTurkceTtsDestegi` orada `null` döner (uyarı
// yok). Bu repoda jest'in varsayılan `Platform.OS` değeri **'ios'** olduğundan
// (`preset: "react-native"` → `haste.defaultPlatform: 'ios'`) hook mock'lanmazsa
// aşağıdaki uyarı testleri ölçmek istedikleri şeyi ölçemezdi.
//
// Platform'u global mock'lamak BU DOSYADA olmaz: ekran gerçek RN bileşenleriyle
// render ediliyor ve `react-native/Libraries/Utilities/Platform`ı değiştirmek
// RN'in iç modüllerini düşürüyor (denendi, suite tümden kırıldı). Doğru katman
// hook'un kendisi. Hook'un platform davranışı: `useTurkceTtsDestegi.test.ts`.
jest.mock('../../hooks/useTurkceTtsDestegi', () => ({
  useTurkceTtsDestegi: () => (ttsDurumu.hataVer ? null : ttsDurumu.destekli),
}));

jest.mock('../../../../modules/expo-countdown-notification/src', () => ({
  planlaAnons: (...args: unknown[]) => mockPlanlaAnons(...args),
  iptalEtAnons: jest.fn(),
  iptalEtTumAnonslar: jest.fn(),
  sesSec: (...args: unknown[]) => mockSesSec(...(args as [])),
  sesiOnizle: jest.fn(),
  onizlemeyiDurdur: jest.fn(),
  trDestekleniyorMu: () =>
    ttsDurumu.hataVer ? Promise.reject(new Error('native yok')) : Promise.resolve(ttsDurumu.destekli),
}));
// Önizleme bildirim sesi (uygulama içi, expo-audio). Gerçek ses çalmasın; yalnız
// hangi modda çağrıldığı ölçülebilsin.
const mockBildirimSesiniCal = jest.fn().mockResolvedValue(undefined);
jest.mock('../../../domain/services/OnizlemeSesServisi', () => ({
  OnizlemeSesServisi: {
    bildirimSesiniCal: (...args: unknown[]) => mockBildirimSesiniCal(...args),
    // Gercekte sesin bitisini yoklar (ust sinirli); testte aninda cozulur —
    // olculen sey SIRA, bekleme suresi degil.
    bitisiniBekle: jest.fn().mockResolvedValue(undefined),
    temizle: jest.fn(),
  },
}));

// Ayar değişikliğinden sonra bildirimler GERÇEKTEN yeniden planlanır (kanal id'si
// seçilen sesin fonksiyonu). Testte native/notifee yolu yerine çağrı ölçülür.
const mockMuhafizPlanla = jest.fn().mockResolvedValue(undefined);
jest.mock('../../../domain/services/ArkaplanMuhafizServisi', () => ({
  ArkaplanMuhafizServisi: {
    getInstance: () => ({ yapilandirVePlanla: (...args: unknown[]) => mockMuhafizPlanla(...args) }),
  },
}));
const mockSayacPlanla = jest.fn().mockResolvedValue(undefined);
jest.mock('../../../domain/services/VakitSayacBildirimServisi', () => ({
  VakitSayacBildirimServisi: {
    getInstance: () => ({ yapilandirVePlanla: (...args: unknown[]) => mockSayacPlanla(...args) }),
  },
}));
// Faz 0: eşik tavanı o günün GERÇEK vakit penceresinden gelir. Testte konum/vakit
// hesabı yoktur → varsayılan `null` (yapılandırılmamış servis) ile eski davranış
// (tavan 120, uyarı yok) korunur; pencere gereken testler kutuyu doldurur.
const vakitKutusu: { vakitler: Record<string, Date> | null } = { vakitler: null };
jest.mock('../../../domain/services/NamazVaktiHesaplayiciServisi', () => ({
  NamazVaktiHesaplayiciServisi: {
    getInstance: () => ({ getGunlukVakitler: () => vakitKutusu.vakitler }),
  },
}));


// BİLDİRİM SINIRI REHBERİ (issue #298). Varsayılan: defter HAZIR DEĞİL (kart
// çizilmez, simülasyon hiçbir şeyi engellemez) → diğer testler etkilenmez.
// Rehber testleri kutuya GERÇEK çekirdekten kurulmuş bir bütçe koyar.
const mockButceKutusu: { deger: unknown } = { deger: null };
jest.mock('../../hooks/useBildirimButcesi', () => {
  const gercek = jest.requireActual('../../hooks/useBildirimButcesi');
  return {
    ...gercek,
    useBildirimButcesi: () => mockButceKutusu.deger ?? gercek.butceNesnesiOlustur('ios', null, null),
  };
});

jest.mock('../../store/muhafizSlice', () => {
  const gercek = jest.requireActual('../../store/muhafizSlice');
  return {
    HATIRLATMA_PRESETLERI: gercek.HATIRLATMA_PRESETLERI,
    matrisiGuncelle: jest.fn((arg) => ({ type: 'muhafiz/matris', payload: arg })),
    muhafizAyarlariniGuncelle: jest.fn((arg) => ({ type: 'muhafiz/ayar', payload: arg })),
    ozelMatrisYedegiGuncelle: jest.fn((arg) => ({ type: 'muhafiz/ozelYedek', payload: arg })),
    ozelYogunluguGeriYukle: jest.fn(() => ({ type: 'muhafiz/ozelGeriYukle' })),
  };
});

// TEK RIZA (Dalga 3): sesli/alarm onayı ORTAK kayda yazılır (muhafızın alanına değil).
jest.mock('../../store/hatirlatmaRizaSlice', () => ({
  hatirlatmaRizalariniYukle: jest.fn(() => ({ type: 'riza/yukle' })),
  hatirlatmaRizasiVer: jest.fn((d: unknown) => ({ type: 'riza/ver', payload: d })),
}));
const { hatirlatmaRizasiVer: rizaVerMock } = jest.requireMock('../../store/hatirlatmaRizaSlice');
// "Geri al" bandı (Dalga 3): kendi ayarından hazır düzeye geçiş onay modalı değil, banttır.
const mockGeriAlBandi = jest.fn();
jest.mock('../../components/ortak/GeriAlBandi', () => ({
  ...jest.requireActual('../../components/ortak/GeriAlBandi'),
  geriAlBandiGoster: (...a: unknown[]) => mockGeriAlBandi(...a),
}));

const mockRenkler = {
  arkaplan: '#ffffff',
  kartArkaplan: '#f0f0f0',
  birincil: '#4CAF50',
  metin: '#333333',
  metinIkincil: '#666666',
  sinir: '#cccccc',
  hata: '#F44336',
  bilgi: '#2196F3',
  basarili: '#4CAF50',
  uyari: '#FFC107',
};

/** Kullanicinin sistem seciciden sectigi ornek ses. */
const OZEL_SES = 'content://media/internal/audio/media/42';

const NORMAL_ESIKLER = { seviye1: 45, seviye2: 25, seviye3: 10, seviye4: 3 };
const NORMAL_SIKLIKLAR = { seviye1: 20, seviye2: 10, seviye3: 5, seviye4: 2 };

const varsayilanMatris = (): MuhafizMatrisi =>
  eskidenMatriseGoc({ esikler: NORMAL_ESIKLER, sikliklar: NORMAL_SIKLIKLAR });

describe('MuhafizAyarlariSayfasi', () => {
  const dispatchMock = jest.fn();

  const stateOlustur = (ustyaz: Record<string, unknown> = {}) => ({
    muhafiz: {
      aktif: true,
      yogunluk: 'normal',
      gelismisMod: false,
      esikler: NORMAL_ESIKLER,
      sikliklar: NORMAL_SIKLIKLAR,
      matris: varsayilanMatris(),
      ...ustyaz,
    },
    konum: {
      konumModu: 'manuel',
      sonGpsGuncellemesi: null,
      akilliTakipAktif: false,
      koordinatlar: { lat: 41.0082, lng: 28.9784 },
    },
    vakitSayac: { ayarlar: { aktif: true, sayacBaslangicSeviyesi: 1 } },
  });

  /**
   * Ekranı kurar ve `useTurkceTtsDestegi`'nin asenkron sorgusunu act içinde
   * boşaltır — aksi halde promise test bittikten sonra çözülüp "not wrapped in
   * act(...)" uyarısı üretir (davranış doğru olsa bile gürültü/kırılganlık).
   */
  const kur = async (ustyaz: Record<string, unknown> = {}) => {
    (useAppSelector as unknown as jest.Mock).mockImplementation(
      (selector: (state: ReturnType<typeof stateOlustur>) => unknown) => selector(stateOlustur(ustyaz))
    );
    const { MuhafizAyarlariSayfasi } = require('../MuhafizAyarlariSayfasi');
    const sonuc = render(<MuhafizAyarlariSayfasi />);
    await act(async () => { await Promise.resolve(); });
    // Sade tasarım (Dalga 3): vakit kartları "Kendim ayarlayayım" katındadır ve kapalı
    // başlar. Bu suite vakit/adım davranışını ölçer → kat açılır (açık değilse).
    const kat = sonuc.queryByTestId('kendim-ayarlayayim');
    if (kat && kat.props.accessibilityState?.expanded === false) fireEvent.press(kat);
    return sonuc;
  };

  beforeEach(() => {
    jest.clearAllMocks();
    jest.useFakeTimers();
    ttsDurumu.destekli = true;
    ttsDurumu.hataVer = false;
    vakitKutusu.vakitler = null;
    (useNavigation as jest.Mock).mockReturnValue({ navigate: jest.fn() });
    (useRenkler as jest.Mock).mockReturnValue(mockRenkler);
    (useFeedback as jest.Mock).mockReturnValue({
      butonTiklandiFeedback: jest.fn().mockResolvedValue(undefined),
    });
    (useAppDispatch as unknown as jest.Mock).mockReturnValue(dispatchMock);
    (useAppStore as unknown as jest.Mock).mockReturnValue({ getState: () => (useAppSelector as jest.Mock)((s: unknown) => s) });
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  // ── Katman 1 ──────────────────────────────────────────────────────────────
  it('5 vakit satırını dinamik özetiyle listeler', async () => {
    const { getByText, getAllByText, getAllByLabelText } = await kur();
    expect(getByText('Sabah')).toBeTruthy();
    expect(getByText('Öğle')).toBeTruthy();
    expect(getByText('İkindi')).toBeTruthy();
    expect(getByText('Akşam')).toBeTruthy();
    expect(getByText('Yatsı')).toBeTruthy();
    // Göç varsayılanı: yalnız bildirim kanalı açık, en erken eşik 45. Kanal ikon çipiyle
    // görünür; tam cümle satırın erişilebilirlik etiketindedir (`·` ayraçlı metin yok).
    expect(getAllByText('45 dk kala başlar')).toHaveLength(5);
    expect(getAllByLabelText(/vakti hatırlatma ayarları\. 45 dk kala başlar: bildirim$/)).toHaveLength(5);
  });

  it('muhafız kapalıyken düzey "Kapalı" seçilidir ve vakit listesi gösterilmez', async () => {
    const { queryByText, getByLabelText, queryByTestId } = await kur({ aktif: false });
    expect(getByLabelText(/^Kapalı\./).props.accessibilityState).toMatchObject({ selected: true });
    expect(queryByTestId('kendim-ayarlayayim')).toBeNull();
    expect(queryByText('İkindi')).toBeNull();
  });

  it('"Kendim ayarlayayım" katı kapalı başlar (hazır düzeyde), dokununca vakitler görünür', async () => {
    (useAppSelector as unknown as jest.Mock).mockImplementation(
      (selector: (state: ReturnType<typeof stateOlustur>) => unknown) => selector(stateOlustur())
    );
    const { MuhafizAyarlariSayfasi } = require('../MuhafizAyarlariSayfasi');
    const ekran = render(<MuhafizAyarlariSayfasi />);
    await act(async () => { await Promise.resolve(); });
    // Kapalıyken orta katman ("Vakit vakit" düzey listesi) görünür, vakit kartları değil.
    expect(ekran.getByTestId('vakit-duzey-listesi')).toBeTruthy();
    expect(ekran.queryByText('Tüm vakitlere uygula')).toBeNull();
    expect(ekran.getByText('Her vakti ayrı ayarlayın')).toBeTruthy();
    fireEvent.press(ekran.getByTestId('kendim-ayarlayayim'));
    expect(ekran.queryByTestId('vakit-duzey-listesi')).toBeNull();
    expect(ekran.getByText('İkindi')).toBeTruthy();
  });

  it('düzeyi "Kapalı"ya almak muhafızı kapatır ve planı tazeler', async () => {
    const { getByLabelText } = await kur();
    fireEvent.press(getByLabelText(/^Kapalı\./));
    expect(muhafizAyarlariniGuncelle).toHaveBeenCalledWith({ aktif: false });
    act(() => { jest.advanceTimersByTime(1300); });
    expect(mockMuhafizPlanla).toHaveBeenCalled();
  });

  it('vakit kapalıysa (tüm adımlar kapalı) özet "Kapalı" olur', async () => {
    const matris = varsayilanMatris();
    matris.ogle.seviyeler.forEach((s) => { s.kanallar = {}; });
    const { getAllByText } = await kur({ matris });
    // Biri düzey seçicinin "Kapalı" kartı, biri öğle vaktinin özeti.
    expect(getAllByText('Kapalı')).toHaveLength(2);
  });

  // ── Katman 2 ──────────────────────────────────────────────────────────────
  it('vakte dokununca 4 hatırlatma (numara + ton) ve "Tüm vakitlere uygula" açılır', async () => {
    const { getByText, queryByText, getByLabelText } = await kur();
    expect(queryByText(/^1\. hatırlatma/)).toBeNull();

    fireEvent.press(getByText('İkindi'));

    // Issue #274: başlık KRONOLOJİK numara, ton yanında.
    expect(getByLabelText(/^1\. hatırlatma, Nazik/)).toBeTruthy();
    expect(getByLabelText(/^2\. hatırlatma, Uyarı/)).toBeTruthy();
    expect(getByLabelText(/^3\. hatırlatma, Sert/)).toBeTruthy();
    expect(getByLabelText(/^4\. hatırlatma, Acil/)).toBeTruthy();
    // Persona çalışması 2026-10-19: ton ADI ekranda yazılmaz (jargon) — yalnız ekran
    // okuyucu etiketinde (renk/ikonun karşılığı) kalır.
    expect(queryByText(/Nazik|Sert$|· Acil|· Uyarı/)).toBeNull();
    expect(getByText('Tüm vakitlere uygula')).toBeTruthy();
    // Adım satırının başlığı ZAMANDIR; kanallar ikon çipi, tam cümle etikette.
    expect(getByText('45 dk kala')).toBeTruthy();
    expect(getByLabelText(/^1\. hatırlatma, Nazik — düzenleyin\. 45 dk kala: bildirim \(Uygulama sesi\)/)).toBeTruthy();
    // Sıra numarası ekranda yazılmaz (ray anlatır), yalnız etikette.
    expect(queryByText(/^1\. hatırlatma/)).toBeNull();
  });

  it('"Tüm vakitlere uygula" önce onay ister, onaylanınca matrisi kopyalar', async () => {
    const matris = varsayilanMatris();
    matris.ikindi.seviyeler[0].esikDk = 90;
    const { getByText, getByLabelText } = await kur({ matris });

    fireEvent.press(getByText('İkindi'));
    fireEvent.press(getByText('Tüm vakitlere uygula'));

    // Onay modalı — vakit adı ipucu (yer tutucu jargonu YOK)
    expect(getByText(/vakit adını elle yazdıysanız/)).toBeTruthy();
    expect(matrisiGuncelle).not.toHaveBeenCalled();

    fireEvent.press(getByLabelText('Tümüne uygula'));

    expect(matrisiGuncelle).toHaveBeenCalledTimes(1);
    const yeni: MuhafizMatrisi = (matrisiGuncelle as unknown as jest.Mock).mock.calls[0][0];
    for (const v of ['imsak', 'ogle', 'ikindi', 'aksam', 'yatsi'] as const) {
      expect(yeni[v].seviyeler[0].esikDk).toBe(90);
    }
  });

  // ── Katman 3 ──────────────────────────────────────────────────────────────
  it('adıma dokununca detay modalı NE ZAMAN / NASIL (iki anahtar) / Gelişmiş ile açılır', async () => {
    const { getByText, getByLabelText, getByTestId, queryByText } = await kur();
    fireEvent.press(getByText('Öğle'));
    fireEvent.press(getByLabelText(/1\. hatırlatma, Nazik — düzenleyin/));

    expect(getByText('KAÇ DK KALA')).toBeTruthy();
    expect(getByText('NASIL')).toBeTruthy();
    // Birleşik modül: dört kart yerine iki BAĞIMSIZ anahtar; ses satırı bildirimin altında.
    expect(getByTestId('adim-bildirim-anahtari')).toBeTruthy();
    expect(getByTestId('adim-sesli-anahtari')).toBeTruthy();
    expect(getByLabelText(/^Bildirim sesi:/)).toBeTruthy();
    expect(getByTestId('adim-gelismis')).toBeTruthy();
    expect(queryByText('NASIL UYARSIN')).toBeNull();
  });

  it('eşik stepper sınırları komşu seviyeye göre kısıtlanır (spec 4.2)', async () => {
    const { getByText, getByLabelText } = await kur();
    fireEvent.press(getByText('Öğle'));
    fireEvent.press(getByLabelText(/1\. hatırlatma, Nazik — düzenleyin/));
    // nazik=45, komşusu uyari=25 → min 26, max 120
    expect(getByText('26–120 dk arası seçebilirsiniz')).toBeTruthy();
  });

  it('eşik değişince matris yazılır ve yoğunluk "ozel" olur', async () => {
    const { getByText, getByLabelText } = await kur();
    fireEvent.press(getByText('Öğle'));
    fireEvent.press(getByLabelText(/1\. hatırlatma, Nazik — düzenleyin/));
    fireEvent.press(getByLabelText('Kaç dk kala artır'));

    expect(matrisiGuncelle).toHaveBeenCalledTimes(1);
    const yeni: MuhafizMatrisi = (matrisiGuncelle as unknown as jest.Mock).mock.calls[0][0];
    expect(yeni.ogle.seviyeler[0].esikDk).toBe(50);
    // Diğer vakitler etkilenmez
    expect(yeni.ikindi.seviyeler[0].esikDk).toBe(45);
    expect(muhafizAyarlariniGuncelle).toHaveBeenCalledWith({ yogunluk: 'ozel' });
    // 'ozel'e yeni geçiş: en son özel hâli yedeklenir (preset'e geçilse bile kaybolmasın diye)
    expect(ozelMatrisYedegiGuncelle).toHaveBeenCalledWith(yeni);
  });

  it('kanal değişikliği yoğunluğu "ozel" YAPMAZ (zamanlama ekseni değil)', async () => {
    const { getByText, getByLabelText, getByTestId } = await kur({ sesliOnayi: true });
    fireEvent.press(getByText('Öğle'));
    fireEvent.press(getByLabelText(/1\. hatırlatma, Nazik — düzenleyin/));
    fireEvent(getByTestId('adim-sesli-anahtari'), 'valueChange', true);

    expect(matrisiGuncelle).toHaveBeenCalledTimes(1);
    const yeni: MuhafizMatrisi = (matrisiGuncelle as unknown as jest.Mock).mock.calls[0][0];
    expect(yeni.ogle.seviyeler[0].kanallar).toEqual({ bildirim: true, sesli: true });
    expect(muhafizAyarlariniGuncelle).not.toHaveBeenCalled();
    // ...ama yedeklenir: preset yoğunluğunda yapılan kanal/ses değişikliği de kullanıcı
    // emeğidir; yedeklenmezse sonraki preset dokunuşu onu UYARISIZ siler ve "Özel"
    // seçeneği görünmediği için geri dönüş kalmaz.
    expect(ozelMatrisYedegiGuncelle).toHaveBeenCalledWith(yeni);
  });

  it('BİRLEŞİK MODÜL: adımda sesli okuma İLK kez açılırken muhafızın rızası sorulur; onay adımla BİRLİKTE yazılır', async () => {
    const { getByText, getByLabelText, getByTestId, queryByText } = await kur();
    fireEvent.press(getByText('Öğle'));
    fireEvent.press(getByLabelText(/1\. hatırlatma, Nazik — düzenleyin/));
    fireEvent(getByTestId('adim-sesli-anahtari'), 'valueChange', true);
    // Rıza yokken hiçbir şey yazılmaz; "Sesli olmadan" da yazmaz.
    expect(getByText('Sesli okuma açılsın mı?')).toBeTruthy();
    expect(matrisiGuncelle).not.toHaveBeenCalled();
    fireEvent.press(getByLabelText('Sesli olmadan uygula'));
    expect(queryByText('Sesli okuma açılsın mı?')).toBeNull();
    expect(matrisiGuncelle).not.toHaveBeenCalled();

    fireEvent(getByTestId('adim-sesli-anahtari'), 'valueChange', true);
    fireEvent.press(getByLabelText('Sesli okumayı açın'));
    expect(rizaVerMock).toHaveBeenCalledWith({ sesliOnayi: true });
    expect(muhafizAyarlariniGuncelle).not.toHaveBeenCalledWith(expect.objectContaining({ sesliOnayi: true }));
    const yeni: MuhafizMatrisi = (matrisiGuncelle as unknown as jest.Mock).mock.calls[0][0];
    expect(yeni.ogle.seviyeler[0].kanallar).toEqual({ bildirim: true, sesli: true });
  });

  it('BİRLEŞİK MODÜL: "Hatırlatma ekleyin" yeni adımın detayını açar', async () => {
    const { getByText, getByLabelText, getByTestId } = await kur();
    fireEvent.press(getByText('Öğle'));
    fireEvent.press(getByLabelText('Öğle vaktine hatırlatma ekleyin'));
    expect(matrisiGuncelle).toHaveBeenCalledTimes(1);
    expect(getByTestId('adim-bildirim-anahtari')).toBeTruthy();
  });

  // ── Adım aç/kapa anahtarı (Katman 2) ──────────────────────────────────────
  it('adım anahtarını kapatınca o adım sessize alınır', async () => {
    const { getByText, getByLabelText } = await kur();
    fireEvent.press(getByText('Öğle'));

    fireEvent(getByLabelText('1. hatırlatma — açın veya kapatın'), 'valueChange', false);

    const yeni: MuhafizMatrisi = (matrisiGuncelle as unknown as jest.Mock).mock.calls[0][0];
    expect(yeni.ogle.seviyeler[0].kanallar).toEqual({});
    // Diğer vakitler ve adımlar etkilenmez
    expect(yeni.ogle.seviyeler[1].kanallar).toEqual({ bildirim: true });
    expect(yeni.ikindi.seviyeler[0].kanallar).toEqual({ bildirim: true });
  });

  /**
   * Özelliğin varlık sebebi: "ikisi + özel ses + anons metni" ile kurulmuş bir
   * adımı kapatıp açmak kullanıcının kurduğunu YOK ETMEMELİ. Kapatma modu
   * `oncekiKanallar`'a alır, açma geri koyar.
   */
  it('kapatılıp açılan adım eski moduna geri döner', async () => {
    const matris = varsayilanMatris();
    matris.ogle.seviyeler[0].kanallar = { bildirim: true, sesli: true };
    matris.ogle.seviyeler[0].anonsMetni = 'Kendi metnim';
    const { getByText, getByLabelText } = await kur({ matris });
    fireEvent.press(getByText('Öğle'));

    fireEvent(getByLabelText('1. hatırlatma — açın veya kapatın'), 'valueChange', false);
    const kapali: MuhafizMatrisi = (matrisiGuncelle as unknown as jest.Mock).mock.calls[0][0];
    expect(kapali.ogle.seviyeler[0].kanallar).toEqual({});
    expect(kapali.ogle.seviyeler[0].oncekiKanallar).toEqual({ bildirim: true, sesli: true });

    // Kapalı matrisle yeniden kur (store güncellenmiş gibi) ve anahtarı geri aç
    (matrisiGuncelle as unknown as jest.Mock).mockClear();
    const ikinci = await kur({ matris: kapali });
    fireEvent.press(ikinci.getByText('Öğle'));
    fireEvent(
      ikinci.getByLabelText('1. hatırlatma — açın veya kapatın'),
      'valueChange',
      true
    );

    const acik: MuhafizMatrisi = (matrisiGuncelle as unknown as jest.Mock).mock.calls[0][0];
    expect(acik.ogle.seviyeler[0].kanallar).toEqual({ bildirim: true, sesli: true });
    expect(acik.ogle.seviyeler[0].oncekiKanallar).toBeUndefined();
    expect(acik.ogle.seviyeler[0].anonsMetni).toBe('Kendi metnim');
  });

  /**
   * Modaldan "Kapalı" seçmek, anahtarı kapatmakla AYNI eylemdir. Ayrışırsa
   * modaldan susturan kullanıcının kanal hafızası yazılmaz ve adımı anahtarla geri
   * açtığında kurduğu küme yerine yalnız bildirime düşer — aynı görünür eylem iki
   * yoldan farklı sonuç verir.
   */
  it('son açık kanal modalda da kapatılabilir: önce onay, onaylanınca adım kapanır (kanal hafızasıyla)', async () => {
    const { getByText, getByLabelText, getByTestId, queryByText } = await kur();
    fireEvent.press(getByText('Öğle'));
    fireEvent.press(getByLabelText(/1\. hatırlatma, Nazik — düzenleyin/));

    // Anahtar devre dışı DEĞİL (görsel inceleme 2026-10) ve açıklama cümlesi yok.
    expect(getByTestId('adim-bildirim-anahtari').props.disabled).toBeFalsy();
    expect(queryByText('Kapatmak için listedeki anahtarı kullanın.')).toBeNull();
    fireEvent(getByTestId('adim-bildirim-anahtari'), 'valueChange', false);
    expect(getByText('Bu hatırlatma kapansın mı?')).toBeTruthy();
    fireEvent.press(getByLabelText('Kapatın'));
    const yeni: MuhafizMatrisi = (matrisiGuncelle as unknown as jest.Mock).mock.calls.at(-1)[0];
    expect(yeni.ogle.seviyeler[0].kanallar).toEqual({});
    expect(yeni.ogle.seviyeler[0].oncekiKanallar).toEqual({ bildirim: true });
  });

  // ── Titreşim kanalı (Faz 6) ───────────────────────────────────────────────
  /**
   * Titreşim, bildirim/sesli ile AYNI EKSENDE DEĞİLDİR: dördü birbirinin yerine
   * geçen çipler, titreşim ise bağımsız bir anahtardır. Çip yapılsaydı "bildirim
   * + titreşim" gibi bileşimler için çip sayısı ikiye katlanırdı (spec'in
   * `UyariModu` enum'unu kümeye çevirme gerekçesinin aynısı).
   */
  it('titreşim anahtarı kanalı açar, seçili çipi BOZMAZ', async () => {
    const { getByText, getByLabelText } = await kur();
    fireEvent.press(getByText('Öğle'));
    fireEvent.press(getByLabelText(/1\. hatırlatma, Nazik — düzenleyin/));

    fireEvent(getByLabelText('Titreşim'), 'valueChange', true);

    const yeni: MuhafizMatrisi = (matrisiGuncelle as unknown as jest.Mock).mock.calls[0][0];
    expect(yeni.ogle.seviyeler[0].kanallar).toEqual({ bildirim: true, titresim: true });
    // Zamanlama ekseni değişmedi → yoğunluk 'ozel' olmaz (spec 4.1).
    expect(muhafizAyarlariniGuncelle).not.toHaveBeenCalled();
  });

  it('sesli okumayı açmak AÇIK titreşimi korur (bağımsız eksen)', async () => {
    const matris = varsayilanMatris();
    matris.ogle.seviyeler[0].kanallar = { bildirim: true, titresim: true };
    const { getByText, getByLabelText, getByTestId } = await kur({ matris, sesliOnayi: true });
    fireEvent.press(getByText('Öğle'));
    fireEvent.press(getByLabelText(/1\. hatırlatma, Nazik — düzenleyin/));

    fireEvent(getByTestId('adim-sesli-anahtari'), 'valueChange', true);

    const yeni: MuhafizMatrisi = (matrisiGuncelle as unknown as jest.Mock).mock.calls[0][0];
    expect(yeni.ogle.seviyeler[0].kanallar).toEqual({
      bildirim: true,
      sesli: true,
      titresim: true,
    });
  });

  it('bildirim kapanınca titreşim de düşer (titreşim bildirimin alt özelliği)', async () => {
    const matris = varsayilanMatris();
    matris.ogle.seviyeler[0].kanallar = { bildirim: true, sesli: true, titresim: true };
    matris.ogle.seviyeler[0].anonsMetni = '{vakit} vakti çıkıyor, son {süre} dakika.';
    const { getByText, getByLabelText, getByTestId } = await kur({ matris });
    fireEvent.press(getByText('Öğle'));
    fireEvent.press(getByLabelText(/1\. hatırlatma, Nazik — düzenleyin/));

    fireEvent(getByTestId('adim-bildirim-anahtari'), 'valueChange', false);

    const yeni: MuhafizMatrisi = (matrisiGuncelle as unknown as jest.Mock).mock.calls[0][0];
    expect(yeni.ogle.seviyeler[0].kanallar).toEqual({ sesli: true });
  });

  it('modaldan "Açın" hafızadaki kanalları geri getirir, bayat hafıza temizlenir', async () => {
    const matris = varsayilanMatris();
    matris.ogle.seviyeler[0] = {
      ...matris.ogle.seviyeler[0],
      kanallar: {},
      oncekiKanallar: { bildirim: true, sesli: true },
    };
    const { getByText, getByLabelText, getByTestId } = await kur({ matris });
    fireEvent.press(getByText('Öğle'));
    fireEvent.press(getByLabelText(/1\. hatırlatma, Nazik — düzenleyin/));

    fireEvent.press(getByTestId('adim-ac-dugmesi'));

    const yeni: MuhafizMatrisi = (matrisiGuncelle as unknown as jest.Mock).mock.calls[0][0];
    expect(yeni.ogle.seviyeler[0].kanallar).toEqual({ bildirim: true, sesli: true });
    expect(yeni.ogle.seviyeler[0].oncekiKanallar).toBeUndefined();
    // Muhafızda boş metin SESSİZDİR → geri açılan sesli adımın kutusu şablonla dolar.
    expect(yeni.ogle.seviyeler[0].anonsMetni).toContain('{vakit}');
  });

  it('adım anahtarı yoğunluğu "ozel" YAPMAZ ama yedeklenir ve plan tazelenir', async () => {
    const { getByText, getByLabelText } = await kur();
    fireEvent.press(getByText('Öğle'));

    fireEvent(getByLabelText('1. hatırlatma — açın veya kapatın'), 'valueChange', false);

    const yeni: MuhafizMatrisi = (matrisiGuncelle as unknown as jest.Mock).mock.calls[0][0];
    // Mod zamanlama ekseni değil (spec 4.1)
    expect(muhafizAyarlariniGuncelle).not.toHaveBeenCalled();
    // Ama kullanıcı emeğidir → yedeklenir
    expect(ozelMatrisYedegiGuncelle).toHaveBeenCalledWith(yeni);
    // ...ve O GÜN İÇİN ÖNCEDEN planlanmış bildirim iptal edilsin diye plan tazelenir
    act(() => { jest.advanceTimersByTime(2000); });
    expect(mockMuhafizPlanla).toHaveBeenCalled();
  });

  it('sesli okumaya geçince anons metni boş bırakılmaz (şablonla ön-doldurulur)', async () => {
    const { getByText, getByLabelText, getByTestId } = await kur({ sesliOnayi: true });
    fireEvent.press(getByText('Öğle'));
    fireEvent.press(getByLabelText(/1\. hatırlatma, Nazik — düzenleyin/));
    fireEvent(getByTestId('adim-sesli-anahtari'), 'valueChange', true);

    const yeni: MuhafizMatrisi = (matrisiGuncelle as unknown as jest.Mock).mock.calls[0][0];
    expect(yeni.ogle.seviyeler[0].kanallar).toEqual({ bildirim: true, sesli: true });
    expect(yeni.ogle.seviyeler[0].anonsMetni).toContain('{vakit}');
  });

  it('kapalı adımda eşik/kanal alanları gizlenir, "Açın" düğmesi görünür', async () => {
    const matris = varsayilanMatris();
    matris.ogle.seviyeler[0].kanallar = {};
    const { getByText, getByLabelText, getByTestId, queryByText } = await kur({ matris });
    fireEvent.press(getByText('Öğle'));
    fireEvent.press(getByLabelText(/1\. hatırlatma, Nazik — düzenleyin/));

    expect(queryByText('KAÇ DK KALA')).toBeNull();
    expect(queryByText('NASIL')).toBeNull();
    expect(getByText(/Bu hatırlatma kapalı/)).toBeTruthy();
    expect(getByTestId('adim-ac-dugmesi')).toBeTruthy();
  });

  it('sesli modda anons metni düzenlenebilir ve örnek okunuş gösterilir', async () => {
    const matris = varsayilanMatris();
    matris.ogle.seviyeler[0].kanallar = { bildirim: true, sesli: true };
    matris.ogle.seviyeler[0].anonsMetni = '{vakit} vakti çıkıyor, son {süre} dakika.';
    const { getByText, getByLabelText, getByTestId } = await kur({ matris });
    fireEvent.press(getByText('Öğle'));
    fireEvent.press(getByLabelText(/1\. hatırlatma, Nazik — düzenleyin/));

    expect(getByTestId('anons-metni-editoru')).toBeTruthy();
    // {vakit}/{süre} çözülmüş önizleme (eşik 45)
    expect(getByTestId('anons-okunus').props.children).toBe('Öğle vakti çıkıyor, son 45 dakika.');

    // Ham şablonlu kutu "Metni değiştir" arkasında (ilk görünümde çözülmüş cümle).
    fireEvent.press(getByLabelText('Metni değiştirin'));
    const kutu = getByLabelText('Sesli okuma metni');
    fireEvent.changeText(kutu, 'Kalk, {vakit} namazına {süre} dakika.');
    // Yazarken diske yazılmaz — yalnız düzenleme bitince
    expect(matrisiGuncelle).not.toHaveBeenCalled();

    fireEvent(kutu, 'endEditing');
    const yeni: MuhafizMatrisi = (matrisiGuncelle as unknown as jest.Mock).mock.calls[0][0];
    expect(yeni.ogle.seviyeler[0].anonsMetni).toBe('Kalk, {vakit} namazına {süre} dakika.');
  });

  // ── Vakit vakit düzey (persona 2026-10-19) ───────────────────────────────
  it('VAKİT BAŞINA DÜZEY: "Akşam: Hafif" yalnız akşamı yazar, yön korunur, genel düzey "Kendi ayarınız" olur', async () => {
    const matris = varsayilanMatris();
    matris.aksam = { ...matris.aksam, yon: 'girisindenItibaren' };
    const { getByLabelText, getByTestId } = await kur({ matris });
    fireEvent.press(getByTestId('kendim-ayarlayayim')); // orta katmana dön
    await act(async () => { fireEvent.press(getByLabelText('Akşam: Hafif')); });

    const yeni: MuhafizMatrisi = (matrisiGuncelle as unknown as jest.Mock).mock.calls[0][0];
    expect(yeni.aksam.seviyeler).toHaveLength(1);
    expect(yeni.aksam.yon).toBe('girisindenItibaren');
    expect(yeni.ogle).toEqual(matris.ogle);
    expect(muhafizAyarlariniGuncelle).toHaveBeenCalledWith({ yogunluk: 'ozel' });
  });

  it('VAKİT BAŞINA DÜZEY: hazır düzeye uymayan vakitte "Özel" SEÇİLİ; dokununca o vaktin adımları açılır', async () => {
    const matris = varsayilanMatris(); // eski (v1) tablolar → hazır düzeylere uymaz
    const { getByLabelText, getByTestId, queryByTestId, findByLabelText } = await kur({ matris });
    fireEvent.press(getByTestId('kendim-ayarlayayim')); // orta katmana dön
    expect(getByLabelText(/^Akşam: özel ayar/).props.accessibilityState).toMatchObject({ selected: true });
    expect(getByLabelText('Akşam: Hafif').props.accessibilityState).toMatchObject({ selected: false });
    fireEvent.press(getByLabelText(/^Akşam: özel ayar/));
    expect(queryByTestId('vakit-duzey-listesi')).toBeNull();
    expect(await findByLabelText(/^1\. hatırlatma, .* — düzenleyin/)).toBeTruthy();
  });

  it('VAKİT BAŞINA DÜZEY: beş vakit aynı düzeye gelince genel düzey o olur', async () => {
    const { presetMatrisiOlustur } = require('../../../core/muhafiz/matrisIslemleri');
    const { HATIRLATMA_PRESETLERI: P } = jest.requireActual('../../store/muhafizSlice');
    const matris = presetMatrisiOlustur(P.hafif.seviyeler, false);
    matris.aksam = presetMatrisiOlustur(P.normal.seviyeler, false).aksam;
    const { getByLabelText, getByTestId } = await kur({ matris, yogunluk: 'ozel' });
    fireEvent.press(getByTestId('kendim-ayarlayayim'));
    expect(getByLabelText('Akşam: Normal').props.accessibilityState).toMatchObject({ selected: true });
    expect(getByLabelText('Öğle: Hafif').props.accessibilityState).toMatchObject({ selected: true });
    expect(getByTestId('vakit-duzey-listesi')).toBeTruthy();
    await act(async () => { fireEvent.press(getByLabelText('Akşam: Hafif')); });
    expect(muhafizAyarlariniGuncelle).toHaveBeenCalledWith({ yogunluk: 'hafif' });
  });

  it('gece sessizliği açıkken yatsı satırı gece uyarılarının gelmeyeceğini söyler', async () => {
    const { getByTestId, getByText, queryByTestId } = await kur({ geceSessizligi: { aktif: true, baslangicSaat: 23, baslangicDakika: 0 } });
    expect(queryByTestId('vakit-duzey-listesi')).toBeNull(); // ayrıntı açıkken orta katman gizli
    fireEvent.press(getByTestId('kendim-ayarlayayim'));
    expect(getByTestId('vakit-duzey-yatsi-gece')).toBeTruthy();
    expect(getByText('Yatsı uyarıları gece sessizliğinden önce gelir.')).toBeTruthy();
  });

  it('YAZ + erken sessizlik (21:00): akşamın kesileceği ve yatsının düşeceği SÖYLENİR', async () => {
    const g = (saat: number, dakika: number) => new Date(2026, 5, 21, saat, dakika, 0, 0);
    vakitKutusu.vakitler = { imsak: g(3, 20), gunes: g(5, 30), ogle: g(13, 10), ikindi: g(17, 10), aksam: g(20, 40), yatsi: g(22, 15) };
    try {
      const { getByTestId } = await kur({ geceSessizligi: { aktif: true, baslangicSaat: 21, baslangicDakika: 0 } });
      fireEvent.press(getByTestId('kendim-ayarlayayim'));
      expect(getByTestId('vakit-duzey-aksam-gece')).toBeTruthy();
      expect(getByTestId('vakit-duzey-yatsi-gece').props.children).toMatch(/yatsı hatırlatması gelmez/);
    } finally {
      vakitKutusu.vakitler = null;
    }
  });

  // ── Yoğunluk preset'i ─────────────────────────────────────────────────────
  it('sesli içermeyen preset (hafif) doğrudan uygulanır — onay istenmez', async () => {
    const { getByLabelText, queryByText } = await kur();
    // presetiUygula haptik geri bildirimi await eder → mikro görevleri boşalt
    await act(async () => { fireEvent.press(getByLabelText(/^Hafif\./)); });

    expect(queryByText('Sesli okuma açılsın mı?')).toBeNull();
    expect(matrisiGuncelle).toHaveBeenCalledTimes(1);
    const yeni: MuhafizMatrisi = (matrisiGuncelle as unknown as jest.Mock).mock.calls[0][0];
    expect(yeni.ogle.seviyeler[0].esikDk).toBe(15); // hafif preset (tek adım)
    expect(muhafizAyarlariniGuncelle).toHaveBeenCalledWith({ yogunluk: 'hafif' });
  });

  it('preset KANALLARI ve ACİLİYETİ yazar; kullanıcının SEÇTİĞİ SESİ KORUR', async () => {
    const matris = varsayilanMatris();
    matris.ogle.seviyeler[0].kanallar = {};
    matris.ogle.seviyeler[0].acilKanal = true;
    matris.ogle.seviyeler[0].bildirimSesi = OZEL_SES;
    matris.ogle.seviyeler[0].sesAdi = 'Hızır';
    const { getByLabelText } = await kur({ matris });
    await act(async () => { fireEvent.press(getByLabelText(/^Hafif\./)); });

    const yeni: MuhafizMatrisi = (matrisiGuncelle as unknown as jest.Mock).mock.calls[0][0];
    expect(yeni.ogle.seviyeler).toHaveLength(1); // adım sayısı preset'ten
    expect(yeni.ogle.seviyeler[0].esikDk).toBe(15);
    expect(yeni.ogle.seviyeler[0].kanallar).toEqual({ bildirim: true }); // 'sessiz' ezildi
    expect(yeni.ogle.seviyeler[0].acilKanal).toBe(false); // aciliyet yapışmadı
    // Kullanıcının müziği preset'e dokununca SİLİNMEZ (mimarinin temel sözü).
    expect(yeni.ogle.seviyeler[0].bildirimSesi).toBe(OZEL_SES);
    expect(yeni.ogle.seviyeler[0].sesAdi).toBe('Hızır');
  });

  it('kullanıcının anons metni preset uygulanınca korunur', async () => {
    const matris = varsayilanMatris();
    matris.ogle.seviyeler[3].anonsMetni = 'Kalk, {vakit} namazına {süre} dakika.';
    const { getByLabelText } = await kur({ matris, sesliOnayi: true });
    await act(async () => { fireEvent.press(getByLabelText(/^Yoğun\./)); });

    const yeni: MuhafizMatrisi = (matrisiGuncelle as unknown as jest.Mock).mock.calls[0][0];
    expect(yeni.ogle.seviyeler[3].anonsMetni).toBe('Kalk, {vakit} namazına {süre} dakika.');
  });

  it('kendi ayarından hazır düzeye geçiş ONAY SORMAZ: uygulanır ve "Geri al" bandı önceki hâli BİREBİR geri yazar', async () => {
    const ozel = varsayilanMatris();
    ozel.ogle.seviyeler[0].esikDk = 77;
    const { getByLabelText, queryByText } = await kur({ yogunluk: 'ozel', matris: ozel, sesliOnayi: true });
    await act(async () => { fireEvent.press(getByLabelText(/^Normal\./)); });

    expect(queryByText('Özel ayarlarınız hazır yoğunluğa dönecek')).toBeNull();
    expect(matrisiGuncelle).toHaveBeenCalledTimes(1);
    expect(muhafizAyarlariniGuncelle).toHaveBeenCalledWith({ yogunluk: 'normal' });
    // Kendi ayarı yedeklenir ("Kendi ayarınız" kartı onu geri getirir).
    expect(ozelMatrisYedegiGuncelle).toHaveBeenCalledWith(ozel);
    expect(mockGeriAlBandi).toHaveBeenCalledTimes(1);
  });

  it('"Geri al" önceki kendi ayarını geri yazar', async () => {
    const ozel = varsayilanMatris();
    ozel.ogle.seviyeler[0].esikDk = 77;
    const { getByLabelText } = await kur({ yogunluk: 'ozel', matris: ozel, sesliOnayi: true });
    await act(async () => { fireEvent.press(getByLabelText(/^Normal\./)); });
    const istek = mockGeriAlBandi.mock.calls[0][0] as { geriAl: () => void };
    (matrisiGuncelle as unknown as jest.Mock).mockClear();
    (muhafizAyarlariniGuncelle as unknown as jest.Mock).mockClear();
    act(() => istek.geriAl());
    expect(matrisiGuncelle).toHaveBeenCalledWith(ozel);
    expect(muhafizAyarlariniGuncelle).toHaveBeenCalledWith({ aktif: true, yogunluk: 'ozel' });
  });

  it('kendi ayarı yokken hazır düzeyler arasında geçiş bant GÖSTERMEZ (şaşırtıcı değil)', async () => {
    const { getByLabelText } = await kur({ yogunluk: 'normal', sesliOnayi: true });
    await act(async () => { fireEvent.press(getByLabelText(/^Hafif\./)); });
    expect(mockGeriAlBandi).not.toHaveBeenCalled();
  });

  it('"ozel" yoğunlukta "Kendi ayarınız" kartı seçilidir', async () => {
    const { getByLabelText } = await kur({ yogunluk: 'ozel' });
    expect(getByLabelText(/^Kendi ayarınız\./).props.accessibilityState).toMatchObject({ selected: true });
  });

  // ── Özel yoğunluk yedeği (preset'ten dönünce hatırlama) ────────────────────
  describe('Özel yoğunluk yedeği', () => {
    it('yedek yokken "Kendi ayarınız" kartı gösterilmez', async () => {
      const { queryByLabelText } = await kur();
      expect(queryByLabelText(/^Kendi ayarınız\./)).toBeNull();
    });

    it('yedek varsa "Kendi ayarınız" kartı görünür (seçili değil)', async () => {
      const { getByLabelText } = await kur({ yogunluk: 'normal', ozelMatrisYedegi: varsayilanMatris() });
      expect(getByLabelText(/^Kendi ayarınız\./).props.accessibilityState).toMatchObject({ selected: false });
    });

    it('"Kendi ayarınız"a dokununca yedek geri yüklenir; preset UYGULANMAZ, onay istenmez', async () => {
      const yedek = varsayilanMatris();
      yedek.ogle.seviyeler[0].esikDk = 77;
      const { getByLabelText, queryByText } = await kur({ yogunluk: 'normal', ozelMatrisYedegi: yedek });

      fireEvent.press(getByLabelText(/^Kendi ayarınız\./));

      expect(ozelYogunluguGeriYukle).toHaveBeenCalledTimes(1);
      expect(matrisiGuncelle).not.toHaveBeenCalled();
      expect(muhafizAyarlariniGuncelle).not.toHaveBeenCalled();
      expect(queryByText('Sesli okuma açılsın mı?')).toBeNull();
    });

    it('zaten "ozel" iken "Kendi ayarınız"a dokunmak hiçbir şey yapmaz (zaten seçili)', async () => {
      const { getByLabelText } = await kur({ yogunluk: 'ozel', ozelMatrisYedegi: varsayilanMatris() });

      fireEvent.press(getByLabelText(/^Kendi ayarınız\./));

      expect(ozelYogunluguGeriYukle).not.toHaveBeenCalled();
    });
  });

  // ── Sesli anons ilk-kez onayı ─────────────────────────────────────────────
  describe('Sesli anons onayı', () => {
    it('sesli içeren preset İLK kez seçilince onay modalı çıkar, hiçbir şey yazılmaz', async () => {
      // Not: varsayılan durum zaten 'normal' → aynı yoğunluğa basmak no-op'tur;
      // preset seçimini gerçekten tetiklemek için farklı bir yoğunlukta başla.
      const { getByLabelText, getByText } = await kur({ yogunluk: 'hafif' });
      await act(async () => { fireEvent.press(getByLabelText(/^Normal\./)); });

      expect(getByText('Sesli okuma açılsın mı?')).toBeTruthy();
      // Jest varsayılan platformu iOS: iPhone'da anons bildirim sesidir, sessiz anahtarı
      // açıkken duyulmaz (Android'deki "Rahatsız Etmeyin'de de duyulur" cümlesi iPhone'da yanlıştı).
      expect(getByText(/sessiz anahtarı açıkken duyulmaz/)).toBeTruthy();
      expect(matrisiGuncelle).not.toHaveBeenCalled();
      expect(muhafizAyarlariniGuncelle).not.toHaveBeenCalled();
    });

    it('onaylanınca sesli hücreler açılır ve onay kalıcılaşır', async () => {
      const { getByLabelText } = await kur();
      await act(async () => { fireEvent.press(getByLabelText(/^Yoğun\./)); });
      await act(async () => { fireEvent.press(getByLabelText('Sesli okumayı açın')); });

      const yeni: MuhafizMatrisi = (matrisiGuncelle as unknown as jest.Mock).mock.calls[0][0];
      expect(yeni.ogle.seviyeler[3].kanallar).toEqual({ bildirim: true, sesli: true, titresim: true });
      expect(yeni.ogle.seviyeler[3].esikDk).toBe(6);
      expect(yeni.ogle.seviyeler[3].anonsMetni).toContain('{vakit}');
      expect(muhafizAyarlariniGuncelle).toHaveBeenCalledWith({ yogunluk: 'yogun' });
      expect(rizaVerMock).toHaveBeenCalledWith({ sesliOnayi: true });
    });

    it('reddedilince preset YİNE uygulanır ama sesli hücreler bildirime düşer', async () => {
      const { getByLabelText } = await kur({ yogunluk: 'hafif' });
      await act(async () => { fireEvent.press(getByLabelText(/^Normal\./)); });
      await act(async () => { fireEvent.press(getByLabelText('Sesli olmadan uygula')); });

      expect(matrisiGuncelle).toHaveBeenCalledTimes(1);
      const yeni: MuhafizMatrisi = (matrisiGuncelle as unknown as jest.Mock).mock.calls[0][0];
      // Sesli kanal KAPATILIR ama adım susturulmaz: bildirim kanalı açık kalır
      expect(yeni.ogle.seviyeler[2].kanallar).toMatchObject({ bildirim: true, sesli: false });
      expect(yeni.ogle.seviyeler[2].esikDk).toBe(3); // zamanlama yine uygulandı
      // Onay verilmedi → kalıcılaşmaz, bir dahaki sefere yine sorulur
      expect(muhafizAyarlariniGuncelle).toHaveBeenCalledWith({ yogunluk: 'normal' });
    });

    it('onay daha önce verilmişse modal ÇIKMAZ, sesli doğrudan açılır', async () => {
      const { getByLabelText, queryByText } = await kur({ sesliOnayi: true, yogunluk: 'hafif' });
      await act(async () => { fireEvent.press(getByLabelText(/^Normal\./)); });

      expect(queryByText('Sesli okuma açılsın mı?')).toBeNull();
      const yeni: MuhafizMatrisi = (matrisiGuncelle as unknown as jest.Mock).mock.calls[0][0];
      expect(yeni.ogle.seviyeler[2].kanallar).toEqual({ bildirim: true, sesli: true, titresim: true });
      // Zaten onaylı → tekrar yazılmaz
      expect(muhafizAyarlariniGuncelle).toHaveBeenCalledWith({ yogunluk: 'normal' });
    });

    it('örnek okunuş gösterilir ve "Dinle" ile duymadan onaylamak zorunda kalınmaz', async () => {
      const { getByLabelText, getByText } = await kur({ yogunluk: 'hafif' });
      await act(async () => { fireEvent.press(getByLabelText(/^Normal\./)); });

      // normal preset'in sesli adımı 3 dk kala
      expect(getByText('Öğle vakti çıkıyor, son 3 dakika.')).toBeTruthy();

      fireEvent.press(getByLabelText('Sesli okumayı dinleyin'));
      expect(mockPlanlaAnons).toHaveBeenCalledTimes(1);
      const [, , metin] = mockPlanlaAnons.mock.calls[0];
      expect(metin).toBe('Öğle vakti çıkıyor, son 3 dakika.');
      // Onay verilmeden hiçbir ayar yazılmadı
      expect(matrisiGuncelle).not.toHaveBeenCalled();
    });

    it('Türkçe paketi yoksa onay modalında da kibar uyarı gösterilir (engellemez)', async () => {
      ttsDurumu.destekli = false;
      const { getByLabelText, getByText } = await kur({ yogunluk: 'hafif' });
      await act(async () => { fireEvent.press(getByLabelText(/^Normal\./)); });

      expect(getByText(/Türkçe konuşma paketi bulunamadı/)).toBeTruthy();
      expect(getByLabelText('Sesli okumayı açın')).toBeTruthy();
    });

    it('"ozel" iken sesli preset: yalnız sesli onayı sorulur (kendi ayarı yedeklenir, geri al bandı çıkar)', async () => {
      const { getByLabelText, getByText } = await kur({ yogunluk: 'ozel' });
      fireEvent.press(getByLabelText(/^Normal\./));

      expect(getByText('Sesli okuma açılsın mı?')).toBeTruthy();
      expect(matrisiGuncelle).not.toHaveBeenCalled();

      await act(async () => { fireEvent.press(getByLabelText('Sesli okumayı açın')); });
      expect(matrisiGuncelle).toHaveBeenCalledTimes(1);
      expect(mockGeriAlBandi).toHaveBeenCalledTimes(1);
    });

    /**
     * Geri tuşu "vazgeç"tir, "uygula" değil. Eskiden `onSessizUygula`'ya bağlıydı:
     * fikrini değiştirip geri tuşuna basan kullanıcının 20 hücresi (5 vakit x 4
     * seviye) preset değerleriyle eziliyor ve yoğunluğu değişiyordu.
     */
    it('geri tuşu VAZGEÇER — preset uygulanmaz, hiçbir şey yazılmaz', async () => {
      const { getByLabelText, getByText, queryByText } = await kur({ yogunluk: 'hafif' });
      await act(async () => { fireEvent.press(getByLabelText(/^Normal\./)); });
      expect(getByText('Sesli okuma açılsın mı?')).toBeTruthy();

      // Modal açıkken kurulan donanım geri tuşu geri çağrısını çalıştır
      const geriCagrilari = (useDonanimGeriTusu as jest.Mock).mock.calls.filter((c) => c[0] === true);
      expect(geriCagrilari.length).toBeGreaterThan(0);
      await act(async () => { geriCagrilari[geriCagrilari.length - 1][1](); });

      expect(queryByText('Sesli okuma açılsın mı?')).toBeNull();
      expect(matrisiGuncelle).not.toHaveBeenCalled();
      expect(muhafizAyarlariniGuncelle).not.toHaveBeenCalled();
    });

    /**
     * Göçten geçmiş kullanıcı: yoğunluk 'normal', kart altyazısı "Dengeli · sesli"
     * ama onay olmadığı için sesli hücreler 'bildirim'e düşmüş. Aynı preset'e
     * dokunmak sessizce return etseydi sesliyi açmanın YOLU KALMAZDI (tek kaçış
     * başka bir preset'e geçip tüm zamanlamayı ezmekti).
     */
    it('ZATEN SEÇİLİ sesli preset + onay yoksa: dokunuş onay modalını açar', async () => {
      const { getByLabelText, getByText } = await kur({ yogunluk: 'normal' });
      await act(async () => { fireEvent.press(getByLabelText(/^Normal\./)); });

      expect(getByText('Sesli okuma açılsın mı?')).toBeTruthy();

      await act(async () => { fireEvent.press(getByLabelText('Sesli okumayı açın')); });
      const yeni: MuhafizMatrisi = (matrisiGuncelle as unknown as jest.Mock).mock.calls[0][0];
      expect(yeni.ogle.seviyeler[2].kanallar).toEqual({ bildirim: true, sesli: true, titresim: true }); // sesli GERÇEKTEN açıldı
      expect(muhafizAyarlariniGuncelle).toHaveBeenCalledWith({ yogunluk: 'normal' });
      expect(rizaVerMock).toHaveBeenCalledWith({ sesliOnayi: true });
    });

    // Güncel düzey tablolarıyla kurulu matris (eski kayıt DEĞİL — o "önceki ayarınız"dır).
    const guncelMatris = (y: 'hafif' | 'normal' | 'yogun', sesli = false) => {
      const { presetMatrisiOlustur } = require('../../../core/muhafiz/matrisIslemleri');
      const { HATIRLATMA_PRESETLERI: P } = jest.requireActual('../../store/muhafizSlice');
      return presetMatrisiOlustur(P[y].seviyeler, sesli);
    };

    it('ZATEN SEÇİLİ preset + onay VARSA dokunuş hiçbir şey yapmaz', async () => {
      const { getByLabelText, queryByText } = await kur({ yogunluk: 'normal', sesliOnayi: true, matris: guncelMatris('normal', true) });
      await act(async () => { fireEvent.press(getByLabelText(/^Normal\./)); });

      expect(queryByText('Sesli okuma açılsın mı?')).toBeNull();
      expect(matrisiGuncelle).not.toHaveBeenCalled();
    });

    it('ZATEN SEÇİLİ sessiz preset (hafif) dokunuşu onay istemez', async () => {
      const { getByLabelText, queryByText } = await kur({ yogunluk: 'hafif', matris: guncelMatris('hafif') });
      await act(async () => { fireEvent.press(getByLabelText(/^Hafif\./)); });

      expect(queryByText('Sesli okuma açılsın mı?')).toBeNull();
      expect(matrisiGuncelle).not.toHaveBeenCalled();
    });

    it('ESKİ DÜZEY: kart GERÇEK planı sayar, açıklama cümlesi yok, "Yeni öneriyi uygulayın" güncel Hafif\'i uygular', async () => {
      // Varsayılan fikstür eski (v1) tablolarla kurulu.
      const { getByLabelText, getByTestId, getByText, queryByText } = await kur({ yogunluk: 'hafif' });
      // Kullanıcının gerçek (eski) planı sayılır; yeni Hafif'in sayısı söylenmez.
      expect(getByLabelText(/^Hafif\. Vakit başına \d+ uyarı/)).toBeTruthy();
      expect(queryByText(/karta dokunun/)).toBeNull();
      expect(getByTestId('duzey-guncelle')).toBeTruthy();
      // Görsel anlatı silinmez: resim kullanıcının GERÇEK (eski) adımlarını çizer (fikstürün ilk eşiği 45 dk; yeni Hafif 15 derdi).
      expect(getByText('45 dk', { includeHiddenElements: true })).toBeTruthy();
      await act(async () => { fireEvent.press(getByTestId('duzey-guncelle')); });
      const yeni: MuhafizMatrisi = (matrisiGuncelle as unknown as jest.Mock).mock.calls[0][0];
      expect(yeni.ogle.seviyeler).toHaveLength(1);
    });
  });

  // ── Faz 5: Türkçe TTS uyarısı ─────────────────────────────────────────────
  describe('Türkçe konuşma paketi uyarısı', () => {
    const sesliMatris = () => {
      const matris = varsayilanMatris();
      matris.ogle.seviyeler[0].kanallar = { bildirim: true, sesli: true };
      matris.ogle.seviyeler[0].anonsMetni = '{vakit} vakti çıkıyor, son {süre} dakika.';
      return matris;
    };

    const detayiAc = async (ustyaz: Record<string, unknown>) => {
      const ekran = await kur(ustyaz);
      fireEvent.press(ekran.getByText('Öğle'));
      fireEvent.press(ekran.getByLabelText(/1\. hatırlatma, Nazik — düzenleyin/));
      return ekran;
    };

    it('Türkçe paketi YOKSA sesli adımda kibar uyarı gösterir (engellemez)', async () => {
      ttsDurumu.destekli = false;
      const { getByText, getByLabelText, getByTestId } = await detayiAc({ matris: sesliMatris() });

      expect(getByText(/Türkçe konuşma paketi bulunamadı/)).toBeTruthy();
      // Engelleme YOK: kanal anahtarları hâlâ değiştirilebilir, metin düzenlenebilir
      expect(getByTestId('adim-sesli-anahtari')).toBeTruthy();
      expect(getByLabelText('Metni değiştirin')).toBeTruthy();
    });

    it('Türkçe paketi VARSA uyarı gösterilmez', async () => {
      ttsDurumu.destekli = true;
      const { queryByText } = await detayiAc({ matris: sesliMatris() });
      expect(queryByText(/Türkçe konuşma paketi bulunamadı/)).toBeNull();
    });

    it('destek sorgulanamazsa (hata) uyarı gösterilmez — yanlış alarm yok', async () => {
      ttsDurumu.hataVer = true;
      const { queryByText } = await detayiAc({ matris: sesliMatris() });
      expect(queryByText(/Türkçe konuşma paketi bulunamadı/)).toBeNull();
    });

    it('sesli olmayan (yalnız bildirim) adımda uyarı çıkmaz', async () => {
      ttsDurumu.destekli = false;
      const { queryByText } = await detayiAc({});
      expect(queryByText(/Türkçe konuşma paketi bulunamadı/)).toBeNull();
    });
  });

  // ── Adım detayında "Dinle": kanal kümesine göre doğru ses kombinasyonu ────
  describe('Adım detayı — Dinle', () => {
    const detayiAc = async (matris?: MuhafizMatrisi) => {
      const ekran = await kur(matris ? { matris } : {});
      fireEvent.press(ekran.getByText('Öğle'));
      fireEvent.press(ekran.getByLabelText(/1\. hatırlatma, Nazik — düzenleyin/));
      return ekran;
    };

    const kanallariAyarla = (
      kanallar: UyariKanallari,
      ekle: Partial<{ anonsMetni: string; bildirimSesi: string }> = {}
    ) => {
      const matris = varsayilanMatris();
      Object.assign(matris.ogle.seviyeler[0], { kanallar, ...ekle });
      return matris;
    };

    it("'bildirim' modunda Dinle butonu vardır ve YALNIZ bildirim sesini çalar", async () => {
      // Şikâyet #1: sadece bildirim seçiliyken sesi dinleyecek buton yoktu.
      const { getByLabelText } = await detayiAc();

      fireEvent.press(getByLabelText('Seçili bildirim sesini dinleyin'));

      expect(mockBildirimSesiniCal).toHaveBeenCalledWith('varsayilan');
      expect(mockPlanlaAnons).not.toHaveBeenCalled();
    });

    it('seçili ses değişince o ses çalınır', async () => {
      const { getByLabelText } = await detayiAc(kanallariAyarla({ bildirim: true }, { bildirimSesi: OZEL_SES }));

      fireEvent.press(getByLabelText('Seçili bildirim sesini dinleyin'));

      expect(mockBildirimSesiniCal).toHaveBeenCalledWith(OZEL_SES);
    });

    it('sistem ses seçicisinden seçilen ses URI VE ADIYLA yazılır', async () => {
      sesSecimi.sonuc = { uri: OZEL_SES, ad: 'Hızır' };
      const { getByLabelText } = await detayiAc();

      await act(async () => {
        fireEvent.press(getByLabelText(/^Bildirim sesi:/));
      });

      const yeni: MuhafizMatrisi = (matrisiGuncelle as unknown as jest.Mock).mock.calls.at(-1)![0];
      expect(yeni.ogle.seviyeler[0].bildirimSesi).toBe(OZEL_SES);
      expect(yeni.ogle.seviyeler[0].sesAdi).toBe('Hızır');
    });

    it('seçiciden vazgeçilirse mevcut seçim BOZULMAZ', async () => {
      sesSecimi.sonuc = null; // kullanıcı geri tuşuna bastı
      const { getByLabelText } = await detayiAc();

      await act(async () => {
        fireEvent.press(getByLabelText(/^Bildirim sesi:/));
      });

      expect(matrisiGuncelle).not.toHaveBeenCalled();
    });

    it('"Uygulama sesine dön" yalnız ÖZEL ses seçiliyken görünür ve seçimi temizler', async () => {
      const { queryByLabelText } = await detayiAc();
      // Varsayılan sesteyken geri dönecek bir şey yok → buton gizli.
      expect(queryByLabelText('Uygulama sesine dönün')).toBeNull();

      const { getByLabelText } = await detayiAc(
        kanallariAyarla({ bildirim: true }, { bildirimSesi: OZEL_SES })
      );
      fireEvent.press(getByLabelText('Uygulama sesine dönün'));

      const yeni: MuhafizMatrisi = (matrisiGuncelle as unknown as jest.Mock).mock.calls.at(-1)![0];
      expect(yeni.ogle.seviyeler[0].bildirimSesi).toBe('varsayilan');
      expect(yeni.ogle.seviyeler[0].sesAdi).toBeUndefined();
    });

    it("'sesli' modunda bildirim sesi bölümü yoktur; Dinle yalnız konuşur", async () => {
      const matris = kanallariAyarla({ sesli: true }, { anonsMetni: '{vakit} vakti çıkıyor, son {süre} dakika.' });
      const { getByLabelText, queryByLabelText, queryByText } = await detayiAc(matris);

      expect(queryByText('BİLDİRİM SESİ')).toBeNull();
      expect(queryByLabelText('Seçili bildirim sesini dinleyin')).toBeNull();

      fireEvent.press(getByLabelText('Örnek okunuşu dinleyin'));

      expect(mockPlanlaAnons).toHaveBeenCalledTimes(1);
      expect(mockBildirimSesiniCal).not.toHaveBeenCalled();
    });

    it("'ikisi' modunda örnek okunuş Dinle'si HEM sesi HEM anonsu çalar", async () => {
      const matris = kanallariAyarla({ bildirim: true, sesli: true }, {
        anonsMetni: '{vakit} vakti çıkıyor, son {süre} dakika.',
        bildirimSesi: OZEL_SES,
      });
      const { getByLabelText } = await detayiAc(matris);

      fireEvent.press(getByLabelText('Bildirim sesini ve örnek okunuşu dinleyin'));
      // Anons artık sesin BİTİŞİNİ bekler → zincir async; mikro görevleri boşalt.
      await act(async () => { await Promise.resolve(); });

      expect(mockBildirimSesiniCal).toHaveBeenCalledWith(OZEL_SES);
      expect(mockPlanlaAnons).toHaveBeenCalledTimes(1);
    });

    it("'ikisi' modunda ses bölümündeki Dinle yalnız SESİ çalar (seçimi dinletir)", async () => {
      const matris = kanallariAyarla({ bildirim: true, sesli: true }, {
        anonsMetni: '{vakit} vakti çıkıyor, son {süre} dakika.',
      });
      const { getByLabelText } = await detayiAc(matris);

      fireEvent.press(getByLabelText('Seçili bildirim sesini dinleyin'));

      expect(mockBildirimSesiniCal).toHaveBeenCalledTimes(1);
      expect(mockPlanlaAnons).not.toHaveBeenCalled();
    });

    it("'sessiz' adımda hiçbir Dinle butonu gösterilmez", async () => {
      const { queryByLabelText } = await detayiAc(kanallariAyarla({}));

      expect(queryByLabelText('Seçili bildirim sesini dinleyin')).toBeNull();
      expect(queryByLabelText('Örnek okunuşu dinleyin')).toBeNull();
      expect(queryByLabelText('Bildirim sesini ve örnek okunuşu dinleyin')).toBeNull();
    });

    it('üst üste basmak sesi çoğaltmaz — her basış tek çağrı, tekilleştirme serviste', async () => {
      const { getByLabelText } = await detayiAc();
      const buton = getByLabelText('Seçili bildirim sesini dinleyin');

      fireEvent.press(buton);
      fireEvent.press(buton);
      fireEvent.press(buton);

      // Her basış TEK çalma isteği üretir; üst üste binmeyi OnizlemeSesServisi
      // (tek çalar + başa sarma) engeller — bkz. OnizlemeSesServisi.test.ts
      expect(mockBildirimSesiniCal).toHaveBeenCalledTimes(3);
      expect(mockBildirimSesiniCal).toHaveBeenLastCalledWith('varsayilan');
    });
  });

  // ── Faz 5: Akışı önizle (spec 3.4) ────────────────────────────────────────
  describe('Akışı önizle', () => {
    it('vakit açılınca "Akışı önizle" butonu görünür ve akış modalını açar', async () => {
      const { getByText, getByLabelText, queryByText } = await kur();
      expect(queryByText('Akışı önizle')).toBeNull();

      fireEvent.press(getByText('İkindi'));
      expect(getByText('Akışı önizle')).toBeTruthy();

      fireEvent.press(getByLabelText('İkindi akışını önizleyin'));
      expect(getByText('İkindi akışı')).toBeTruthy();
    });

    it('adımları gerçek plan sırasıyla (azalan dakika) ve bildirim başlığıyla listeler', async () => {
      const { getByText, getByLabelText } = await kur();
      fireEvent.press(getByText('İkindi'));
      fireEvent.press(getByLabelText('İkindi akışını önizleyin'));

      // normal preset: nazik 45/20, uyari 25/10, sert 10/5, acil 3/2
      // → 45, 25, 15, 10, 5, 3, 1 (kazanan seviye en küçük eşikli olan)
      expect(getByText('Vakit çıkmadan önce 7 hatırlatma alırsınız')).toBeTruthy();
      // basligiOlustur çıktısı — ilk adım nazik (seviye 1)
      expect(getByText('İkindi · 45 dk kaldı ⏰')).toBeTruthy();
      // son adım acil (seviye 4) — büyük harf haritası kullanılır
      expect(getByText('İKİNDİ · 1 dk · VAKİT ÇIKIYOR 🚨')).toBeTruthy();
    });

    it('sesli adımda çözülmüş anons metnini gösterir ve "Dinle" onu okutur', async () => {
      const matris = varsayilanMatris();
      matris.ikindi.seviyeler.forEach((s, i) => { s.kanallar = i === 0 ? { sesli: true } : {}; });
      matris.ikindi.seviyeler[0].anonsMetni = '{vakit} vakti çıkıyor, son {süre} dakika.';
      const { getByText, getByLabelText } = await kur({ matris });

      fireEvent.press(getByText('İkindi'));
      fireEvent.press(getByLabelText('İkindi akışını önizleyin'));

      // {vakit}/{süre} gerçek değerle çözülür
      expect(getByText('İkindi vakti çıkıyor, son 45 dakika.')).toBeTruthy();

      fireEvent.press(getByLabelText('45 dakika kala çalacak uyarıyı dinleyin'));
      expect(mockPlanlaAnons).toHaveBeenCalledTimes(1);
      const [id, , metin] = mockPlanlaAnons.mock.calls[0];
      expect(metin).toBe('İkindi vakti çıkıyor, son 45 dakika.');
      // Önizleme SABİT id kullanır → gerçek muhafız bildirim id'leriyle çakışmaz
      expect(id).toBe('muhafiz_anons_onizleme');
      // Mod yalnız 'sesli' → bildirim sesi ÇALINMAZ
      expect(mockBildirimSesiniCal).not.toHaveBeenCalled();
    });

    it('SADECE BİLDİRİM olan adımda da "Dinle" vardır ve bildirim sesini çalar', async () => {
      // Şikâyet #2: bildirimli adımlarda hiç ses duyulmuyordu (buton yalnız sesli
      // adımlarda çiziliyordu) → artık her duyulur adımda buton var.
      const { getByText, getByLabelText } = await kur();

      fireEvent.press(getByText('İkindi'));
      fireEvent.press(getByLabelText('İkindi akışını önizleyin'));
      fireEvent.press(getByLabelText('45 dakika kala çalacak uyarıyı dinleyin'));

      expect(mockBildirimSesiniCal).toHaveBeenCalledWith('varsayilan');
      // Bildirim modunda TTS yok → sessizlik + konuşma yerine yalnız ses
      expect(mockPlanlaAnons).not.toHaveBeenCalled();
    });

    it("'ikisi' adımında hem bildirim sesi hem anons çalar", async () => {
      const matris = varsayilanMatris();
      matris.ikindi.seviyeler.forEach((s, i) => { s.kanallar = i === 0 ? { bildirim: true, sesli: true } : {}; });
      matris.ikindi.seviyeler[0].anonsMetni = '{vakit} vakti çıkıyor, son {süre} dakika.';
      matris.ikindi.seviyeler[0].bildirimSesi = OZEL_SES;
      const { getByText, getByLabelText } = await kur({ matris });

      fireEvent.press(getByText('İkindi'));
      fireEvent.press(getByLabelText('İkindi akışını önizleyin'));
      fireEvent.press(getByLabelText('45 dakika kala çalacak uyarıyı dinleyin'));
      await act(async () => { await Promise.resolve(); });

      expect(mockBildirimSesiniCal).toHaveBeenCalledWith(OZEL_SES);
      expect(mockPlanlaAnons).toHaveBeenCalledTimes(1);
    });

    it('tüm adımlar sessizse boş durum gösterilir', async () => {
      const matris = varsayilanMatris();
      matris.aksam.seviyeler.forEach((s) => { s.kanallar = {}; });
      const { getByText, getByLabelText } = await kur({ matris });

      fireEvent.press(getByText('Akşam'));
      fireEvent.press(getByLabelText('Akşam akışını önizleyin'));

      expect(getByText('Bu vakitte hatırlatma yok')).toBeTruthy();
      expect(getByText(/tüm adımlar kapalı/)).toBeTruthy();
    });

    it('önizleme GERÇEK bildirim planlamaz — yalnız açmak hiçbir native çağrı yapmaz', async () => {
      const { getByText, getByLabelText } = await kur();
      fireEvent.press(getByText('İkindi'));
      fireEvent.press(getByLabelText('İkindi akışını önizleyin'));

      expect(mockPlanlaAnons).not.toHaveBeenCalled();
      expect(mockBildirimSesiniCal).not.toHaveBeenCalled();
    });
  });

  // ── Ayar değişikliğini gerçek plana yansıtma ──────────────────────────────
  describe('Yeniden planlama', () => {
    /** Kullanıcının bir adımın eşiğini değiştirmesi (matris yazan en kısa yol). */
    const esigiDegistir = (getByText: ReturnType<typeof render>['getByText'],
      getByLabelText: ReturnType<typeof render>['getByLabelText']) => {
      fireEvent.press(getByText('Öğle'));
      fireEvent.press(getByLabelText(/1\. hatırlatma, Nazik — düzenleyin/));
      fireEvent.press(getByLabelText('Kaç dk kala artır'));
    };

    it('matris değişince bildirimler yeniden planlanır (ekrandaki ses/eşik anında geçerli olsun)', async () => {
      const { getByText, getByLabelText } = await kur();
      esigiDegistir(getByText, getByLabelText);

      // Her dokunuşta değil — kısa gecikmeden sonra
      expect(mockMuhafizPlanla).not.toHaveBeenCalled();
      await act(async () => { jest.advanceTimersByTime(2000); });

      expect(mockMuhafizPlanla).toHaveBeenCalledTimes(1);
      expect(mockMuhafizPlanla.mock.calls[0][0]).toMatchObject({
        aktif: true,
        koordinatlar: { lat: 41.0082, lng: 28.9784 },
      });
    });

    it('vakit sayacı da AYNI bastırma parametreleriyle yeniden kurulur', async () => {
      const matris = varsayilanMatris();
      matris.yatsi.seviyeler.forEach((s) => { s.kanallar = {}; }); // yatsı susturulmuş
      const { getByText, getByLabelText } = await kur({ matris });
      esigiDegistir(getByText, getByLabelText);
      await act(async () => { jest.advanceTimersByTime(2000); });

      const ayar = mockSayacPlanla.mock.calls[0][0] as {
        muhafizAktif: boolean; muhafizUyarilanVakitler: string[];
      };
      expect(ayar.muhafizAktif).toBe(true);
      // Bastırma VAKİT BAZLI: susturulmuş vakit listede olmamalı, yoksa kullanıcı
      // o vakitte hiçbir hatırlatma almaz.
      expect(ayar.muhafizUyarilanVakitler).not.toContain('yatsi');
      expect(ayar.muhafizUyarilanVakitler).toContain('ogle');
    });

    it('arka arkaya değişiklik TEK planlamaya iner (debounce)', async () => {
      const { getByText, getByLabelText } = await kur();
      fireEvent.press(getByText('Öğle'));
      fireEvent.press(getByLabelText(/1\. hatırlatma, Nazik — düzenleyin/));
      fireEvent.press(getByLabelText('Kaç dk kala artır'));
      fireEvent.press(getByLabelText('Kaç dk kala artır'));
      fireEvent.press(getByLabelText('Kaç dk kala artır'));

      await act(async () => { jest.advanceTimersByTime(2000); });
      expect(mockMuhafizPlanla).toHaveBeenCalledTimes(1);
    });

    it('ekrandan çıkılırsa bekleyen planlama KAYBOLMAZ, hemen uygulanır', async () => {
      const { getByText, getByLabelText, unmount } = await kur();
      esigiDegistir(getByText, getByLabelText);
      expect(mockMuhafizPlanla).not.toHaveBeenCalled();

      await act(async () => { unmount(); });

      expect(mockMuhafizPlanla).toHaveBeenCalledTimes(1);
    });

    it('hiçbir değişiklik yapılmadıysa planlama tetiklenmez', async () => {
      const { unmount } = await kur();
      await act(async () => { jest.advanceTimersByTime(5000); });
      await act(async () => { unmount(); });
      expect(mockMuhafizPlanla).not.toHaveBeenCalled();
    });
  });

  // ── Faz 0: pencereye sığmayan adım ────────────────────────────────────────
  describe('Vaktin gerçek penceresi (Faz 0)', () => {
    /** Öğle penceresi bilinçli olarak KISA (40 dk): 45 dk'lık nazik adım sığmaz. */
    const kisaOgleVakitleri = () => {
      const g = (saat: number, dakika: number) => new Date(2026, 7, 27, saat, dakika, 0, 0);
      return {
        imsak: g(5, 0),
        gunes: g(6, 30),
        ogle: g(13, 0),
        ikindi: g(13, 40),
        aksam: g(20, 0),
        yatsi: g(21, 30),
      };
    };

    it('pencereye SIĞMAYAN adımda uyarı gösterilir', async () => {
      vakitKutusu.vakitler = kisaOgleVakitleri();
      const { getByText } = await kur();

      fireEvent.press(getByText('Öğle'));

      expect(getByText('Bu adım bugün çalışmayacak — öğle bugün 40 dk')).toBeTruthy();
    });

    it('pencereye SIĞAN adımda uyarı gösterilmez', async () => {
      vakitKutusu.vakitler = kisaOgleVakitleri();
      const { getByText, queryByText } = await kur();

      // İkindi penceresi 13:40 → 20:00 = 380 dk; 45 dk'lık adım rahat sığar.
      fireEvent.press(getByText('İkindi'));

      expect(queryByText(/Bu adım bugün çalışmayacak/)).toBeNull();
    });

    it('vakit penceresi bilinmiyorsa (konum yok) uyarı gösterilmez', async () => {
      const { getByText, queryByText } = await kur();
      fireEvent.press(getByText('Öğle'));
      expect(queryByText(/Bu adım bugün çalışmayacak/)).toBeNull();
    });

    it('eşik stepper üst sınırı vaktin penceresinden gelir', async () => {
      vakitKutusu.vakitler = kisaOgleVakitleri();
      const { getByText, getByLabelText } = await kur();

      fireEvent.press(getByText('Öğle'));
      fireEvent.press(getByLabelText(/1\. hatırlatma, Nazik — düzenleyin/));

      // Pencere 40 dk → tavan 39; alt sınır komşudan (25) gelir
      expect(getByText('26–39 dk arası seçebilirsiniz')).toBeTruthy();
    });

    it('seyreltme uygulanan adımda bilgi satırı gösterilir', async () => {
      // nazik 120 dk eşik + 1 dk sıklık; alt komşu 25 → segment 95 dk →
      // ceil(95/15) = 7 dk'lık etkin sıklık.
      const matris = varsayilanMatris();
      matris.aksam.seviyeler[0] = {
        ...matris.aksam.seviyeler[0],
        esikDk: 120,
        siklik: { herDk: 1 },
      };
      const { getByText } = await kur({ matris });

      fireEvent.press(getByText('Akşam'));

      expect(getByText(/7 dakikada bir hatırlatılır/)).toBeTruthy();
    });

    it('VARSAYILAN ayarda seyreltme bilgi satırı YANMAZ', async () => {
      const { getByText, queryByText } = await kur();
      fireEvent.press(getByText('Akşam'));
      expect(queryByText(/dakikada bir hatırlatılır/)).toBeNull();
    });
  });

  // ── Dayanıklılık ──────────────────────────────────────────────────────────
  it('matris yoksa (eski kayıt) eski alanlardan türetip render eder', async () => {
    const { getByText } = await kur({ matris: undefined });
    expect(getByText('Sabah')).toBeTruthy();
    expect(getByText('İkindi')).toBeTruthy();
  });

  /**
   * Bozuk yedek gösterilirse dokunuşta matrise yazılır ve ekran
   * `matris[vakit].seviyeler` erişiminde HER AÇILIŞTA çöker (kurtarma yolu yok).
   */
  it('bozuk "Özel" yedeği gösterilmez (matris gibi doğrulanır)', async () => {
    const bozukYedek = { imsak: { seviyeler: [] } } as unknown as MuhafizMatrisi;
    const { queryByLabelText } = await kur({ yogunluk: 'normal', ozelMatrisYedegi: bozukYedek });
    expect(queryByLabelText(/^Özel yoğunluk/)).toBeNull();
  });
  // ── Issue #274: hatırlatma ekle / sil / ton ───────────────────────────────
  describe('Hatırlatma ekle / sil / ton (issue #274)', () => {
    const sonMatris = (): MuhafizMatrisi => {
      const cagrilar = (matrisiGuncelle as unknown as jest.Mock).mock.calls;
      return cagrilar[cagrilar.length - 1][0];
    };

    it('"Hatırlatma ekleyin" en erken hatırlatmanın 15 dk öncesine nazik + bildirim + 15 dk tekrar ekler', async () => {
      const { getByText, getByLabelText } = await kur();
      fireEvent.press(getByText('İkindi'));
      fireEvent.press(getByLabelText('İkindi vaktine hatırlatma ekleyin'));

      const ikindi = sonMatris().ikindi;
      expect(ikindi.seviyeler.map((s) => s.esikDk)).toEqual([60, 45, 25, 10, 3]);
      expect(ikindi.seviyeler[0]).toMatchObject({
        kademe: 'nazik',
        kanallar: { bildirim: true },
        siklik: { herDk: 15 },
      });
      // Adım sayısı değişimi zamanlamadır → yoğunluk özel olur.
      expect(muhafizAyarlariniGuncelle).toHaveBeenCalledWith({ yogunluk: 'ozel' });
    });

    it('6 hatırlatmada ekleme düğmesi yerine sınır notu çıkar', async () => {
      const matris = varsayilanMatris();
      const sablon = matris.ikindi.seviyeler[0];
      matris.ikindi.seviyeler = [70, 60, 45, 25, 10, 3].map((esikDk) => ({ ...sablon, esikDk }));
      const { getByText, queryByLabelText } = await kur({ matris });
      fireEvent.press(getByText('İkindi'));

      expect(queryByLabelText('İkindi vaktine hatırlatma ekleyin')).toBeNull();
      expect(getByText('Bir vakit için en fazla 6 hatırlatma kurabilirsiniz.')).toBeTruthy();
    });

    it('detaydaki "Sil" hatırlatmayı kaldırır; tek hatırlatmada Sil görünmez', async () => {
      const { getByText, getByLabelText } = await kur();
      fireEvent.press(getByText('Öğle'));
      fireEvent.press(getByLabelText(/^2\. hatırlatma, Uyarı — düzenleyin/));
      fireEvent.press(getByLabelText('2. hatırlatma — silin'));
      expect(sonMatris().ogle.seviyeler.map((s) => s.esikDk)).toEqual([45, 10, 3]);

      const tek = varsayilanMatris();
      tek.aksam.seviyeler = [tek.aksam.seviyeler[0]];
      const ekran = await kur({ matris: tek });
      fireEvent.press(ekran.getByText('Akşam'));
      fireEvent.press(ekran.getByLabelText(/^1\. hatırlatma, Nazik — düzenleyin/));
      expect(ekran.queryByLabelText('1. hatırlatma — silin')).toBeNull();
    });

    it('ton çipi tonu ve aciliyeti birlikte yazar; acil 15 dk üstünde seçilemez', async () => {
      const { getByText, getByLabelText, getByTestId, queryByTestId } = await kur();
      fireEvent.press(getByText('Öğle'));
      fireEvent.press(getByLabelText(/^1\. hatırlatma, Nazik — düzenleyin/));
      // Gelişmiş yalnız GERÇEK tekrar / nazik dışı tonda açık başlar; kapalıysa açılır.
      if (!queryByTestId('adim-gelismis-icerik')) fireEvent.press(getByTestId('adim-gelismis'));

      // 45 dk kala: acil çipi devre dışı + açıklama.
      expect(getByText('“Acil” yalnız vaktin son 15 dakikasında seçilebilir.')).toBeTruthy();
      expect(getByLabelText('Sertlik: Acil').props.accessibilityState).toMatchObject({ disabled: true });

      fireEvent.press(getByLabelText('Sertlik: Sert'));
      expect(sonMatris().ogle.seviyeler[0]).toMatchObject({ kademe: 'sert', acilKanal: false });
      // Ton değişimi zamanlama DEĞİLDİR → yoğunluk özel olmaz.
      expect(muhafizAyarlariniGuncelle).not.toHaveBeenCalledWith({ yogunluk: 'ozel' });
    });

    it('ton geri giderse kısa not çıkar (engellemez)', async () => {
      const matris = varsayilanMatris();
      matris.yatsi.seviyeler[0].kademe = 'sert';
      const { getByText } = await kur({ matris });
      fireEvent.press(getByText('Yatsı'));
      expect(
        getByText('2. hatırlatma bir öncekinden daha yumuşak. Bilerek seçtiyseniz sorun yok.')
      ).toBeTruthy();
    });
  });

  // ── Bildirim sınırı rehberi (issue #298) ───────────────────────────────────
  describe('bildirim sınırı rehberi', () => {
    const {
      butceNesnesiOlustur,
    } = jest.requireActual('../../hooks/useBildirimButcesi');
    const { matrisKur, ISTANBUL } = jest.requireActual('../../../core/bildirim/__tests__/defterFikstur');
    const RENKLER_DURUMLU = {
      ...mockRenkler,
      birincilMetin: '#FFFFFF',
      durum: { hata: '#F44336', uyari: '#FFC107', basarili: '#4CAF50', bilgi: '#2196F3', dikkat: '#E65100' },
    };
    // Sabit an: her koşuda aynı plan (saat değil mock girdisi senaryoyu kurar).
    const SABAH = new Date(2026, 9, 13, 9, 0, 0);
    const yogunMatris = (): MuhafizMatrisi => matrisKur();

    const butceKur = (matris: MuhafizMatrisi) => {
      mockButceKutusu.deger = butceNesnesiOlustur('ios', {
        platform: 'ios',
        simdi: SABAH,
        koordinat: ISTANBUL,
        muhafiz: { aktif: true, matris },
      });
    };

    beforeEach(() => {
      (useRenkler as jest.Mock).mockReturnValue(RENKLER_DURUMLU);
    });
    afterEach(() => {
      mockButceKutusu.deger = null;
    });

    it('aşımda kart kırmızıdır ve kaç bildirimin gelmeyeceğini söyler', async () => {
      const matris = yogunMatris();
      butceKur(matris);
      const { getByTestId, getByText } = await kur({ matris, yogunluk: 'ozel' });
      expect(getByText('Bazı hatırlatmalar gelmeyecek')).toBeTruthy();
      expect(getByTestId('bildirim-butce-sayi').props.children.join('')).toMatch(/^\d+ \/ 64$/);
      expect(getByText(/en geç kurulan \d+ bildirim gelmeyecek/)).toBeTruthy();
      expect(getByTestId('bildirim-butce-cubuk', { includeHiddenElements: true }).props.style.backgroundColor).toBe('#F44336');
    });

    it('sınırın çok altında (iPhone, %75 altı) kart HİÇ görünmez (D11)', async () => {
      const hafif = matrisKur(() => ({
        seviyeler: [{ kademe: 'sert', esikDk: 10, siklik: 'birkez', kanallar: { bildirim: true }, bildirimSesi: 'varsayilan', anonsMetni: '' }],
      }));
      butceKur(hafif);
      const { queryByTestId, queryByText } = await kur({ matris: hafif });
      expect(queryByTestId('bildirim-butce-karti')).toBeNull();
      expect(queryByText('Bekleyen bildirimleriniz')).toBeNull();
    });

    it('karta dokununca kaynak dökümü ve ölçülmüş öneriler görünür', async () => {
      const matris = yogunMatris();
      butceKur(matris);
      const { getByTestId, getByText } = await kur({ matris, yogunluk: 'ozel' });
      fireEvent.press(getByTestId('bildirim-butce-karti'));
      expect(getByText('Bildirim sınırı')).toBeTruthy();
      expect(getByTestId('kaynak-muhafiz')).toBeTruthy();
      expect(getByText('ÖNERİLERİMİZ')).toBeTruthy();
      const [once, ok] = getByTestId('oneri-sayi-seyreklestir').props.children;
      expect(typeof once).toBe('number');
      expect(ok).toBe(' → ');
    });

    it('SIĞMAYAN hatırlatma EKLENMEZ; rehber nedenini gösterir, Vazgeç hiçbir şey yazmaz', async () => {
      const matris = yogunMatris();
      butceKur(matris);
      const { getByText, getByLabelText, queryByText } = await kur({ matris, yogunluk: 'ozel' });
      fireEvent.press(getByText('Yatsı'));
      (matrisiGuncelle as unknown as jest.Mock).mockClear();
      fireEvent.press(getByLabelText('Yatsı vaktine hatırlatma ekleyin'));
      expect(matrisiGuncelle).not.toHaveBeenCalled();
      expect(getByText('Bu hatırlatma sığmıyor')).toBeTruthy();
      fireEvent.press(getByLabelText('Vazgeç'));
      expect(queryByText('Bu hatırlatma sığmıyor')).toBeNull();
      expect(matrisiGuncelle).not.toHaveBeenCalled();
    });

    it('öneri tek dokunuşla uygulanır, GERİ AL eski matrisi ve yoğunluğu geri getirir', async () => {
      const matris = yogunMatris();
      butceKur(matris);
      const { getByTestId, getByLabelText, getByText } = await kur({ matris, yogunluk: 'ozel' });
      fireEvent.press(getByTestId('bildirim-butce-karti'));
      (matrisiGuncelle as unknown as jest.Mock).mockClear();
      fireEvent.press(getByLabelText('Nazik hatırlatmalar bir kez çalsın: uygulayın'));
      const yazilan = (matrisiGuncelle as unknown as jest.Mock).mock.calls.at(-1)[0] as MuhafizMatrisi;
      expect(yazilan.ogle.seviyeler[0].siklik).toBe('birkez');
      // Sert/acil adımlar AYNEN kalır.
      expect(yazilan.ogle.seviyeler[2]).toEqual(matris.ogle.seviyeler[2]);
      expect(getByText(/Nazik hatırlatmalar bir kez çalsın · \d+ bildirim/)).toBeTruthy();

      fireEvent.press(getByText('GERİ AL'));
      expect((matrisiGuncelle as unknown as jest.Mock).mock.calls.at(-1)[0]).toBe(matris);
      expect(muhafizAyarlariniGuncelle).toHaveBeenLastCalledWith({ yogunluk: 'ozel' });
    });

    it('adım detayında SIĞMAYAN değişiklik kapanışta geri alınır ve rehber açılır', async () => {
      const matris = yogunMatris();
      matris.yatsi.seviyeler[0] = { ...matris.yatsi.seviyeler[0], siklik: { herDk: 10 } };
      butceKur(matris);
      const ekran = await kur({ matris, yogunluk: 'ozel' });
      fireEvent.press(ekran.getByText('Yatsı'));
      fireEvent.press(ekran.getByLabelText(/^1\. hatırlatma, Nazik — düzenleyin/));
      fireEvent.press(ekran.getByLabelText('Tekrar aralığı azalt'));
      const sik = (matrisiGuncelle as unknown as jest.Mock).mock.calls.at(-1)[0] as MuhafizMatrisi;
      expect(sik.yatsi.seviyeler[0].siklik).toEqual({ herDk: 9 });

      // Store'un yazılanı yansıttığı an (ekran canlı state'ten okur).
      (useAppSelector as unknown as jest.Mock).mockImplementation(
        (selector: (state: ReturnType<typeof stateOlustur>) => unknown) =>
          selector(stateOlustur({ matris: sik, yogunluk: 'ozel' }))
      );
      const { MuhafizAyarlariSayfasi } = require('../MuhafizAyarlariSayfasi');
      ekran.rerender(<MuhafizAyarlariSayfasi />);

      fireEvent.press(ekran.getByLabelText('Kapat'));
      expect(ekran.getByText('Bu değişiklik sığmıyor')).toBeTruthy();
      expect((matrisiGuncelle as unknown as jest.Mock).mock.calls.at(-1)[0]).toBe(matris);
    });

    it('ekleme sayfasında öneriler sığdırınca değişiklik öneriyle BİRLİKTE yazılır', async () => {
      const matris = yogunMatris();
      butceKur(matris);
      const { getByText, getByLabelText, getAllByLabelText, queryByText } = await kur({ matris, yogunluk: 'ozel' });
      fireEvent.press(getByText('Yatsı'));
      fireEvent.press(getByLabelText('Yatsı vaktine hatırlatma ekleyin'));
      (matrisiGuncelle as unknown as jest.Mock).mockClear();
      // Önerileri sırayla uygula: sığana kadar hiçbir şey yazılmaz.
      for (let i = 0; i < 6 && queryByText('Bu hatırlatma sığmıyor'); i++) {
        fireEvent.press(getAllByLabelText(/: uygulayın$/)[0]);
      }
      expect(queryByText('Bu hatırlatma sığmıyor')).toBeNull();
      expect(matrisiGuncelle).toHaveBeenCalledTimes(1);
      const yazilan = (matrisiGuncelle as unknown as jest.Mock).mock.calls[0][0] as MuhafizMatrisi;
      expect(yazilan.yatsi.seviyeler).toHaveLength(matris.yatsi.seviyeler.length + 1);
    });
  });
});

describe('MuhafizAyarlariSayfasi — İngilizce', () => {
  const { ingilizceyeGec, turkceKalanlar } = require('../../../__tests__/yardimci/ingilizceDenetimi') as typeof import('../../../__tests__/yardimci/ingilizceDenetimi');
  const { DUZEY_ADLARI } = require('../../../core/hatirlatma/duzeyOzeti') as typeof import('../../../core/hatirlatma/duzeyOzeti');
  const YASAKLI = ['Sabah', 'Vakit', 'vakit', 'dk\\b', 'Kapat', 'Tamam', 'Hafif', 'Nazik', 'Sert\\b', 'Acil', 'Bildirim', 'Uygula'];
  const kalan = (e: ReturnType<typeof render>) => turkceKalanlar(e.toJSON() as never, YASAKLI);
  const state = (ustyaz: Record<string, unknown> = {}) => ({
    muhafiz: { aktif: true, yogunluk: 'normal', gelismisMod: false, esikler: NORMAL_ESIKLER, sikliklar: NORMAL_SIKLIKLAR, matris: varsayilanMatris(), ...ustyaz },
    konum: { konumModu: 'manuel', sonGpsGuncellemesi: null, akilliTakipAktif: false, koordinatlar: { lat: 41.0082, lng: 28.9784 } },
    vakitSayac: { ayarlar: { aktif: true, sayacBaslangicSeviyesi: 1 } },
  });
  const kur = async (ustyaz: Record<string, unknown> = {}) => {
    (useAppSelector as unknown as jest.Mock).mockImplementation((sec: (s: unknown) => unknown) => sec(state(ustyaz)));
    const { MuhafizAyarlariSayfasi } = require('../MuhafizAyarlariSayfasi');
    const ekran = render(<MuhafizAyarlariSayfasi />);
    await act(async () => { await Promise.resolve(); });
    return ekran;
  };
  let geriAl: () => void;
  beforeEach(() => {
    jest.clearAllMocks();
    ttsDurumu.destekli = true;
    ttsDurumu.hataVer = false;
    vakitKutusu.vakitler = null;
    (useNavigation as jest.Mock).mockReturnValue({ navigate: jest.fn() });
    (useRenkler as jest.Mock).mockReturnValue(mockRenkler);
    (useFeedback as jest.Mock).mockReturnValue({ butonTiklandiFeedback: jest.fn().mockResolvedValue(undefined) });
    (useAppDispatch as unknown as jest.Mock).mockReturnValue(jest.fn());
    (useAppStore as unknown as jest.Mock).mockReturnValue({ getState: () => (useAppSelector as jest.Mock)((s: unknown) => s) });
    geriAl = ingilizceyeGec();
  });
  afterEach(() => act(() => geriAl()));

  it('düzey listesi, "Kendim ayarlayayım" katı ve açık vakit kartı', async () => {
    const ekran = await kur();
    expect(kalan(ekran)).toEqual([]);
    fireEvent.press(ekran.getByTestId('kendim-ayarlayayim'));
    expect(kalan(ekran)).toEqual([]);
    fireEvent.press(ekran.getByText('Dhuhr'));
    expect(kalan(ekran)).toEqual([]);
  });

  it('kapalı muhafız ve sesli okuma onay modalı', async () => {
    expect(kalan(await kur({ aktif: false }))).toEqual([]);
    const ekran = await kur({ yogunluk: 'hafif' });
    await act(async () => { fireEvent.press(ekran.getByLabelText(new RegExp(`^${DUZEY_ADLARI.normal}\\.`))); });
    expect(ekran.getByLabelText('Turn on read aloud')).toBeTruthy();
    expect(kalan(ekran)).toEqual([]);
  });
});
