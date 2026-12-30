import React from 'react';
import { act, fireEvent, render } from '@testing-library/react-native';
import { OzelGunTakvimi } from '../OzelGunTakvimi';

let mockCevir: (olay: unknown, tarih?: Date) => void = () => undefined;
jest.mock('@react-native-community/datetimepicker', () => (p: { onChange: typeof mockCevir }) => {
    mockCevir = p.onChange;
    return null;
});
jest.mock('../../hooks/useDonanimGeriTusu', () => ({ useDonanimGeriTusu: jest.fn() }));

it("iPhone'da satıra dokunmadan çevrilen tekerlek başlangıcı değiştirir", () => {
    const onBaslat = jest.fn();
    const { getAllByRole } = render(<OzelGunTakvimi gorunur onKapat={jest.fn()} onBaslat={onBaslat} />);
    const secilen = new Date(Date.now() + 3 * 24 * 60 * 60 * 1000);
    act(() => mockCevir({}, secilen));
    fireEvent.press(getAllByRole('button').at(-1)!);
    expect(onBaslat.mock.calls[0][0]).toEqual(secilen);
});
