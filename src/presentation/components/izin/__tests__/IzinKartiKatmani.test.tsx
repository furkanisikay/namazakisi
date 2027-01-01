/** Açıklama kartı: pencere yalnız "Devam"dan sonra açılır; düğmeler platforma ve izin durumuna göre değişir. */
import * as React from 'react';
import { AppState, Platform } from 'react-native';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';

const mockOku = jest.fn();
const mockIste = jest.fn();
const mockAyar = jest.fn();
jest.mock('../../../../domain/services/IzinServisi', () => {
    const gercek = jest.requireActual('../../../../domain/services/IzinServisi');
    return {
        pencereAcilir: gercek.pencereAcilir,
        ayardaBiter: gercek.ayardaBiter,
        izinOku: (...a: unknown[]) => mockOku(...a),
        izinIste: (...a: unknown[]) => mockIste(...a),
        izinAyariniAc: (...a: unknown[]) => mockAyar(...a),
    };
});
jest.mock('@expo/vector-icons/FontAwesome5', () => 'FontAwesome5');
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 0, left: 0 }) }));
jest.mock('../IzinSahnesi', () => ({ IzinSahnesi: () => null }));
jest.mock('../../../hooks/useHareketAzalt', () => ({ useHareketAzalt: () => true }));

import { aktifDiliKur, aktifDilSifirla } from '../../../../core/dil/aktifDil';
import { en } from '../../../../core/dil/sozluk/en';
import { tr } from '../../../../core/dil/sozluk/tr';
import type { IzinTuru } from '../../../../core/cihaz/izinTurleri';
import { izinAl } from '../izinAl';
import { IzinKartiKatmani } from '../IzinKartiKatmani';

const platform = (os: 'ios' | 'android', surum: number | string) => {
    jest.replaceProperty(Platform, 'OS', os);
    jest.spyOn(Platform, 'Version', 'get').mockReturnValue(surum as never);
};

async function ac(tur: IzinTuru): Promise<Promise<boolean>[]> {
    await render(<IzinKartiKatmani />);
    let soz!: Promise<boolean>;
    await act(async () => {
        soz = izinAl(tur);
    });
    await screen.findByTestId(`izin-karti-${tur}`);
    return [soz];
}

describe('IzinKartiKatmani', () => {
    beforeEach(() => {
        mockOku.mockReset().mockResolvedValue('sorulabilir');
        mockIste.mockReset().mockResolvedValue(undefined);
        mockAyar.mockReset().mockResolvedValue(true);
    });
    afterEach(() => jest.restoreAllMocks());

    it('iPhone: tek düğme "Devam"; pencere ancak ona basınca açılır, izin verilince iş sürer', async () => {
        platform('ios', '18.0');
        const [soz] = await ac('takvim');
        expect(screen.getByText(tr.ortak.izin.kart.takvim.baslik)).toBeTruthy();
        expect(screen.queryByTestId('izin-vazgec')).toBeNull();
        expect(screen.queryByTestId('izin-ayar-satiri')).toBeNull();
        expect(mockIste).not.toHaveBeenCalled();

        mockIste.mockImplementation(async () => {
            mockOku.mockResolvedValue('verildi');
        });
        await act(async () => {
            fireEvent.press(screen.getByText(tr.ortak.izin.devam));
        });
        expect(mockIste).toHaveBeenCalledWith('takvim');
        await expect(soz).resolves.toBe(true);
    });

    it('Android: "Şimdi değil" pencereyi hiç açmadan kapatır', async () => {
        platform('android', 34);
        const [soz] = await ac('bildirim');
        await act(async () => {
            fireEvent.press(screen.getByTestId('izin-vazgec'));
        });
        await expect(soz).resolves.toBe(false);
        expect(mockIste).not.toHaveBeenCalled();
        expect(mockAyar).not.toHaveBeenCalled();
    });

    it.each(['ios', 'android'] as const)('%s, reddedilmiş izin: dokunulacak satırı gösterir ve ayar sayfasını açar', async (os) => {
        platform(os, os === 'ios' ? '18.0' : 34);
        mockOku.mockResolvedValue('reddedildi');
        const [soz] = await ac('bildirim');
        expect(screen.getByTestId('izin-ayar-satiri')).toBeTruthy();
        expect(screen.getByText(tr.ortak.izin.ayar.bildirim)).toBeTruthy();
        await act(async () => {
            fireEvent.press(screen.getByText(tr.ortak.ayarlariAcin));
        });
        expect(mockAyar).toHaveBeenCalledWith('bildirim');
        expect(mockIste).not.toHaveBeenCalled();
        await act(async () => {
            fireEvent.press(screen.getByTestId('izin-vazgec'));
        });
        await expect(soz).resolves.toBe(false);
    });

    it('telefon pencereyi göstermiyorsa (bir daha soramıyorsa) ayar sayfası açılır', async () => {
        platform('android', 34);
        const [soz] = await ac('takvim');
        await act(async () => {
            fireEvent.press(screen.getByTestId('izin-devam'));
        });
        await waitFor(() => expect(mockAyar).toHaveBeenCalledWith('takvim'));
        expect(screen.getByTestId('izin-ayar-satiri')).toBeTruthy();
        await act(async () => {
            fireEvent.press(screen.getByTestId('izin-vazgec'));
        });
        await expect(soz).resolves.toBe(false);
    });

    it('Android "her zaman" konum iki adımdır: önce "Devam" ile konum penceresi, sonra aynı kartta ayar satırı', async () => {
        platform('android', 34);
        const izin = { konum: 'sorulabilir', cami: 'sorulabilir' } as Record<string, string>;
        mockOku.mockImplementation(async (t: string) => izin[t]);
        mockIste.mockImplementation(async (t: string) => {
            izin[t] = 'verildi';
        });
        const [soz] = await ac('cami');
        expect(screen.queryByTestId('izin-ayar-satiri')).toBeNull();
        await act(async () => {
            fireEvent.press(screen.getByText(tr.ortak.izin.devam));
        });
        expect(mockIste.mock.calls).toEqual([['konum']]);
        expect(screen.getByText(tr.ortak.izin.ayar.herZaman)).toBeTruthy();
        await act(async () => {
            fireEvent.press(screen.getByText(tr.ortak.ayarlariAcin));
        });
        expect(mockIste).toHaveBeenLastCalledWith('cami');
        await expect(soz).resolves.toBe(true);
    });

    it('reddedilmiş takvim: satır ayardaki yolu yazar, satıra basmak da ayarı açar; izinsiz dönünce kart açık kalır', async () => {
        platform('android', 34);
        const dinleyiciler: ((d: string) => void)[] = [];
        jest.spyOn(AppState, 'addEventListener').mockImplementation(((_: string, f: (d: string) => void) => {
            dinleyiciler.push(f);
            return { remove: jest.fn() };
        }) as never);
        mockOku.mockResolvedValue('reddedildi');
        const [soz] = await ac('takvimEkle');
        expect(screen.getByText('İzinler › Takvim › İzin ver')).toBeTruthy();
        await act(async () => {
            fireEvent.press(screen.getByTestId('izin-ayar-satiri'));
        });
        expect(mockAyar).toHaveBeenCalledWith('takvimEkle');
        await act(async () => dinleyiciler.forEach((f) => f('active')));
        expect(screen.getByTestId('izin-ayar-satiri')).toBeTruthy();

        mockOku.mockResolvedValue('verildi');
        await act(async () => {
            fireEvent.press(screen.getByTestId('izin-devam'));
        });
        await act(async () => dinleyiciler.forEach((f) => f('active')));
        await expect(soz).resolves.toBe(true);
    });

    it('kart uygulamanın dilinde çizilir', async () => {
        platform('ios', '18.0');
        aktifDiliKur('en');
        await ac('kible');
        expect(screen.getByText(en.ortak.izin.kart.kible.baslik)).toBeTruthy();
        expect(screen.getByText(en.ortak.izin.devam)).toBeTruthy();
        aktifDilSifirla();
    });
});
