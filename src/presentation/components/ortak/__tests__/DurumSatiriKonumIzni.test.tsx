/** İzin satırı sistem penceresini DOĞRUDAN açmaz: her izin eylemi ortak karttan (`izinAl`) geçer. */
import React from 'react';
import { act, fireEvent, render } from '@testing-library/react-native';

jest.mock('@expo/vector-icons/FontAwesome5', () => 'FontAwesome5');
jest.mock('../../../../core/theme', () => ({
    useRenkler: () => ({ metin: '#212121', metinIkincil: '#757575', birincil: '#4CAF50', birincilMetin: '#FFFFFF', bilgi: '#2196F3', dikkat: '#E65100' }),
}));
jest.mock('../../common/KisaBildirim', () => ({ kisaBildirimGoster: jest.fn() }));
const mockEylem = jest.fn(async (..._a: unknown[]) => true);
jest.mock('../../../../domain/services/DurumEylemleri', () => ({ durumEylemiUygula: (...a: unknown[]) => mockEylem(...a) }));
const mockIzinAl = jest.fn(async (..._a: unknown[]) => true);
jest.mock('../../izin/izinAl', () => ({ izinAl: (...a: unknown[]) => mockIzinAl(...a) }));

import { DurumSatiri } from '../DurumSatiri';

it.each([
    ['bildirimIzni', 'bildirim'],
    ['konumIzni', 'konum'],
    ['takvimIzni', 'takvim'],
    ['tamAlarm', 'alarm'],
    ['tamEkran', 'tamEkran'],
    ['dnd', 'dnd'],
    ['alarmIzni', 'alarm'],
    ['canliGuncellemeAyari', 'sayac'],
] as const)('NÖBETÇİ: %s → ortak kart (%s), ardından durum yeniden okunur', async (eylem, tur) => {
    mockIzinAl.mockClear();
    const onSonra = jest.fn();
    const { getByRole } = render(<DurumSatiri durum={{ tip: 'uyari', metin: 'Kapalı.', eylem }} onSonra={onSonra} />);
    await act(async () => {
        fireEvent.press(getByRole('button'));
    });
    expect(mockIzinAl).toHaveBeenCalledWith(tur);
    expect(mockEylem).not.toHaveBeenCalled();
    expect(onSonra).toHaveBeenCalled();
});
