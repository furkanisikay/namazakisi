import React from 'react';
import { act, fireEvent, render, waitFor } from '@testing-library/react-native';
import { AnaEkranaEkleKarti } from '../AnaEkranaEkleKarti';
import { ingilizceyeGec, turkceKalanlar } from '../../../../__tests__/yardimci/ingilizceDenetimi';

jest.mock('../../../../core/theme', () => ({
    useRenkler: () => ({ arkaplan: '#fff', kartArkaplan: '#eee', birincil: '#4CAF50', birincilMetin: '#fff', metin: '#333', sinir: '#ccc' }),
}));
jest.mock('../../../../core/feedback', () => ({ useFeedback: () => ({ butonTiklandiFeedback: jest.fn().mockResolvedValue(undefined) }) }));
jest.mock('@expo/vector-icons/FontAwesome5', () => () => null);
jest.mock('../../../hooks/useHareketAzalt', () => ({ useHareketAzalt: () => true }));
const mockBildirim = jest.fn();
jest.mock('../../common/KisaBildirim', () => ({ kisaBildirimGoster: (...a: unknown[]) => mockBildirim(...a) }));
const mockGoster = jest.fn();
const mockEkle = jest.fn();
jest.mock('../../../../domain/services/namazKutusu', () => ({
    kutuKartiGosterilsinMi: () => mockGoster(),
    kutuOnizlemesi: jest.fn().mockResolvedValue(null),
    kutuEkle: (ad: string) => mockEkle(ad),
}));

let geriAl: () => void;
beforeEach(() => {
    mockBildirim.mockReset();
    mockEkle.mockReset().mockResolvedValue(true);
    mockGoster.mockReset().mockResolvedValue(true);
    geriAl = ingilizceyeGec();
});
afterEach(() => act(() => geriAl()));

it('ana ekran uygulamadan eklemeyi desteklemiyorsa çizilmez', async () => {
    mockGoster.mockResolvedValue(false);
    const e = render(<AnaEkranaEkleKarti />);
    await act(async () => undefined);
    expect(e.toJSON()).toBeNull();
});

it('her kutunun düğmesi o kutuyu ekler; pencere açılmazsa elle ekleme yolunu söyler', async () => {
    const e = render(<AnaEkranaEkleKarti />);
    await waitFor(() => e.getByTestId('ana-ekrana-ekle'));
    expect(turkceKalanlar(e.toJSON() as never, ['Ekle', 'Kutu'])).toEqual([]);
    for (const ad of ['genis', 'kucuk', 'ayet']) fireEvent.press(e.getByTestId(`kutu-ekle-${ad}`));
    await waitFor(() => expect(mockEkle.mock.calls).toEqual([['genis'], ['kucuk'], ['ayet']]));
    expect(mockBildirim).not.toHaveBeenCalled();
    mockEkle.mockResolvedValue(false);
    fireEvent.press(e.getByTestId('kutu-ekle-kucuk'));
    await waitFor(() => expect(mockBildirim).toHaveBeenCalledTimes(1));
});
