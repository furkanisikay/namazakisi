/**
 * Ayeti hikâye görseli olarak paylaşma: her arka plan seçilebilir, logo açık gelir ve kapatılabilir,
 * künye ve meal kaynağı hep durur, fotoğraf saklanmaz, seçim hatırlanır.
 */
import React from 'react';
import { act, fireEvent, render, waitFor, within } from '@testing-library/react-native';
import { AyetPaylasSayfasi, secimNormalize } from '../AyetPaylasSayfasi';
import { anAyetiGorunumu, aktifNamazGunu, gununAyetiGorunumu, gununAyetiKaydi, isoGun } from '../../../core/icerik/gununAyeti';
import { ingilizceyeGec, turkceKalanlar } from '../../../__tests__/yardimci/ingilizceDenetimi';

let mockKayit: unknown = null;
jest.mock('../../../data/local/Depolama', () => ({
    Depolama: {
        oku: () => Promise.resolve(mockKayit),
        guncelle: (_: string, f: (m: unknown) => unknown) => {
            mockKayit = f(mockKayit);
            return Promise.resolve(mockKayit);
        },
    },
}));
jest.mock('../../../domain/services/GununAyetiServisi', () => ({
    GununAyetiServisi: { getInstance: () => ({ siklikDinle: () => () => undefined, siklikAnlik: () => 'gun', icerikAnlik: () => 'ayet' }) },
}));
let mockParametreler: Record<string, unknown> | undefined;
jest.mock('@react-navigation/native', () => ({ useRoute: () => ({ params: mockParametreler }) }));
jest.mock('../../../core/theme', () => ({
    useRenkler: () => ({ arkaplan: '#ffffff', kartArkaplan: '#eeeeee', birincil: '#2E7D32', metin: '#333333', metinIkincil: '#666666', sinir: '#cccccc' }),
}));
jest.mock('@expo/vector-icons/FontAwesome5', () => () => null);
jest.mock('expo-font', () => ({ useFonts: () => [true] }));
jest.mock('../../store/hooks', () => ({
    useAppSelector: (sec: (s: unknown) => unknown) => sec({ konum: { koordinatlar: { lat: 0, lng: 0 } } }),
}));
const mockBildirim = jest.fn();
jest.mock('../../components/common/KisaBildirim', () => ({ kisaBildirimGoster: (...a: unknown[]) => mockBildirim(...a) }));
const mockSec = jest.fn();
jest.mock('expo-image-picker', () => ({ launchImageLibraryAsync: (...a: unknown[]) => mockSec(...a) }));
const mockSil = jest.fn();
jest.mock('expo-file-system/legacy', () => ({ cacheDirectory: 'file:///onbellek/', deleteAsync: (...a: unknown[]) => Promise.resolve(mockSil(...a)) }));
const mockYakala = jest.fn();
jest.mock('react-native-view-shot', () => ({ captureRef: (...a: unknown[]) => mockYakala(...a) }));
const mockPaylas = jest.fn();
jest.mock('expo-sharing', () => ({ isAvailableAsync: () => Promise.resolve(true), shareAsync: (...a: unknown[]) => mockPaylas(...a) }));

/** En uzun Türkçe ayetin boyuna yakın yükseklik (önizlemenin yaklaşık üçte biri). */
const YAZI_BOYU = 100;

async function tamamla(e: ReturnType<typeof render>) {
    // Yazının ölçüm kopyaları jest'te düzen olayı üretmez: önizleme ve tam boy için elle verilir.
    for (let i = 0; i < 6; i++) {
        const olcumler = e.queryAllByTestId('duvar-yazi-olcum', { includeHiddenElements: true });
        if (!olcumler.length) break;
        olcumler.forEach((o) => fireEvent(o, 'layout', { nativeEvent: { layout: { height: YAZI_BOYU } } }));
    }
}

async function ac() {
    const e = render(<AyetPaylasSayfasi />);
    await act(async () => undefined);
    await tamamla(e);
    return e;
}

describe('AyetPaylasSayfasi', () => {
    beforeEach(() => {
        jest.clearAllMocks();
        mockKayit = null;
        mockParametreler = undefined;
        mockYakala.mockResolvedValue('file:///x.png');
        mockPaylas.mockResolvedValue(undefined);
    });

    it('logo açık gelir (önizleme ve görsel), kapatılınca ikisinden de kalkar ve hatırlanır', async () => {
        const e = await ac();
        const logolar = () => e.queryAllByTestId('ayet-paylas-logo', { includeHiddenElements: true }).length;
        expect(logolar()).toBe(2);
        fireEvent.press(e.getByTestId('ayet-paylas-logo-anahtar'));
        expect(logolar()).toBe(0);
        expect(mockKayit).toMatchObject({ logo: false });
    });

    it('görselde ayet, künye ve meal kaynağı durur; paylaş düğmesi tam boy görseli menüye verir', async () => {
        const a = gununAyetiGorunumu(gununAyetiKaydi(isoGun(aktifNamazGunu(new Date(), () => null)), 'tr'), 'tr');
        const e = await ac();
        const gizli = { includeHiddenElements: true };
        expect(e.getAllByText(a.meal as string, gizli).length).toBeGreaterThanOrEqual(2);
        expect(e.getAllByText(a.kisaKunye, gizli).length).toBeGreaterThanOrEqual(2);
        fireEvent.press(e.getByTestId('ayet-paylas-dugme'));
        await waitFor(() => expect(mockPaylas).toHaveBeenCalledWith('file:///x.png', expect.objectContaining({ mimeType: 'image/png' })));
    });

    it('sahne seçilince o sahne çizilir; selam günü değilse kapalı gelir ve açılabilir, namazda durum yazısı görsele girmez', async () => {
        const gun = jest.spyOn(Date.prototype, 'getDay').mockReturnValue(2);
        const e = await ac();
        const gizli = { includeHiddenElements: true };
        fireEvent.press(e.getByTestId('ayet-paylas-arka-cuma'));
        expect(e.getAllByTestId('duvar-an-cuma', gizli)).toHaveLength(2);
        // Yalnız düğmenin adı görünür; açılınca önizleme ve görsel de yazar.
        expect(e.getAllByText('Hayırlı cumalar', gizli)).toHaveLength(1);
        fireEvent.press(e.getByTestId('ayet-paylas-selam'));
        expect(e.getAllByText('Hayırlı cumalar', gizli).length).toBeGreaterThan(1);
        // Fotoğraf seçmekten vazgeçmek hiçbir seçimi bozmaz.
        mockSec.mockResolvedValueOnce({ canceled: true });
        await act(async () => fireEvent.press(e.getByTestId('ayet-paylas-arka-foto')));
        expect(e.getByTestId('ayet-paylas-selam').props.accessibilityState.checked).toBe(true);
        fireEvent.press(e.getByTestId('ayet-paylas-arka-namazda-yatsi'));
        expect(e.getAllByTestId('duvar-an-namazda', gizli)).toHaveLength(2);
        expect(e.queryAllByText('Namazdasın', gizli)).toHaveLength(0);
        gun.mockReturnValue(5);
        fireEvent.press(e.getByTestId('ayet-paylas-arka-cuma'));
        expect(e.getByTestId('ayet-paylas-selam').props.accessibilityState.checked).toBe(true);
        gun.mockRestore();
    });

    it('Arapça sahneye sığmayıp düşerse söylenir; gökte ve anahtar kapalıyken söylenmez', async () => {
        const e = await ac();
        expect(e.queryByTestId('ayet-paylas-arapca-not')).toBeNull();
        fireEvent.press(e.getByTestId('ayet-paylas-arka-cuma'));
        const kayit = { includeHiddenElements: true };
        const { ar } = gununAyetiGorunumu(gununAyetiKaydi(isoGun(aktifNamazGunu(new Date(), () => null)), 'tr'), 'tr');
        for (let i = 0; i < 40; i++) {
            const olcumler = e.queryAllByTestId('duvar-yazi-olcum', kayit);
            if (!olcumler.length) break;
            olcumler.forEach((o) => fireEvent(o, 'layout', { nativeEvent: { layout: { height: within(o).queryByText(ar, kayit) ? 2000 : 20 } } }));
        }
        expect(e.getByTestId('ayet-paylas-arapca-not')).toBeTruthy();
        fireEvent.press(e.getByTestId('ayet-paylas-arapca'));
        expect(e.queryByTestId('ayet-paylas-arapca-not')).toBeNull();
    });

    it('sahne ayeti seçilince sahnesi de gelir; açılış ayeti rotadan', async () => {
        mockParametreler = { ayetRef: anAyetiGorunumu('camide', 'tr').ref };
        const e = await ac();
        expect(e.getByTestId('ayet-paylas-onizleme').props.accessibilityLabel).toContain(anAyetiGorunumu('camide', 'tr').kisaKunye);
        fireEvent.press(e.getByText(anAyetiGorunumu('iftar', 'tr').kisaKunye));
        expect(mockKayit).toMatchObject({ arka: 'iftar' });
    });

    it('elle seçilen arka plan sahne ayeti seçilince korunur', async () => {
        const e = await ac();
        fireEvent.press(e.getByTestId('ayet-paylas-arka-gece'));
        fireEvent.press(e.getByText(anAyetiGorunumu('cuma', 'tr').kisaKunye));
        expect(e.getByTestId('ayet-paylas-onizleme').props.accessibilityLabel).toContain(anAyetiGorunumu('cuma', 'tr').kisaKunye);
        expect(mockKayit).toMatchObject({ arka: 'gece' });
    });

    it.each(['imsak', 'kusluk', 'ikindi', 'aksam', 'yatsi'])('%s: küçük karedeki güneş ya da hilal görselde de durur', async (gok) => {
        const e = await ac();
        fireEvent.press(e.getByTestId(`ayet-paylas-arka-${gok}`));
        await tamamla(e);
        // Beş küçük kare + önizleme + tam boy görsel.
        expect(e.getAllByTestId('duvar-cisim', { includeHiddenElements: true })).toHaveLength(7);
    });

    it('fotoğraf arka plan olur ama saklanmaz; vazgeçilirse arka plan değişmez', async () => {
        mockKayit = { arka: 'gece' };
        const e = await ac();
        mockSec.mockResolvedValueOnce({ canceled: true });
        await act(async () => fireEvent.press(e.getByTestId('ayet-paylas-arka-foto')));
        expect(e.getByTestId('ayet-paylas-arka-gece').props.accessibilityState.selected).toBe(true);
        mockSec.mockResolvedValueOnce({ canceled: false, assets: [{ uri: 'file:///f.jpg', width: 3000, height: 2000 }] });
        await act(async () => fireEvent.press(e.getByTestId('ayet-paylas-arka-foto')));
        expect(e.getByTestId('ayet-paylas-arka-foto').props.accessibilityState.selected).toBe(true);
        expect(e.getByTestId('ayet-paylas-karartma')).toBeTruthy();
        expect(mockKayit).toMatchObject({ arka: 'gece' });
    });

    it('ayet ekranındaki görünümle açılır; son seçimin arka planı onu ezmez', async () => {
        mockKayit = { arka: 'gece', logo: false };
        const foto = { uri: 'file:///belge/duvar/a.jpg', genislik: 3000, yukseklik: 2000 };
        mockParametreler = { gorunum: { arka: 'foto', foto, fotoAyari: { dosya: null, x: 0.2, y: 0.5, yakinlik: 1.5, okunurluk: true, bulaniklik: 0 } } };
        const e = await ac();
        expect(e.getByTestId('ayet-paylas-arka-foto').props.accessibilityState.selected).toBe(true);
        expect(e.queryAllByTestId('ayet-paylas-logo', { includeHiddenElements: true })).toHaveLength(0);
        expect(mockSec).not.toHaveBeenCalled();
        // Kullanıcının duvar kâğıdı fotoğrafı seçicinin kopyası değildir: çıkışta silinmez.
        await act(async () => e.unmount());
        expect(mockSil).not.toHaveBeenCalled();
    });

    it('seçicinin önbellekteki kopyası yeni fotoğraf seçilince ve çıkışta silinir', async () => {
        const secim = (ad: string) => ({ canceled: false, assets: [{ uri: `file:///onbellek/${ad}.jpg`, width: 3000, height: 2000 }] });
        const e = await ac();
        mockSec.mockResolvedValueOnce(secim('a'));
        await act(async () => fireEvent.press(e.getByTestId('ayet-paylas-arka-foto')));
        expect(mockSil).not.toHaveBeenCalled();
        mockSec.mockResolvedValueOnce(secim('b'));
        await act(async () => fireEvent.press(e.getByTestId('ayet-paylas-arka-foto')));
        expect(mockSil).toHaveBeenLastCalledWith('file:///onbellek/a.jpg', { idempotent: true });
        await act(async () => e.unmount());
        expect(mockSil).toHaveBeenLastCalledWith('file:///onbellek/b.jpg', { idempotent: true });
    });

    it('paylaşılamazsa kısa bildirim gösterir', async () => {
        mockYakala.mockRejectedValue(new Error('boom'));
        const e = await ac();
        fireEvent.press(e.getByTestId('ayet-paylas-dugme'));
        await waitFor(() => expect(mockBildirim).toHaveBeenCalled());
    });

    it('secimNormalize: bozuk kayıt varsayılana, logo ve Arapça yalnız açıkça kapatılmışsa kapalı', () => {
        // Eski sürümün kendiliğinden yazdığı `arapca: false` Arapçayı kapatmaz.
        expect(secimNormalize({ arka: 'gece', arapca: false }).arapcali).toBe(true);
        expect(secimNormalize(null)).toEqual({ arka: 'aksam', arapcali: true, logo: true });
        expect(secimNormalize({ arka: 'foto', logo: false, arapcali: false })).toEqual({ arka: 'aksam', arapcali: false, logo: false });
    });

    it('İngilizcede Türkçe metin kalmaz', async () => {
        const geriAl = ingilizceyeGec();
        try {
            const e = await ac();
            expect(turkceKalanlar(e.toJSON() as never, ['Namaz Akışı', 'Kur'])).toEqual([]);
        } finally {
            act(() => geriAl());
        }
    });
});
