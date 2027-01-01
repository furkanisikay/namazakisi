import React from 'react';
import { Linking } from 'react-native';
import { fireEvent, render } from '@testing-library/react-native';
import { HakkindaSayfasi } from '../HakkindaSayfasi';
import { useAppDispatch, useAppSelector } from '../../store/hooks';
import { useRenkler } from '../../../core/theme';
import { guvenilirSurumBaglantisiMi } from '../../../domain/services/GuncellemeServisi';
import { metin } from '../../../core/dil/aktifDil';
import { UYGULAMA } from '../../../core/constants/UygulamaSabitleri';
import { ingilizceyeGec, turkceKalanlar } from '../../../__tests__/yardimci/ingilizceDenetimi';

jest.mock('../../store/hooks');
jest.mock('../../../core/theme', () => ({ useRenkler: jest.fn() }));
jest.mock('../../store/guncellemeSlice', () => ({
  guncellemeKontrolEt: jest.fn((arg) => ({ type: 'guncelleme/kontrolEt', payload: arg })),
}));
jest.mock('../../../domain/services/GuncellemeServisi', () => ({
  guvenilirSurumBaglantisiMi: jest.fn(() => true),
}));
jest.mock('@expo/vector-icons/FontAwesome5', () => {
  const { Text } = require('react-native');
  return (props: { name: string }) => <Text>{props.name}</Text>;
});
jest.mock('@expo/vector-icons/MaterialIcons', () => {
  const { Text } = require('react-native');
  return (props: { name: string }) => <Text>{`mi:${props.name}`}</Text>;
});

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
};

const guncellemeState = {
  kontrolEdiliyor: false,
  guncellemeMevcut: false,
  bilgi: null,
};

describe('HakkindaSayfasi', () => {
  beforeEach(() => {
    (useRenkler as jest.Mock).mockReturnValue(mockRenkler);
    (useAppDispatch as jest.Mock).mockReturnValue(jest.fn());
    (useAppSelector as jest.Mock).mockImplementation(
      (selector: (state: { guncelleme: typeof guncellemeState }) => unknown) =>
        selector({ guncelleme: guncellemeState })
    );
  });

  it("'Debug Logları' metni artık render edilmez", () => {
    const { queryByText } = render(<HakkindaSayfasi />);
    expect(queryByText('Debug Logları')).toBeNull();
  });

  it("'Tanı ve Geri Bildirim' metni artık render edilmez", () => {
    const { queryByText } = render(<HakkindaSayfasi />);
    expect(queryByText('Tanı ve Geri Bildirim')).toBeNull();
  });

  it("'Güncelleme Kontrolü' hâlâ render edilir (regresyon nöbetçisi)", () => {
    const { getByText } = render(<HakkindaSayfasi />);
    expect(getByText('Güncelleme Kontrolü')).toBeTruthy();
  });

  it('hareket kaydının atfı görünür (CC BY 4.0 zorunluluğu)', () => {
    expect(render(<HakkindaSayfasi />).getByText(/TÜBİTAK Aperta \(CC BY 4\.0\)/)).toBeTruthy();
  });

  it('denetim başarısızsa "güncel" yazmaz, yeniden denemeye çağırır', () => {
    (useAppSelector as jest.Mock).mockImplementation((selector: (state: { guncelleme: unknown }) => unknown) =>
      selector({ guncelleme: { ...guncellemeState, hata: 'x' } })
    );
    const { queryByText, getByText } = render(<HakkindaSayfasi />);
    expect(queryByText(metin().genel.hakkinda.guncel)).toBeNull();
    expect(getByText(metin().ortak.tekrarDeneyin)).toBeTruthy();
  });

  it('sürüm metni render edilir', () => {
    const { getByText } = render(<HakkindaSayfasi />);
    expect(getByText(UYGULAMA.VERSIYON)).toBeTruthy();
  });
});

// NÖBETÇİ (denetim B-6): "İndir" yalnız yol denetimli doğrulayıcıdan geçen bağlantıyı açar.
describe('HakkindaSayfasi — güncelleme indirme bağlantısı', () => {
  const baglanti = 'https://github.com/kotu/repo/releases/download/v9/kotu.apk';
  let openURL: jest.SpyInstance;

  beforeEach(() => {
    openURL = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
    (guvenilirSurumBaglantisiMi as jest.Mock).mockReset();
    (useRenkler as jest.Mock).mockReturnValue(mockRenkler);
    (useAppDispatch as jest.Mock).mockReturnValue(jest.fn());
    (useAppSelector as jest.Mock).mockImplementation(
      (selector: (state: { guncelleme: unknown }) => unknown) =>
        selector({
          guncelleme: {
            kontrolEdiliyor: false,
            guncellemeMevcut: true,
            bilgi: {
              yeniVersiyon: '99.0.0',
              mevcutVersiyon: UYGULAMA.VERSIYON,
              degisiklikNotlari: '',
              indirmeBaglantisi: baglanti,
              yayinTarihi: '',
              kaynak: 'github',
              zorunluMu: false,
            },
          },
        })
    );
  });
  afterEach(() => openURL.mockRestore());

  it('doğrulayıcı reddederse bağlantı AÇILMAZ', () => {
    (guvenilirSurumBaglantisiMi as jest.Mock).mockReturnValue(false);
    const { getByLabelText } = render(<HakkindaSayfasi />);

    fireEvent.press(getByLabelText(metin().genel.hakkinda.indirErisim));

    expect(guvenilirSurumBaglantisiMi).toHaveBeenCalledWith(baglanti);
    expect(openURL).not.toHaveBeenCalled();
  });

  it('doğrulayıcı kabul ederse bağlantı açılır', () => {
    (guvenilirSurumBaglantisiMi as jest.Mock).mockReturnValue(true);
    const { getByLabelText } = render(<HakkindaSayfasi />);

    fireEvent.press(getByLabelText(metin().genel.hakkinda.indirErisim));

    expect(openURL).toHaveBeenCalledWith(baglanti);
  });
});

describe('HakkindaSayfasi — İngilizce', () => {
  let geriAl: () => void;
  beforeEach(() => {
    geriAl = ingilizceyeGec();
    (useRenkler as jest.Mock).mockReturnValue(mockRenkler);
    (useAppDispatch as jest.Mock).mockReturnValue(jest.fn());
    (useAppSelector as jest.Mock).mockImplementation(
      (selector: (state: { guncelleme: typeof guncellemeState }) => unknown) =>
        selector({ guncelleme: guncellemeState })
    );
  });
  afterEach(() => geriAl());

  it('sayfada Türkçe metin kalmaz (marka ve geliştirici adı hariç)', () => {
    const e = render(<HakkindaSayfasi />);
    expect(turkceKalanlar(e.toJSON() as never, ['Versiyon', 'Kapat', 'Yeni'])).toEqual([]);
    expect(e.getByText('Check for updates')).toBeTruthy();
    expect(e.getByText('Daily prayer tracking app')).toBeTruthy();
  });
});
