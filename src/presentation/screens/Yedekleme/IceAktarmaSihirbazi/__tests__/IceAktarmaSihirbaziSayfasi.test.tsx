/**
 * İçe Aktarma Sihirbazı testleri — kritik akış doğrulaması.
 *
 * Doğrulanan senaryolar:
 *  (1) Geçerli dosya seçilince karşılaştırma ekranı görünür.
 *  (2) "Akıllı birleştir" + "Devam Edin" → iceAktarmayiUygula dört alanı 'akilli'
 *      seçimleriyle dispatch eder.
 *  (3) Bozuk dosya (zarfiCoz → null) → kibar hata ekranı.
 *
 * Mimari: store hook'ları, servisler ve dosya seçimi mock'lanır (Yedekleme test
 * deseni); gerçek Redux store kurulmaz.
 */
import * as React from 'react';
import { act, render, fireEvent, waitFor } from '@testing-library/react-native';
import { IceAktarmaSihirbaziSayfasi } from '../IceAktarmaSihirbaziSayfasi';

import { useNavigation } from '@react-navigation/native';
import * as DocumentPicker from 'expo-document-picker';
import { useRenkler } from '../../../../../core/theme';
import { useFeedback } from '../../../../../core/feedback';
import { useAppDispatch, useAppSelector } from '../../../../store/hooks';
import { iceAktarmayiUygula } from '../../../../store/yedeklemeSlice';
import { zarfiCoz, mevcutVeriyiTopla } from '../../../../../domain/services/YedeklemeServisi';
import { farkCikar, telefonBosMu } from '../../../../../domain/services/YedekBirlestirmeServisi';
import type { YedekPayload, FarkOzeti } from '../../../../../core/types';
import { AZAMI_YEDEK_DOSYASI_BAYT } from '../../../../../core/yedek/yedekPayloadDogrula';
import { ingilizceyeGec, turkceKalanlar } from '../../../../../__tests__/yardimci/ingilizceDenetimi';
import { CozmeHatasiAdimi, CozumleniyorAdimi, GeriYukleAdimi, OzetAdimi, UygulamaHatasiAdimi, UygulaniyorAdimi } from '../adimlar';

// ─── Mocklar ──────────────────────────────────────────────────────────────────

jest.mock('@react-navigation/native');
jest.mock('expo-document-picker', () => ({ getDocumentAsync: jest.fn() }));

// expo-file-system/legacy → readAsStringAsync içerik döndürür.
const mockDosyaIcerik = jest.fn();
const mockBilgi = jest.fn();
const mockSil = jest.fn(async () => undefined);
const mockKopyala = jest.fn();
jest.mock('expo-file-system/legacy', () => ({
  readAsStringAsync: (...args: unknown[]) => mockDosyaIcerik(...args),
  getInfoAsync: (...args: unknown[]) => mockBilgi(...args),
  deleteAsync: (...args: unknown[]) => mockSil(...(args as [])),
  copyAsync: (...args: unknown[]) => mockKopyala(...args),
  cacheDirectory: 'file:///cache/',
  EncodingType: { UTF8: 'utf8' },
}));

jest.mock('../../../../../core/theme', () => ({ useRenkler: jest.fn() }));
jest.mock('../../../../../core/feedback', () => ({ useFeedback: jest.fn() }));
jest.mock('../../../../store/hooks', () => ({
  useAppDispatch: jest.fn(),
  useAppSelector: jest.fn(),
}));
jest.mock('../../../../store/seriSlice', () => ({ kutlamalariTemizle: () => ({ type: 'seri/kutlamalariTemizle' }) }));
jest.mock('../../../../store/yedeklemeSlice', () => ({
  iceAktarmayiUygula: jest.fn((arg) => ({ type: 'yedekleme/iceAktar', payload: arg })),
  durumuSifirla: jest.fn(() => ({ type: 'yedekleme/durumuSifirla' })),
}));
jest.mock('../../../../../domain/services/YedeklemeServisi', () => ({
  zarfiCoz: jest.fn(),
  mevcutVeriyiTopla: jest.fn(),
}));
jest.mock('../../../../../domain/services/YedekBirlestirmeServisi', () => ({
  farkCikar: jest.fn(),
  telefonBosMu: jest.fn(),
}));
// Donanım geri tuşu hook'u: testte no-op.
jest.mock('../../../../hooks/useDonanimGeriTusu', () => ({
  useDonanimGeriTusu: jest.fn(),
}));
jest.mock('@expo/vector-icons', () => {
  const { Text } = require('react-native');
  return { FontAwesome5: (props: { name: string }) => <Text>{props.name}</Text> };
});
// Kaynak alt yol import'u kullanır (denetim D-20) → kök mock'u alt yola da yansıt.
jest.mock('@expo/vector-icons/FontAwesome5', () => ({ __esModule: true, default: jest.requireMock('@expo/vector-icons').FontAwesome5 }));
jest.mock('@expo/vector-icons/MaterialIcons', () => ({ __esModule: true, default: jest.requireMock('@expo/vector-icons').MaterialIcons }));

// ─── Sahte veri ────────────────────────────────────────────────────────────────

const sahtePayload: YedekPayload = {
  namazGunleri: { '2026-06-10': { sabah: true }, '2026-06-11': { ogle: true } },
  kilinanVakitler: {},
  seri: null,
  rozetler: [],
  seviye: null,
  bonusPuan: 0,
  istatistik: { toplamKilinan: 2, mukemmelGun: 0, toparlanma: 0 },
  kaza: null,
  kazaTempo: {},
  ayarlar: {},
};

const sahteFark: FarkOzeti = {
  gelenGunSayisi: 2,
  mevcutGunSayisi: 1,
  cakisanGunSayisi: 1,
  rozetVar: false,
  kazaVar: false,
  ayarVar: false,
};

const mockRenkler = {
  arkaplan: '#ffffff',
  kartArkaplan: '#f0f0f0',
  metin: '#111111',
  metinIkincil: '#666666',
  sinir: '#cccccc',
  basarili: '#10b981',
  uyari: '#f59e0b',
  hata: '#ef4444',
  bilgi: '#3b82f6',
  birincil: '#2563eb',
  birincilMetin: '#ffffff',
};

describe('IceAktarmaSihirbaziSayfasi', () => {
  const mockNavigation = { goBack: jest.fn(), navigate: jest.fn(), getParent: jest.fn() };
  const mockDispatch = jest.fn();

  // İçe aktarma durumu (selector mock'u bunu okur).
  let yedeklemeDurumu: {
    durum: string;
    hata: string | null;
    sonOzet: { yazilanAnahtarSayisi: number } | null;
  };

  beforeEach(() => {
    jest.clearAllMocks();
    yedeklemeDurumu = { durum: 'bosta', hata: null, sonOzet: null };

    (useNavigation as jest.Mock).mockReturnValue(mockNavigation);
    (useRenkler as jest.Mock).mockReturnValue(mockRenkler);
    (useFeedback as jest.Mock).mockReturnValue({
      butonTiklandiFeedback: jest.fn().mockResolvedValue(undefined),
      hataFeedback: jest.fn().mockResolvedValue(undefined),
    });
    (useAppDispatch as unknown as jest.Mock).mockReturnValue(mockDispatch);
    (useAppSelector as unknown as jest.Mock).mockImplementation(
      (selector: (s: { yedekleme: typeof yedeklemeDurumu }) => unknown) =>
        selector({ yedekleme: yedeklemeDurumu })
    );

    (mevcutVeriyiTopla as jest.Mock).mockResolvedValue({ namazGunleri: {} });
    (farkCikar as jest.Mock).mockReturnValue(sahteFark);
    (telefonBosMu as jest.Mock).mockReturnValue(false);
    mockBilgi.mockResolvedValue({ exists: true, size: 100 });
    mockSil.mockResolvedValue(undefined);
  });

  it('açılışta dosya seçim ekranını gösterir', () => {
    const { getByText } = render(<IceAktarmaSihirbaziSayfasi />);
    expect(getByText('Yedek Dosyanızı Seçin')).toBeTruthy();
    expect(getByText('Dosya Seçin')).toBeTruthy();
  });

  it('geçerli dosya seçilince karşılaştırma ekranı görünür', async () => {
    (DocumentPicker.getDocumentAsync as jest.Mock).mockResolvedValue({
      canceled: false,
      assets: [{ uri: 'file:///yedek.json' }],
    });
    mockDosyaIcerik.mockResolvedValue('{"bicim":"namaz-akisi-yedek"}');
    (zarfiCoz as jest.Mock).mockResolvedValue(sahtePayload);

    const { getByText } = render(<IceAktarmaSihirbaziSayfasi />);
    fireEvent.press(getByText('Dosya Seçin'));

    await waitFor(() => {
      expect(getByText('Yedeğiniz Hazır')).toBeTruthy();
    });
    // Önerilen strateji ve devam butonu görünür.
    expect(getByText('Akıllı birleştir')).toBeTruthy();
    expect(getByText('Devam Edin')).toBeTruthy();
    expect(zarfiCoz).toHaveBeenCalledWith('{"bicim":"namaz-akisi-yedek"}');
  });

  it('"Akıllı birleştir" + "Devam Edin" → dört alanı akilli ile dispatch eder', async () => {
    (DocumentPicker.getDocumentAsync as jest.Mock).mockResolvedValue({
      canceled: false,
      assets: [{ uri: 'file:///yedek.json' }],
    });
    mockDosyaIcerik.mockResolvedValue('{"x":1}');
    (zarfiCoz as jest.Mock).mockResolvedValue(sahtePayload);

    const { getByText } = render(<IceAktarmaSihirbaziSayfasi />);
    fireEvent.press(getByText('Dosya Seçin'));
    await waitFor(() => expect(getByText('Yedeğiniz Hazır')).toBeTruthy());

    // "Akıllı birleştir" zaten varsayılan seçili; doğrudan devam.
    fireEvent.press(getByText('Devam Edin'));

    await waitFor(() => {
      expect(iceAktarmayiUygula).toHaveBeenCalledTimes(1);
    });
    expect(iceAktarmayiUygula).toHaveBeenCalledWith({
      payload: sahtePayload,
      secimler: { namaz: 'akilli', puan: 'akilli', kaza: 'akilli', ayarlar: 'akilli' },
      seriyiOnar: true,
    });
    expect(mockDispatch).toHaveBeenCalled();
  });

  it('bozuk dosya (zarfiCoz → null) → kibar hata ekranı gösterir', async () => {
    (DocumentPicker.getDocumentAsync as jest.Mock).mockResolvedValue({
      canceled: false,
      assets: [{ uri: 'file:///bozuk.json' }],
    });
    mockDosyaIcerik.mockResolvedValue('bozuk-icerik');
    (zarfiCoz as jest.Mock).mockResolvedValue(null);

    const { getByText } = render(<IceAktarmaSihirbaziSayfasi />);
    fireEvent.press(getByText('Dosya Seçin'));

    await waitFor(() => {
      expect(getByText('Dosya Okunamadı')).toBeTruthy();
    });
    expect(getByText('Dosya Seçin')).toBeTruthy();
    expect(getByText('Vazgeçin')).toBeTruthy();
    expect(iceAktarmayiUygula).not.toHaveBeenCalled();
  });

  it('eski sürümün yedeği iPhone\'da: nedeni söyler, düğme dosya seçiciyi yeniden açar', async () => {
    const sec = DocumentPicker.getDocumentAsync as jest.Mock;
    sec.mockResolvedValue({ canceled: false, assets: [{ uri: 'file:///eski.json' }] });
    mockDosyaIcerik.mockResolvedValue('eski');
    (zarfiCoz as jest.Mock).mockResolvedValue('eskiSurum');

    const { getByText, queryByText } = render(<IceAktarmaSihirbaziSayfasi />);
    fireEvent.press(getByText('Dosya Seçin'));
    await waitFor(() => expect(getByText(/eski bir sürümüyle oluşturulmuş/)).toBeTruthy());
    expect(queryByText(/biçimindedir/)).toBeNull();
    const once = sec.mock.calls.length;
    fireEvent.press(getByText('Dosya Seçin'));
    await waitFor(() => expect(sec.mock.calls.length).toBe(once + 1));
  });

  it('NÖBETÇİ (B-3): sınırı aşan dosya belleğe ALINMADAN aynı hata ekranına düşer', async () => {
    (DocumentPicker.getDocumentAsync as jest.Mock).mockResolvedValue({
      canceled: false,
      assets: [{ uri: 'file:///dev.json', size: AZAMI_YEDEK_DOSYASI_BAYT + 1 }],
    });

    const { getByText } = render(<IceAktarmaSihirbaziSayfasi />);
    fireEvent.press(getByText('Dosya Seçin'));

    await waitFor(() => {
      expect(getByText('Dosya Okunamadı')).toBeTruthy();
    });
    expect(mockDosyaIcerik).not.toHaveBeenCalled();
    expect(zarfiCoz).not.toHaveBeenCalled();
  });

  it('sınırın tam üstündeki ve boyutu bilinmeyen dosya ENGELLENMEZ', async () => {
    mockDosyaIcerik.mockResolvedValue('zarf-icerik');
    (zarfiCoz as jest.Mock).mockResolvedValue(sahtePayload);
    (farkCikar as jest.Mock).mockReturnValue(sahteFark);

    for (const size of [AZAMI_YEDEK_DOSYASI_BAYT, undefined]) {
      (zarfiCoz as jest.Mock).mockClear();
      (DocumentPicker.getDocumentAsync as jest.Mock).mockResolvedValue({
        canceled: false,
        assets: [{ uri: 'file:///yedek.json', size }],
      });
      const { getByText, unmount } = render(<IceAktarmaSihirbaziSayfasi />);
      fireEvent.press(getByText('Dosya Seçin'));
      await waitFor(() => {
        expect(zarfiCoz).toHaveBeenCalledWith('zarf-icerik');
      });
      unmount();
    }
  });

  it('kullanıcı dosya seçimini iptal edince adımda kalır', async () => {
    (DocumentPicker.getDocumentAsync as jest.Mock).mockResolvedValue({
      canceled: true,
      assets: null,
    });

    const { getByText, queryByText } = render(<IceAktarmaSihirbaziSayfasi />);
    fireEvent.press(getByText('Dosya Seçin'));

    await waitFor(() => {
      expect(zarfiCoz).not.toHaveBeenCalled();
    });
    expect(getByText('Yedek Dosyanızı Seçin')).toBeTruthy();
    expect(queryByText('Yedeğiniz Hazır')).toBeNull();
  });

  it('dosyayla açılınca seçici sorulmaz; boş telefonda yöntem de sorulmaz', async () => {
    (telefonBosMu as jest.Mock).mockReturnValue(true);
    mockDosyaIcerik.mockResolvedValue('zarf');
    (zarfiCoz as jest.Mock).mockResolvedValue(sahtePayload);
    const sayfa = <IceAktarmaSihirbaziSayfasi route={{ params: { uri: 'content://indirilenler/1', an: 1 } }} />;
    const e = render(sayfa);
    await waitFor(() => expect(e.getByText('Yedekten geri yükleyin')).toBeTruthy());
    expect(DocumentPicker.getDocumentAsync).not.toHaveBeenCalled();
    // NÖBETÇİ: okuyucu `content://` adresini reddeder, önce kopyalanır.
    const kopya = 'file:///cache/gelen-yedek.json';
    expect(mockKopyala).toHaveBeenCalledWith({ from: 'content://indirilenler/1', to: kopya });
    expect(mockDosyaIcerik.mock.calls[0][0]).toBe(kopya);
    expect(mockSil).toHaveBeenCalledWith(kopya, { idempotent: true });
    expect(e.queryByText('Akıllı birleştir')).toBeNull();

    fireEvent.press(e.getByText('Yedekten geri yükleyin'));
    await waitFor(() => expect(iceAktarmayiUygula).toHaveBeenCalledTimes(1));
    expect((iceAktarmayiUygula as unknown as jest.Mock).mock.calls[0][0].secimler).toEqual({
      namaz: 'akilli', puan: 'akilli', kaza: 'akilli', ayarlar: 'uzerineYaz',
    });

    yedeklemeDurumu = { durum: 'tamam', hata: null, sonOzet: { yazilanAnahtarSayisi: 3 } };
    e.rerender(React.cloneElement(sayfa));
    await waitFor(() => expect(e.getByText('Bugüne geçin')).toBeTruthy());
    const kok = { navigate: jest.fn() };
    mockNavigation.getParent.mockReturnValue(kok);
    fireEvent.press(e.getByText('Bugüne geçin'));
    expect(mockNavigation.goBack).toHaveBeenCalled();
    expect(kok.navigate).toHaveBeenCalledWith('AnaSayfa');
    // NÖBETÇİ: yedekle geri gelen seviye ana ekranda "yeni seviye" diye kutlanmaz.
    expect(mockDispatch).toHaveBeenCalledWith({ type: 'seri/kutlamalariTemizle' });
  });

  it('NÖBETÇİ: dokunulan dosya sınırı aşıyorsa belleğe alınmaz', async () => {
    mockBilgi.mockResolvedValue({ exists: true, size: AZAMI_YEDEK_DOSYASI_BAYT + 1 });
    const e = render(<IceAktarmaSihirbaziSayfasi route={{ params: { uri: 'content://dev', an: 1 } }} />);
    await waitFor(() => expect(e.getByText('Dosya Okunamadı')).toBeTruthy());
    expect(mockDosyaIcerik).not.toHaveBeenCalled();
  });

  it('"hemen seçin" dosya seçiciyi kendiliğinden bir kez açar; iPhone kopyası okununca silinir', async () => {
    (DocumentPicker.getDocumentAsync as jest.Mock).mockResolvedValue({ canceled: true, assets: null });
    const e = render(<IceAktarmaSihirbaziSayfasi route={{ params: { hemenSec: true } }} />);
    await waitFor(() => expect(DocumentPicker.getDocumentAsync).toHaveBeenCalledTimes(1));
    expect(e.getByText('Dosya Seçin')).toBeTruthy();
    e.unmount();

    mockDosyaIcerik.mockResolvedValue('zarf');
    (zarfiCoz as jest.Mock).mockResolvedValue(sahtePayload);
    const uri = 'file:///Documents/Inbox/yedek.json';
    render(<IceAktarmaSihirbaziSayfasi route={{ params: { uri, an: 2 } }} />);
    await waitFor(() => expect(mockSil).toHaveBeenCalledWith(uri, { idempotent: true }));
  });

  describe('İngilizce', () => {
    const YASAKLI = ['Yedek', 'Dosya', 'Tamam', 'Geri', 'Akilli', 'Eksikler', 'Vazge', 'Namaz\\b', 'Puan', 'Kaza\\b'];
    // Marka adı ("Namaz Akışı") her dilde aynı kalır.
    const kalan = (agac: unknown) =>
      turkceKalanlar(agac as never, YASAKLI).filter((m) => turkceKalanlar(m.replace(/Namaz Akışı/g, ''), YASAKLI).length > 0);
    let geriAl: () => void;
    beforeEach(() => {
      geriAl = ingilizceyeGec();
    });
    afterEach(() => act(() => geriAl()));

    it('dosya seçimi, karşılaştırma ve gelişmiş birleştirme İngilizce', async () => {
      (DocumentPicker.getDocumentAsync as jest.Mock).mockResolvedValue({ canceled: false, assets: [{ uri: 'file:///yedek.json' }] });
      mockDosyaIcerik.mockResolvedValue('{"x":1}');
      (zarfiCoz as jest.Mock).mockResolvedValue(sahtePayload);
      const e = render(<IceAktarmaSihirbaziSayfasi />);
      expect(kalan(e.toJSON())).toEqual([]);
      fireEvent.press(e.getByText('Choose file'));
      await waitFor(() => expect(e.getByText('Your backup is ready')).toBeTruthy());
      expect(e.getByText('Your device currently has prayer records for 1 day.')).toBeTruthy();
      expect(kalan(e.toJSON())).toEqual([]);
      fireEvent.press(e.getByLabelText('Advanced'));
      await waitFor(() => expect(e.getByText('Advanced merge')).toBeTruthy());
      expect(kalan(e.toJSON())).toEqual([]);
    });

    it('ara ve son adımlar İngilizce', () => {
      for (const el of [
        <CozumleniyorAdimi renkler={mockRenkler as never} />,
        <CozmeHatasiAdimi renkler={mockRenkler as never} />,
        <CozmeHatasiAdimi renkler={mockRenkler as never} eskiSurum />,
        <UygulaniyorAdimi renkler={mockRenkler as never} />,
        <UygulamaHatasiAdimi renkler={mockRenkler as never} hata={null} />,
        <OzetAdimi renkler={mockRenkler as never} yazilanAnahtarSayisi={3} />,
        <OzetAdimi renkler={mockRenkler as never} yazilanAnahtarSayisi={3} sade />,
        <GeriYukleAdimi renkler={mockRenkler as never} fark={{ ...sahteFark, kazaVar: true, rozetVar: true, ayarVar: true }} />,
      ]) {
        const e = render(el);
        expect(kalan(e.toJSON())).toEqual([]);
        e.unmount();
      }
    });
  });
});
