import React from 'react';
import { fireEvent, render } from '@testing-library/react-native';

jest.mock('@expo/vector-icons/FontAwesome5', () => ({ __esModule: true, default: 'FontAwesome5' }));
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }));

const mockDispatch = jest.fn();
let mockDurum = { sorunAlgilandi: true, baglam: null as string | null, tur: 'kapanma', hatirlatmaAcik: true, oturumdaGosterildi: false };
jest.mock('../../../store/hooks', () => ({
  useAppDispatch: () => mockDispatch,
  useAppSelector: (s: (st: { tani: typeof mockDurum }) => unknown) => s({ tani: mockDurum }),
}));
jest.mock('../../../store/taniSlice', () => ({
  taniModaliKapat: () => ({ type: 'kapat' }),
  hatirlatmayiGuncelle: (v: boolean) => ({ type: 'guncelle', payload: v }),
}));

import { SorunKarti } from '../SorunKarti';
import { ingilizceyeGec, turkceKalanlar } from '../../../../__tests__/yardimci/ingilizceDenetimi';

const onGoster = jest.fn();
const ciz = (etkin = true) => render(<SorunKarti etkin={etkin} onGoster={onGoster} />);

beforeEach(() => {
  jest.clearAllMocks();
  mockDurum = { sorunAlgilandi: true, baglam: null, tur: 'kapanma', hatirlatmaAcik: true, oturumdaGosterildi: false };
});

describe('SorunKarti', () => {
  test('kapanmadan sonra sorar; "Görüp gönderin" kaydı hazır sayfayı açar', () => {
    const e = ciz();
    expect(e.getByText('Uygulama son açılışta kendiliğinden kapandı')).toBeTruthy();
    fireEvent.press(e.getByText('Görüp gönderin'));
    expect(mockDispatch).toHaveBeenCalledWith({ type: 'kapat' });
    expect(onGoster).toHaveBeenCalledWith('kapandi');
  });

  test('"Şimdi değil" yalnız kapatır, "Bir daha sorulmasın" soruyu da kapatır', () => {
    const e = ciz();
    fireEvent.press(e.getByText('Şimdi değil'));
    expect(mockDispatch.mock.calls).toEqual([[{ type: 'kapat' }]]);
    fireEvent.press(e.getByText('Bir daha sorulmasın'));
    expect(mockDispatch).toHaveBeenCalledWith({ type: 'guncelle', payload: false });
    expect(onGoster).not.toHaveBeenCalled();
  });

  test('veri açılamadıysa ne olduğunu söyler', () => {
    mockDurum = { ...mockDurum, tur: 'sorun', baglam: 'Kaza sayfası yüklenemedi' };
    const e = ciz();
    expect(e.getByText('Bir sorun oluştu')).toBeTruthy();
    expect(e.getByText('Kaza sayfası yüklenemedi')).toBeTruthy();
    fireEvent.press(e.getByText('Görüp gönderin'));
    expect(onGoster).toHaveBeenCalledWith('takildi');
  });

  test('ilk kurulumda ve soru kapalıyken çıkmaz', () => {
    expect(ciz(false).toJSON()).toBeNull();
    mockDurum = { ...mockDurum, hatirlatmaAcik: false };
    expect(ciz().toJSON()).toBeNull();
  });

  test('İngilizcede Türkçe kalmaz', () => {
    const geriAl = ingilizceyeGec();
    expect(turkceKalanlar(ciz().toJSON() as never, ['Bildir', 'Onay'])).toEqual([]);
    geriAl();
  });
});
