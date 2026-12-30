/** Ana sayfa satırı: günün sorusu görünür, dokununca açılır; seçimden bağımsızdır. */
import React from 'react';
import { fireEvent, render } from '@testing-library/react-native';
import { siradakiBilgi, sonDilimler } from '../../../../core/icerik/gununAyeti';
import { BilgiSatiri } from '../BilgiSatiri';

jest.mock('../../../../domain/services/GununAyetiServisi', () => ({
    GununAyetiServisi: { getInstance: () => ({ siklikDinle: () => () => undefined, siklikAnlik: () => 'gun', icerikAnlik: () => 'ayet' }) },
}));
jest.mock('../../../store/hooks', () => ({ useAppSelector: (sec: (s: unknown) => unknown) => sec({ konum: { koordinatlar: null } }) }));
jest.mock('../../../../core/theme', () => ({ useRenkler: () => ({ kartArkaplan: '#fff', sinir: '#ccc', metin: '#000', metinIkincil: '#666' }) }));
jest.mock('@expo/vector-icons/FontAwesome5', () => () => null);

it('günün sorusunu gösterir ve dokununca açar', () => {
    const ac = jest.fn();
    const e = render(<BilgiSatiri onAc={ac} />);
    expect(e.getByText(siradakiBilgi(sonDilimler(new Date(), () => null, 'gun', () => null, 0, 'tr')[0].sira, 'tr').soru)).toBeTruthy();
    fireEvent.press(e.getByTestId('ana-bilgi-satiri'));
    expect(ac).toHaveBeenCalled();
});
