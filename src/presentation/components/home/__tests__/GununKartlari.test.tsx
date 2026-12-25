import React from 'react';
import { act, fireEvent, render } from '@testing-library/react-native';

jest.mock('react-native-svg', () => ({ __esModule: true, default: 'Svg', Circle: 'Circle', Path: 'Path' }));
jest.mock('@expo/vector-icons/FontAwesome5', () => ({ __esModule: true, default: 'FontAwesome5' }));
jest.mock('../../../hooks/useHareketAzalt', () => ({ useHareketAzalt: () => true }));
const mockCal = jest.fn();
const mockSus = jest.fn();
jest.mock('../../../../domain/services/RehberSesServisi', () => ({ rehberKaydiCal: (a: string) => mockCal(a), rehberKaydiSus: () => mockSus() }));

import { GununKartlari } from '../GununKartlari';

const bekle = () => act(async () => { await new Promise((r) => setImmediate(r)); });

describe('GununKartlari', () => {
    beforeEach(() => {
        mockCal.mockReset();
        mockSus.mockReset();
    });

    it('bayram kartı saati ve "Yarın"ı gösterir, düğme rehberi bayram namazıyla açar', () => {
        const ac = jest.fn();
        const e = render(<GununKartlari kartlar={[{ tur: 'bayram', saat: '06:12', yarin: true, one: false }]} onNamaz={ac} />);
        expect(e.getByText('06:12')).toBeTruthy();
        expect(e.getByText('Yarın')).toBeTruthy();
        fireEvent.press(e.getByTestId('gunun-karti-bayram-ac'));
        expect(ac).toHaveBeenCalledWith('bayram');
    });

    it('teşrik: bütün satırlar sırayla çalar, bitince düğme "Dinle"ye döner', async () => {
        mockCal.mockResolvedValue('bitti');
        const e = render(<GununKartlari kartlar={[{ tur: 'tesrik', sira: 8, one: true }]} onNamaz={jest.fn()} />);
        expect(e.getByText('8 / 23')).toBeTruthy();
        fireEvent.press(e.getByTestId('tesrik-dinle'));
        await bekle();
        expect(mockCal).toHaveBeenCalledTimes(3);
        expect(e.getByText('Dinle')).toBeTruthy();
    });

    it('teşrik: çalarken durdurulur; kart kapanınca ses susar', async () => {
        mockCal.mockReturnValue(new Promise(() => undefined));
        const e = render(<GununKartlari kartlar={[{ tur: 'tesrik', sira: 1, one: false }]} onNamaz={jest.fn()} />);
        fireEvent.press(e.getByTestId('tesrik-dinle'));
        await bekle();
        fireEvent.press(e.getByTestId('tesrik-dinle'));
        expect(mockSus).toHaveBeenCalledTimes(1);
        fireEvent.press(e.getByTestId('tesrik-dinle'));
        await bekle();
        e.unmount();
        expect(mockSus).toHaveBeenCalledTimes(2);
    });
});
