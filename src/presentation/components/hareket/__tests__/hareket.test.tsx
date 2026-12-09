import React from 'react';
import { AccessibilityInfo, Animated } from 'react-native';
import { act, fireEvent, render, waitFor } from '@testing-library/react-native';

jest.mock('@expo/vector-icons/FontAwesome5', () => 'FontAwesome5');
jest.mock('../../../../core/theme', () => ({
    useRenkler: () => ({ birincil: '#4CAF50', birincilMetin: '#FFFFFF', basarili: '#4CAF50', metin: '#212121', metinIkincil: '#757575' }),
}));
const mockAzalt = { deger: false };
jest.mock('../../../hooks/useHareketAzalt', () => ({ useHareketAzalt: () => mockAzalt.deger }));
const mockTitresim = jest.fn();
jest.mock('../../../../core/feedback/HaptikServisi', () => ({ HaptikServisi: { ortaTitresim: () => mockTitresim() } }));

import { KildimDugmesi } from '../KildimDugmesi';
import { BasariIsareti, SilinebilirSatir } from '../hareketler';
import { Text } from 'react-native';

beforeEach(() => {
    mockAzalt.deger = false;
    jest.spyOn(AccessibilityInfo, 'announceForAccessibility').mockImplementation(() => undefined);
});
afterEach(() => jest.restoreAllMocks());

describe('KildimDugmesi', () => {
    it('kılınmamışken "Kılındı olarak işaretle", basınca onKildim', () => {
        const onKildim = jest.fn();
        const { getByLabelText } = render(<KildimDugmesi kilindi={false} onKildim={onKildim} vakitAdi="Öğle" />);
        fireEvent.press(getByLabelText('Öğle — Kılındı olarak işaretle'));
        expect(onKildim).toHaveBeenCalled();
    });

    it('uzun dilde metin düğmenin içinde kalır: esner, en çok iki satır, sığmazsa küçülür', () => {
        const { getByTestId } = render(<KildimDugmesi kilindi={false} onKildim={jest.fn()} testID="kd" />);
        const yazi = getByTestId('kd-metin');
        expect(yazi.props.numberOfLines).toBe(2);
        expect(yazi.props.adjustsFontSizeToFit).toBe(true);
        expect(yazi.props.style).toEqual(expect.arrayContaining([expect.objectContaining({ flexShrink: 1, textAlign: 'center' })]));
    });

    it('ilk çizimde zaten kılınmışsa animasyon OYNAMAZ (boşta sıfır hareket), son karede doğar', () => {
        const sira = jest.spyOn(Animated, 'sequence');
        const { getByLabelText } = render(<KildimDugmesi kilindi onKildim={jest.fn()} vakitAdi="Öğle" />);
        expect(getByLabelText('Öğle — Kılındı').props.accessibilityState).toMatchObject({ checked: true });
        expect(sira).not.toHaveBeenCalled();
    });

    it('false → true geçişinde sahne BİR KEZ oynar ve "Kılındı" duyurulur; yeniden çizim tekrar oynatmaz', () => {
        const sira = jest.spyOn(Animated, 'sequence');
        const duyuru = AccessibilityInfo.announceForAccessibility as jest.Mock;
        const { rerender } = render(<KildimDugmesi kilindi={false} onKildim={jest.fn()} kimlik="a" />);
        rerender(<KildimDugmesi kilindi onKildim={jest.fn()} kimlik="a" />);
        rerender(<KildimDugmesi kilindi onKildim={jest.fn()} kimlik="a" />);
        expect(sira).toHaveBeenCalledTimes(1);
        expect(duyuru).toHaveBeenCalledWith('Kılındı');
    });

    it('geri almada (true → false) ters geçiş oynar ve kaldırma duyurulur', () => {
        const sira = jest.spyOn(Animated, 'sequence');
        const { rerender } = render(<KildimDugmesi kilindi onKildim={jest.fn()} onGeriAl={jest.fn()} kimlik="a" />);
        rerender(<KildimDugmesi kilindi={false} onKildim={jest.fn()} onGeriAl={jest.fn()} kimlik="a" />);
        expect(sira).toHaveBeenCalledTimes(1);
        expect(AccessibilityInfo.announceForAccessibility).toHaveBeenCalledWith('İşaret kaldırıldı');
    });

    it('NÖBETÇİ: kimlik (vakit/gün) değişince durum değişimi animasyonsuz ve duyurusuz uygulanır', () => {
        const sira = jest.spyOn(Animated, 'sequence');
        (AccessibilityInfo.announceForAccessibility as jest.Mock).mockClear();
        const { rerender } = render(<KildimDugmesi kilindi onKildim={jest.fn()} kimlik="2026-10-19_Öğle" />);
        rerender(<KildimDugmesi kilindi={false} onKildim={jest.fn()} kimlik="2026-10-19_İkindi" />);
        expect(sira).not.toHaveBeenCalled();
        expect(AccessibilityInfo.announceForAccessibility).not.toHaveBeenCalled();
    });

    it('animasyonları azalt: sahne oynamaz, bilgi yine duyurulur', () => {
        mockAzalt.deger = true;
        const sira = jest.spyOn(Animated, 'sequence');
        const { rerender } = render(<KildimDugmesi kilindi={false} onKildim={jest.fn()} />);
        rerender(<KildimDugmesi kilindi onKildim={jest.fn()} />);
        expect(sira).not.toHaveBeenCalled();
        expect(AccessibilityInfo.announceForAccessibility).toHaveBeenCalledWith('Kılındı');
    });

    it('kılınmışken geri alma verilmezse dokunulmaz; verilirse geri alır', () => {
        const { getByLabelText, rerender } = render(<KildimDugmesi kilindi onKildim={jest.fn()} />);
        expect(getByLabelText('Kılındı').props.accessibilityState).toMatchObject({ disabled: true });
        const onGeriAl = jest.fn();
        rerender(<KildimDugmesi kilindi onKildim={jest.fn()} onGeriAl={onGeriAl} />);
        fireEvent.press(getByLabelText('Kılındı, geri almak için dokunun'));
        expect(onGeriAl).toHaveBeenCalledTimes(1);
    });

    it('KONTRAST: yeşil zeminde metin beyaz DEĞİL, ölçülmüş koyu renk (beyaz ≈ 2.8:1)', () => {
        const { getByText } = render(<KildimDugmesi kilindi onKildim={jest.fn()} />);
        expect(getByText('Kılındı').props.style).toEqual(expect.arrayContaining([expect.objectContaining({ color: '#212121' })]));
        expect(getByText('Kılındı olarak işaretle').props.style).toEqual(
            expect.arrayContaining([expect.objectContaining({ color: '#212121' })]),
        );
    });
});

describe('KildimDugmesi — cemaatle kıldım (basılı tutma)', () => {
    it('dokunuş tek başına işaretler; basılı tutma cemaatle işaretler ve titreşir', () => {
        const onKildim = jest.fn();
        const onCemaatle = jest.fn();
        mockTitresim.mockClear();
        const { getByLabelText } = render(<KildimDugmesi kilindi={false} onKildim={onKildim} onCemaatle={onCemaatle} />);
        const dugme = getByLabelText('Kılındı olarak işaretle');
        expect(dugme.props.delayLongPress ?? 500).toBe(500);
        fireEvent.press(dugme);
        expect(onKildim).toHaveBeenCalledTimes(1);
        expect(onCemaatle).not.toHaveBeenCalled();
        fireEvent(dugme, 'longPress');
        expect(onCemaatle).toHaveBeenCalledTimes(1);
        expect(onKildim).toHaveBeenCalledTimes(1);
        expect(mockTitresim).toHaveBeenCalledTimes(1);
    });

    it('ekran okuyucu: kılınmamışken "Cemaatle kıldım", cemaatli kılınmışken "Tek başına kıldım" eylemi', () => {
        const onCemaatle = jest.fn();
        const { getByLabelText, rerender } = render(<KildimDugmesi kilindi={false} onKildim={jest.fn()} onCemaatle={onCemaatle} />);
        const dugme = getByLabelText('Kılındı olarak işaretle');
        expect(dugme.props.accessibilityActions).toEqual([{ name: 'cemaat', label: 'Cemaatle kıldım' }]);
        fireEvent(dugme, 'accessibilityAction', { nativeEvent: { actionName: 'cemaat' } });
        expect(onCemaatle).toHaveBeenCalledTimes(1);
        rerender(<KildimDugmesi kilindi cemaatle onKildim={jest.fn()} onGeriAl={jest.fn()} onCemaatle={onCemaatle} />);
        const kilinmis = getByLabelText('Cemaatle kılındı. Kılındı, geri almak için dokunun');
        expect(kilinmis.props.accessibilityActions).toEqual([{ name: 'cemaat', label: 'Tek başına kıldım' }]);
    });

    it('kılınmışken cemaat eklenince saf simgesi yayla oturur ve duyurulur; ana geçiş oynamaz', () => {
        const sira = jest.spyOn(Animated, 'sequence');
        const { rerender, UNSAFE_getAllByType } = render(<KildimDugmesi kilindi onKildim={jest.fn()} onCemaatle={jest.fn()} kimlik="a" />);
        rerender(<KildimDugmesi kilindi cemaatle onKildim={jest.fn()} onCemaatle={jest.fn()} kimlik="a" />);
        expect(sira).not.toHaveBeenCalled();
        expect(AccessibilityInfo.announceForAccessibility).toHaveBeenCalledWith('Cemaatle kılındı');
        const ikonlar = UNSAFE_getAllByType('FontAwesome5' as never) as unknown as { props: { name: string } }[];
        expect(ikonlar.map((i) => i.props.name)).toContain('users');
        expect(ikonlar.map((i) => i.props.name)).not.toContain('check-circle');
    });

    it('NÖBETÇİ: ton, kayıt düğmeye yansıyana kadar söndürülmez (eski yazı geri görünmesin)', () => {
        const zaman = jest.spyOn(Animated, 'timing');
        const { getByLabelText, rerender } = render(<KildimDugmesi kilindi={false} onKildim={jest.fn()} onCemaatle={jest.fn()} kimlik="a" />);
        const dugme = getByLabelText('Kılındı olarak işaretle');
        fireEvent(dugme, 'pressIn');
        fireEvent(dugme, 'longPress');
        fireEvent(dugme, 'pressOut');
        const sonmeSayisi = () => zaman.mock.calls.filter(([, c]) => (c as { toValue: number }).toValue === 0).length;
        expect(sonmeSayisi()).toBe(0);
        rerender(<KildimDugmesi kilindi cemaatle onKildim={jest.fn()} onCemaatle={jest.fn()} kimlik="a" />);
        expect(sonmeSayisi()).toBe(1);
    });

    it('onCemaatle verilmezse basılı tutmanın anlamı ve ekran okuyucu eylemi yok', () => {
        const { getByLabelText } = render(<KildimDugmesi kilindi={false} onKildim={jest.fn()} />);
        const dugme = getByLabelText('Kılındı olarak işaretle');
        expect(dugme.props.accessibilityActions).toBeUndefined();
    });
});

describe('SilinebilirSatir', () => {
    it('çıkış bitince onCikti çağrılır', async () => {
        const onCikti = jest.fn();
        const { rerender } = render(
            <SilinebilirSatir siliniyor={false} onCikti={onCikti}>
                <Text>satır</Text>
            </SilinebilirSatir>,
        );
        expect(onCikti).not.toHaveBeenCalled();
        rerender(
            <SilinebilirSatir siliniyor onCikti={onCikti}>
                <Text>satır</Text>
            </SilinebilirSatir>,
        );
        await waitFor(() => expect(onCikti).toHaveBeenCalledTimes(1));
    });

    it('animasyonları azalt: hemen çıkar', () => {
        mockAzalt.deger = true;
        const onCikti = jest.fn();
        render(
            <SilinebilirSatir siliniyor onCikti={onCikti}>
                <Text>satır</Text>
            </SilinebilirSatir>,
        );
        expect(onCikti).toHaveBeenCalledTimes(1);
    });
});

describe('BasariIsareti', () => {
    it('yalnız false → true geçişinde oynar', () => {
        const paralel = jest.spyOn(Animated, 'parallel');
        const { rerender } = render(<BasariIsareti goster={false} />);
        act(() => rerender(<BasariIsareti goster />));
        act(() => rerender(<BasariIsareti goster />));
        expect(paralel).toHaveBeenCalledTimes(1);
    });
});
