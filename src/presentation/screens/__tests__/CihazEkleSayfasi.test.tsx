/**
 * Cihaz ekleyin (telefon ↔ tablet): kod gösterme (gelen istek bu cihazda onaylanır) ve kod
 * okutma (okunan kodda bu cihazda onay, sonra eşleşme + ilk eşitleme). Servisler mock'lanır.
 */
import React from 'react';
import { StyleSheet } from 'react-native';
import { act, fireEvent, render, waitFor } from '@testing-library/react-native';
import { CihazEkleSayfasi } from '../CihazEkleSayfasi';
import { useRenkler } from '../../../core/theme';
import { kareKodYolu } from '../../components/cihazlar/KareKod';
import { cihazQrYaz, eslesmeQrAlanlari } from '../../../core/cihazAgi/eslesme';
import { ingilizceyeGec, turkceKalanlar } from '../../../__tests__/yardimci/ingilizceDenetimi';

const mockServis = {
    istekDinleyicisi: null as null | ((i: unknown) => void),
    eslesmeOturumuAc: jest.fn(),
    eslesmeOturumunuKapat: jest.fn(),
    eslesmeyiYanitla: jest.fn(async () => undefined),
    dinlemeyiBaslat: jest.fn(async () => 47600),
    yerelAdres: jest.fn(async () => '192.168.1.60'),
    esitle: jest.fn(async () => ({})),
};
let mockTur: 'tablet' | 'telefon' = 'tablet';
const mockEsles = jest.fn();
const mockQrOku = jest.fn();
const mockRoute: { params?: Record<string, string> } = {};
const mockGezinme = { replace: jest.fn(), setParams: jest.fn() };

jest.mock('@react-navigation/native', () => ({ useNavigation: () => mockGezinme, useRoute: () => mockRoute }));

jest.mock('../../../core/theme', () => ({ useRenkler: jest.fn() }));
jest.mock('../../../domain/services/CihazEsServisi', () => ({
    CihazEsServisi: { getInstance: () => mockServis },
    buCihazinTuru: () => mockTur,
    cihazAgiDinleyicisiVarMi: () => true,
    cihazKimligi: async () => 'aaaaaaaaaaaaaaaa',
}));
jest.mock('../../../domain/services/CihazEslesmeServisi', () => ({
    esles: (...a: unknown[]) => mockEsles(...a),
    telefonAdi: () => 'Salon tableti',
}));
jest.mock('../../../domain/services/TvEslemeServisi', () => ({
    TvEslemeServisi: { qrOku: () => mockQrOku(), iosOkumaDinle: () => () => undefined },
}));
jest.mock('react-native-svg', () => ({ __esModule: true, default: 'Svg', Path: 'Path', Rect: 'Rect' }));
jest.mock('@expo/vector-icons', () => {
    const { Text } = require('react-native');
    return { FontAwesome5: (p: { name: string }) => <Text>{p.name}</Text> };
});
jest.mock('@expo/vector-icons/FontAwesome5', () => {
    const { Text } = require('react-native');
    return (p: { name: string }) => <Text>{p.name}</Text>;
});

const SIR = new Uint8Array(32).fill(3);

beforeEach(() => {
    jest.clearAllMocks();
    mockRoute.params = undefined;
    (useRenkler as jest.Mock).mockReturnValue({
        arkaplan: '#fff', kartArkaplan: '#f0f0f0', birincil: '#4CAF50', birincilMetin: '#FFFFFF', metin: '#333', metinIkincil: '#666', sinir: '#ccc', hata: '#F44336', bilgi: '#2196F3', basarili: '#4CAF50',
    });
    mockServis.eslesmeOturumuAc.mockResolvedValue({ adres: '192.168.1.50', port: 47555, kimlik: 'bbbbbbbbbbbbbbbb', sir: SIR });
});

it('kare kod yolu: modüller tek SVG yoluna çevrilir', () => {
    const { boyut, yol } = kareKodYolu('namazakisi://cihaz?v=2');
    expect(boyut).toBeGreaterThanOrEqual(21);
    expect(yol).toMatch(/^M\d+ \d+h1v1h-1z/);
});

it('tablette varsayılan: kod gösterilir; gelen istek BU cihazda sorulur, onayda eklenir; kodun süresi dolunca sonuç silinmez', async () => {
    mockTur = 'tablet';
    const kur = jest.spyOn(global, 'setTimeout');
    const { findByLabelText, findByText, getByText, getByTestId } = render(<CihazEkleSayfasi />);
    expect(await findByLabelText('Diğer cihazla okutulacak kare kod')).toBeTruthy();
    act(() => mockServis.istekDinleyicisi?.({ ist: 'x', cihazAdi: "Ahmet'in telefonu", kimlik: 'aaaaaaaaaaaaaaaa', adres: '', port: 0, tur: 'telefon' }));
    await findByText(/Ahmet'in telefonu bu cihaza eklenecek/);
    fireEvent.press(getByText('Ekleyin'));
    await waitFor(() => expect(mockServis.eslesmeyiYanitla).toHaveBeenCalledWith(true));
    await waitFor(() => expect(getByTestId('cihaz-ekle-durum').props.children).toMatch(/Ahmet'in telefonu eklendi/));
    const sureDoldu = kur.mock.calls.find(([, ms]) => ms === 3 * 60_000)![0] as () => void;
    kur.mockRestore();
    act(() => sureDoldu());
    expect(getByTestId('cihaz-ekle-durum').props.children).toMatch(/Ahmet'in telefonu eklendi/);
});

it('telefonda varsayılan: kod okutulur, önce bu cihazda onay, sonra kendi adresiyle eşleşir ve eşitler', async () => {
    mockTur = 'telefon';
    mockQrOku.mockResolvedValue({ tur: 'okundu', metin: cihazQrYaz({ adres: '192.168.1.50', port: 47555, aliciKimlik: 'bbbbbbbbbbbbbbbb', sir: SIR, aliciAdi: 'Salon tableti', aliciTuru: 'tablet' }) });
    mockEsles.mockResolvedValue('onay');
    const { getByTestId, findByText, getByText } = render(<CihazEkleSayfasi />);
    fireEvent.press(getByTestId('cihaz-ekle-okut-dugme'));
    await findByText(/Şu cihaza bağlanıyorsunuz: Salon tableti/);
    expect(mockEsles).not.toHaveBeenCalled();
    fireEvent.press(getByText('Bağlanın'));
    await waitFor(() => expect(getByTestId('cihaz-ekle-durum').props.children).toMatch(/Salon tableti eklendi/));
    expect(mockEsles.mock.calls[0][1]).toMatchObject({ kendi: { kimlik: 'aaaaaaaaaaaaaaaa', adres: '192.168.1.60', port: 47600, tur: 'telefon' } });
    expect(mockServis.esitle).toHaveBeenCalled();
});

it('segment etiketleri ortalı ve iç boşluklu; okut düğmesinin metni esner (uzun dilde iki satır)', () => {
    mockTur = 'telefon';
    const { getByTestId } = render(<CihazEkleSayfasi />);
    expect(getByTestId('cihaz-ekle-okut-metin').props.className).toContain('text-center');
    expect(StyleSheet.flatten(getByTestId('cihaz-ekle-okut').props.style)).toMatchObject({ paddingHorizontal: 12 });
});

it('TV kodu okutulursa TV sayfası aynı kodla açılır', async () => {
    mockTur = 'telefon';
    mockQrOku.mockResolvedValue({ tur: 'okundu', metin: 'namazakisi://tv?v=2&a=192.168.1.23&p=47123&i=0123456789abcdef&s=AwoRGB8mLTQ7QklQV15lbHN6gYiPlp2kq7K5wMfO1dw&d=TV' });
    const { getByTestId } = render(<CihazEkleSayfasi />);
    fireEvent.press(getByTestId('cihaz-ekle-okut-dugme'));
    await waitFor(() => expect(mockGezinme.replace).toHaveBeenCalledWith('TelevizyonAyarlari', expect.objectContaining({ a: '192.168.1.23', p: '47123', d: 'TV' })));
});

it('NÖBETÇİ: kodla açılan sayfa (kamera, TV sayfası) tablette de yalnız onay sorar, kendi kodunu göstermez, göndermez', async () => {
    mockTur = 'tablet';
    mockRoute.params = eslesmeQrAlanlari(cihazQrYaz({ adres: '192.168.1.50', port: 47555, aliciKimlik: 'bbbbbbbbbbbbbbbb', sir: SIR, aliciAdi: 'Salon & tableti', aliciTuru: 'tablet' }));
    const { findByText } = render(<CihazEkleSayfasi />);
    await findByText(/Şu cihaza bağlanıyorsunuz: Salon & tableti/);
    expect(mockEsles).not.toHaveBeenCalled();
    expect(mockServis.eslesmeOturumuAc).not.toHaveBeenCalled();
    expect(mockGezinme.setParams).toHaveBeenCalled();
});

describe('CihazEkleSayfasi — İngilizce', () => {
    const YASAKLI = ['Kodu', 'kod\\b', 'Yenileyin', 'Ekleyin', 'Vazge', 'Cihaz'];
    let geriAl: () => void;
    beforeEach(() => {
        geriAl = ingilizceyeGec();
    });
    afterEach(() => act(() => geriAl()));
    // Marka adı ("Namaz Akışı") cümle içinde her dilde aynı kalır.
    const kalan = (agac: unknown) =>
        turkceKalanlar(agac as never, YASAKLI).filter((m) => turkceKalanlar(m.replace(/Namaz Akışı/g, ''), YASAKLI).length > 0);

    it('kod gösterme ve gelen istek', async () => {
        mockTur = 'tablet';
        const e = render(<CihazEkleSayfasi />);
        expect(await e.findByLabelText('QR code to scan with the other device')).toBeTruthy();
        act(() => mockServis.istekDinleyicisi?.({ ist: 'x', cihazAdi: 'Phone', kimlik: 'aaaaaaaaaaaaaaaa', adres: '', port: 0, tur: 'telefon' }));
        await e.findByText(/Phone will be added to this device/);
        expect(kalan(e.toJSON())).toEqual([]);
    });

    it('kod okutma, onay ve hata', async () => {
        mockTur = 'telefon';
        mockQrOku.mockResolvedValue({ tur: 'okundu', metin: cihazQrYaz({ adres: '192.168.1.50', port: 47555, aliciKimlik: 'bbbbbbbbbbbbbbbb', sir: SIR, aliciAdi: 'Tablet', aliciTuru: 'tablet' }) });
        mockEsles.mockResolvedValue('red');
        const e = render(<CihazEkleSayfasi />);
        expect(kalan(e.toJSON())).toEqual([]);
        fireEvent.press(e.getByTestId('cihaz-ekle-okut-dugme'));
        await e.findByText(/You're connecting to: Tablet/);
        expect(kalan(e.toJSON())).toEqual([]);
        fireEvent.press(e.getByText('Connect'));
        await waitFor(() => expect(e.getByTestId('cihaz-ekle-durum').props.children).toMatch(/“No” was chosen on Tablet/));
        expect(kalan(e.toJSON())).toEqual([]);
    });
});
