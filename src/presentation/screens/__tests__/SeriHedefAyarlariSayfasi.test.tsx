import React from 'react';
import { cleanup, render, fireEvent, waitFor } from '@testing-library/react-native';
import { useNavigation } from '@react-navigation/native';
import { useAppDispatch, useAppSelector } from '../../store/hooks';
import { useRenkler } from '../../../core/theme';
import { useFeedback } from '../../../core/feedback';
import { seriyiSifirla } from '../../store/seriSlice';
import { ingilizceyeGec, turkceKalanlar } from '../../../__tests__/yardimci/ingilizceDenetimi';

// Mocklar
// `useRoute` + `useFocusEffect` ZORUNLU: sayfa artık arama vurgusu için
// `useVurguKurulumu`/`AyarCapasi` kullanıyor. Eksik bırakılırsa ikisi de
// undefined olur ve sayfa render'da çöker (AGENTS.md'de kayıtlı tuzak).
jest.mock('@react-navigation/native', () => ({
  useNavigation: jest.fn(),
  useRoute: () => ({ params: undefined }),
  useFocusEffect: (cb: () => void | (() => void)) => {
    const ReactModulu = require('react');
    ReactModulu.useEffect(cb, [cb]);
  },
  CommonActions: { reset: jest.fn((arg) => ({ type: 'RESET', payload: arg })) },
}));
jest.mock('@react-native-async-storage/async-storage', () => ({
  removeItem: jest.fn().mockResolvedValue(undefined),
}));
jest.mock('../../store/hooks');
jest.mock('../../../core/theme', () => ({ useRenkler: jest.fn() }));
jest.mock('../../../core/feedback', () => ({ useFeedback: jest.fn() }));
jest.mock('../../store/seriSlice', () => ({
  seriAyarlariniGuncelle: jest.fn((arg) => ({ type: 'seri/ayar', payload: arg })),
  seriyiSifirla: jest.fn(() => ({ type: 'seri/sifirla' })),
  ozelGunModuDurumunuGuncelle: jest.fn((arg) => ({ type: 'seri/ozelMod', payload: arg })),
  ozelGunBaslat: jest.fn((arg) => ({ type: 'seri/ozelBaslat', payload: arg })),
}));
// OzelGunTakvimi modal'ını sade bir bileşene indir (takvim iç bağımlılıklarından kaçın)
jest.mock('../../components', () => ({
  OzelGunTakvimi: () => null,
}));
jest.mock('@expo/vector-icons/FontAwesome5', () => {
  const { Text } = require('react-native');
  return (props: any) => <Text>{props.name}</Text>;
});
// BildirimModali barrel import'u (@expo/vector-icons) için de mock gerekir
jest.mock('@expo/vector-icons', () => {
  const { Text } = require('react-native');
  return { FontAwesome5: (props: any) => <Text>{props.name}</Text> };
});
// BildirimModali içindeki donanım geri tuşu hook'u: pasif geç
jest.mock('../../hooks/useDonanimGeriTusu', () => ({
  useDonanimGeriTusu: jest.fn(),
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
  basarili: '#10b981',
  durum: { basarili: '#4CAF50', uyari: '#FFC107', hata: '#F44336', bilgi: '#2196F3', dikkat: '#E65100', tehlike: '#C62828' },
};

describe('SeriHedefAyarlariSayfasi', () => {
  const dispatchMock = jest.fn((_eylem?: unknown) => ({ unwrap: (): Promise<void> => Promise.resolve() }));

  const seriState = {
    ayarlar: { tamGunEsigi: 4 },
    ozelGunAyarlari: { ozelGunModuAktif: false, aktifOzelGun: null },
  };

  beforeEach(() => {
    jest.clearAllMocks();
    (useNavigation as jest.Mock).mockReturnValue({ dispatch: jest.fn() });
    (useRenkler as jest.Mock).mockReturnValue(mockRenkler);
    (useFeedback as jest.Mock).mockReturnValue({
      butonTiklandiFeedback: jest.fn().mockResolvedValue(undefined),
    });
    (useAppDispatch as unknown as jest.Mock).mockReturnValue(dispatchMock);
    (useAppSelector as unknown as jest.Mock).mockImplementation((selector: any) =>
      selector({ seri: seriState })
    );
  });

  // require burada — mock'lar kurulduktan sonra modül yüklensin
  const SayfaYukle = () => {
    const { SeriHedefAyarlariSayfasi } = require('../SeriHedefAyarlariSayfasi');
    return render(<SeriHedefAyarlariSayfasi />);
  };

  it('hatasız render olur', () => {
    const { getByText } = SayfaYukle();
    expect(getByText('Tam Gün Eşiği')).toBeTruthy();
    expect(getByText('Seri Verilerini Sıfırla')).toBeTruthy();
  });

  it('"Seri Verilerini Sıfırla"ya basınca onay modalı (Alert DEĞİL) açılır', () => {
    const { getByText } = SayfaYukle();
    fireEvent.press(getByText('Seri Verilerini Sıfırla'));
    // Tema-uyumlu onay modalı görünmeli
    expect(getByText('Seri Sıfırla')).toBeTruthy();
    expect(getByText(/geri alınamaz/)).toBeTruthy();
    // Yıkıcı birincil eylem etiketi
    expect(getByText('Sıfırla')).toBeTruthy();
  });

  it('onay modalında "Sıfırla"ya basınca seriyiSifirla dispatch edilir ve başarı modalı gösterilir', async () => {
    const { getByText, getByLabelText } = SayfaYukle();
    fireEvent.press(getByText('Seri Verilerini Sıfırla'));
    fireEvent.press(getByLabelText('Sıfırla'));

    expect(seriyiSifirla).toHaveBeenCalledTimes(1);
    expect(dispatchMock).toHaveBeenCalledWith({ type: 'seri/sifirla' });

    await waitFor(() => {
      expect(getByText('Seri verileriniz sıfırlandı.')).toBeTruthy();
    });
  });

  it('sıfırlama diske yazılamazsa başarı değil hata gösterilir', async () => {
    dispatchMock.mockReturnValueOnce({ unwrap: () => Promise.reject(new Error('disk')) });
    const { getByText, getByLabelText, queryByText } = SayfaYukle();
    fireEvent.press(getByText('Seri Verilerini Sıfırla'));
    fireEvent.press(getByLabelText('Sıfırla'));
    await waitFor(() => expect(getByText('Bir hata oluştu')).toBeTruthy());
    expect(queryByText('Seri verileriniz sıfırlandı.')).toBeNull();
  });

  it('onay modalında "İptal"e basınca sıfırlama yapılmaz', () => {
    const { getByText, getByLabelText } = SayfaYukle();
    fireEvent.press(getByText('Seri Verilerini Sıfırla'));
    fireEvent.press(getByLabelText('İptal'));
    expect(seriyiSifirla).not.toHaveBeenCalled();
  });

  it('kurulum ve özel gün bu sayfada YOK (Yardım / Hatırlatmalar sayfalarına taşındı)', () => {
    const { queryByText } = SayfaYukle();
    expect(queryByText('Kurulum Sihirbazını Yeniden Çalıştır')).toBeNull();
    expect(queryByText(/Özel gün/)).toBeNull();
  });

  describe('İngilizce', () => {
    const YASAKLI = ['Seri', 'Tam', 'vakit', 'HEDEF', 'Tamam', 'rozet', 'puan'];
    let geriAl: () => void;
    beforeEach(() => {
      geriAl = ingilizceyeGec();
    });
    afterEach(() => {
    // Önce ağaçları kaldır: dil geri dönerken takılı ekranlar act dışında yeniden çizilmesin.
    cleanup();
    geriAl();
  });

    it('sayfa ve sıfırlama onayı İngilizce çizilir', async () => {
      const r = SayfaYukle();
      expect(r.getByText('Full-day threshold')).toBeTruthy();
      expect(r.getByText('4 prayers')).toBeTruthy();
      expect(turkceKalanlar(r.toJSON() as never, YASAKLI)).toEqual([]);
      fireEvent.press(r.getByText('Reset streak data'));
      expect(r.getByText('Reset streak')).toBeTruthy();
      expect(turkceKalanlar(r.toJSON() as never, YASAKLI)).toEqual([]);
      fireEvent.press(r.getByLabelText('Reset'));
      await waitFor(() => expect(r.getByText('Your streak data has been reset.')).toBeTruthy());
    });
  });
});
