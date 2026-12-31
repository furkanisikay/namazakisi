import * as React from 'react';
import { Animated } from 'react-native';
import { act, fireEvent, render, waitFor } from '@testing-library/react-native';
import { KutlamaModal } from '../KutlamaModal';
import type { KutlamaBilgisi } from '../../../core/types/SeriTipleri';

jest.mock('@expo/vector-icons/FontAwesome5', () => 'FontAwesome5');
jest.mock('../LottieAnimasyon', () => ({ LottieAnimasyon: () => null }));
jest.mock('../Sharing/PaylasimModal', () => ({ PaylasimModal: () => null }));
jest.mock('../Sharing/PaylasilabilirKutlama', () => ({ PaylasilabilirKutlama: () => null }));
jest.mock('../../../core/theme', () => ({
  useRenkler: () => new Proxy({}, { get: () => '#112233' }),
}));

const kutlama = (baslik: string) => ({ tip: 'rozet_kazanildi', baslik, mesaj: 'm', ikon: '★' }) as unknown as KutlamaBilgisi;

describe('KutlamaModal', () => {
  afterEach(() => jest.restoreAllMocks());

  it('sıradaki ikinci kutlama da büyüyerek girer (yoksa ekran boş ve karanlık kalır)', async () => {
    const giris = jest.spyOn(Animated, 'spring');
    const onKapat = jest.fn();
    const e = await render(<KutlamaModal kutlama={kutlama('Bir')} gorunur onKapat={onKapat} />);
    expect(giris).toHaveBeenCalledTimes(1);
    await fireEvent.press(e.getByTestId('kutlama-devam'));
    await waitFor(() => expect(onKapat).toHaveBeenCalledTimes(1));
    await act(async () => e.rerender(<KutlamaModal kutlama={kutlama('İki')} gorunur onKapat={onKapat} />));
    expect(e.getByText('İki')).toBeTruthy();
    expect(giris).toHaveBeenCalledTimes(2);
    await e.unmount();
  });

  it('"Devam edin"e çift dokunuş sıradaki kutlamayı yutmaz', async () => {
    const onKapat = jest.fn();
    const e = await render(<KutlamaModal kutlama={kutlama('Bir')} gorunur onKapat={onKapat} />);
    await fireEvent.press(e.getByTestId('kutlama-devam'));
    await fireEvent.press(e.getByTestId('kutlama-devam'));
    await waitFor(() => expect(onKapat).toHaveBeenCalled());
    await act(async () => e.rerender(<KutlamaModal kutlama={kutlama('İki')} gorunur onKapat={onKapat} />));
    expect(onKapat).toHaveBeenCalledTimes(1);
    await e.unmount();
  });
});
