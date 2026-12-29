/**
 * Günün ayeti sayfası — bugünün ayeti widget'la aynı seçimden gelir, künye ve meal kaynağı
 * görünür, paylaşılan metin atıfı taşır; İngilizcede Türkçe metin kalmaz.
 */
import React from 'react';
import { act, fireEvent, render } from '@testing-library/react-native';
import { I18nManager, Linking, Share, StyleSheet } from 'react-native';
import { GununAyetiSayfasi, ayetPaylasimMetni } from '../GununAyetiSayfasi';
import * as gununAyeti from '../../../core/icerik/gununAyeti';
import { ingilizceyeGec, turkceKalanlar } from '../../../__tests__/yardimci/ingilizceDenetimi';
import { aktifDiliKur, aktifDilSifirla, sozluk } from '../../../core/dil/aktifDil';

const { aktifNamazGunu, gununAyetiGorunumu, gununAyetiKaydi, isoGun } = gununAyeti;
const mockNavigate = jest.fn();
let mockSiklik: gununAyeti.AyetSikligi = 'gun';
jest.mock('../../../domain/services/GununAyetiServisi', () => ({
    GununAyetiServisi: { getInstance: () => ({ siklikDinle: () => () => undefined, siklikAnlik: () => mockSiklik }) },
}));
jest.mock('../../../core/theme', () => ({
    useRenkler: () => ({ arkaplan: '#fff', kartArkaplan: '#eee', birincil: '#4CAF50', metin: '#333', metinIkincil: '#666', sinir: '#ccc' }),
    KOYU_TEMA: { renkler: { arkaplan: '#121212', metin: '#fff', metinIkincil: '#bbb' } },
}));
jest.mock('@react-navigation/native', () => ({ useNavigation: () => ({ navigate: mockNavigate }) }));
jest.mock('@expo/vector-icons/FontAwesome5', () => () => null);
jest.mock('expo-font', () => ({ useFonts: () => [true] }));
jest.mock('../../store/hooks', () => ({
    useAppSelector: (sec: (s: unknown) => unknown) => sec({ konum: { koordinatlar: { lat: 0, lng: 0 } } }),
}));
jest.mock('../../components/common/KisaBildirim', () => ({ kisaBildirimGoster: jest.fn() }));
jest.mock('../Ayarlar/AyarSatiri', () => {
    const { Text: T } = require('react-native');
    return {
        AyarSatiri: ({ baslik, ozet, onPress }: { baslik: string; ozet?: string; onPress?: () => void }) => (
            <T onPress={onPress}>{`${baslik} | ${ozet ?? ''}`}</T>
        ),
    };
});

/** Konum yokken (0,0) gün sınırı yerel 05:00. */
const bugununAyeti = (dil: 'tr' | 'en') =>
    gununAyetiGorunumu(gununAyetiKaydi(isoGun(aktifNamazGunu(new Date(), () => null)), dil), dil);

describe('GununAyetiSayfasi', () => {
    beforeEach(() => {
        jest.clearAllMocks();
        mockSiklik = 'gun';
    });

    it('bugünün ayetini künyesiyle gösterir; ayar satırı ayar sayfasına gider', () => {
        const a = bugununAyeti('tr');
        const e = render(<GununAyetiSayfasi />);
        expect(e.getAllByText(a.kisaKunye).length).toBeGreaterThan(0);
        expect(e.getAllByText(a.tamKunye).length).toBeGreaterThan(0);
        expect(e.getAllByText(a.meal as string).length).toBeGreaterThan(0);
        // "Dün" başlığı; 47:36 meali "Dünya hayatı…" ile başlar (o gün ekrandaysa /^Dün/ iki öğe bulurdu).
        expect(e.getByText(/^Dün(?!ya)/)).toBeTruthy();
        fireEvent.press(e.getByText(/^Widget ve duvar kâğıdı/));
        expect(mockNavigate).toHaveBeenCalledWith('GununAyetiAyarlari');
    });

    // RN 0.86 sağdan solada textAlign 'right'ı SOLA çevirir: Arapça ayet her arayüz dilinde sağda
    // kalsın diye orada hiza bırakılır (yon.ts > sagaYasliMetin).
    it.each([
        [false, 'right'],
        [true, undefined],
    ])('Arapça ayet sağa yaslı (isRTL=%s → textAlign %s), yazı yönü rtl', (rtl, hiza) => {
        const geriAl = jest.replaceProperty(I18nManager, 'isRTL', rtl).restore;
        try {
            const a = bugununAyeti('tr');
            const e = render(<GununAyetiSayfasi />);
            const stil = StyleSheet.flatten(e.getAllByText(a.ar)[0].props.style);
            expect(stil.textAlign).toBe(hiza);
            expect(stil.writingDirection).toBe('rtl');
        } finally {
            geriAl();
        }
    });

    it('secde ayeti çıkan günde tilavet secdesinin rehberi açılır, öbür günde satır yoktur', () => {
        const gunler = Array.from({ length: 800 }, (_, i) => new Date(2026, 0, 1 + i, 12));
        const secdeli = gunler.find((g) => gununAyetiKaydi(isoGun(g), 'tr').ref === '32:15') as Date;
        const dilim = (g: Date) => [0, 1].map((i) => ({ gun: isoGun(g), baslangicMs: g.getTime() - i, kayit: gununAyetiKaydi(isoGun(g), 'tr') }));
        const casus = jest.spyOn(gununAyeti, 'sonDilimler').mockReturnValue(dilim(secdeli));
        try {
            const e = render(<GununAyetiSayfasi />);
            fireEvent.press(e.getByText(/^Tilavet secdesi/));
            expect(mockNavigate).toHaveBeenCalledWith('NamazRehberi', { namaz: 'tilavet' });
            casus.mockReturnValue(dilim(new Date(secdeli.getTime() + 86_400_000)));
            expect(render(<GununAyetiSayfasi />).queryByText(/^Tilavet secdesi/)).toBeNull();
        } finally {
            casus.mockRestore();
        }
    });

    it('metin paylaşımı Arapça, meal ve meal kaynağını birlikte gönderir', () => {
        const paylas = jest.spyOn(Share, 'share').mockResolvedValue({ action: 'sharedAction', activityType: undefined });
        const e = render(<GununAyetiSayfasi />);
        fireEvent.press(e.getByTestId('gunun-ayeti-metin-paylas'));
        expect(paylas).toHaveBeenCalledWith({ message: ayetPaylasimMetni(bugununAyeti('tr')) });
    });

    it('görsel paylaşımı o ayetle hikâye ekranını açar (günün ayeti ve önceki ayet)', () => {
        const e = render(<GununAyetiSayfasi />);
        fireEvent.press(e.getByTestId('gunun-ayeti-gorsel-paylas'));
        expect(mockNavigate).toHaveBeenLastCalledWith('AyetPaylas', { ayetRef: bugununAyeti('tr').ref });
        fireEvent.press(e.getByTestId('gunun-ayeti-onceki-paylas-0'));
        const [rota, p] = mockNavigate.mock.calls.at(-1);
        expect(rota).toBe('AyetPaylas');
        expect(p.ayetRef).not.toBe(bugununAyeti('tr').ref);
    });

    it('saatlik sıklıkta o saatin ayeti ve saatleriyle önceki ayetler görünür', () => {
        mockSiklik = 1;
        const [suanki, onceki] = gununAyeti.sonDilimler(new Date(), () => null, 1, () => null, 1, 'tr');
        const e = render(<GununAyetiSayfasi />);
        expect(e.getAllByText(gununAyetiGorunumu(suanki.kayit, 'tr').kisaKunye).length).toBeGreaterThan(0);
        expect(e.getByLabelText('Önceki ayetler')).toBeTruthy();
        expect(e.queryByLabelText('Önceki günler')).toBeNull();
        const saat = new Date(onceki.baslangicMs).toTimeString().slice(0, 5);
        expect(e.getByText(new RegExp(`${saat} · ${gununAyetiGorunumu(onceki.kayit, 'tr').kisaKunye}$`))).toBeTruthy();
    });

    it('Tanzil bağlantısı sabit https adresini açar', () => {
        const ac = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
        const e = render(<GununAyetiSayfasi />);
        fireEvent.press(e.getByTestId('gunun-ayeti-tanzil'));
        expect(ac).toHaveBeenCalledWith('https://tanzil.net/');
    });

    it('ayetPaylasimMetni: atıf satırları her zaman sonda', () => {
        const a = bugununAyeti('tr');
        const satirlar = ayetPaylasimMetni(a).split('\n');
        expect(satirlar[0]).toBe(a.ar);
        expect(satirlar.slice(-2)).toEqual([a.kisaKunye, a.mealKaynagi]);
    });

    it('mealsiz dilde (ku, sd, pa) Arapça metin, künye ve "meal yok" satırı çizilir; paylaşımda meal satırı yok', () => {
        for (const dil of ['ku', 'sd', 'pa'] as const) {
            act(() => aktifDiliKur(dil));
            try {
                const a = gununAyetiGorunumu(gununAyetiKaydi(isoGun(aktifNamazGunu(new Date(), () => null)), dil), dil);
                expect(a.meal).toBeNull();
                const e = render(<GununAyetiSayfasi />);
                expect(e.getAllByText(a.ar).length).toBeGreaterThan(0);
                expect(e.getAllByText(a.tamKunye).length).toBeGreaterThan(0);
                expect(e.getByText(sozluk(dil).gununAyeti.sayfa.mealYok)).toBeTruthy();
                expect(ayetPaylasimMetni(a).split('\n')).toEqual([a.ar, '', a.kisaKunye]);
                e.unmount();
            } finally {
                act(() => aktifDilSifirla());
            }
        }
    });

    describe('İngilizce', () => {
        let geriAl: () => void;
        beforeEach(() => {
            geriAl = ingilizceyeGec();
        });
        afterEach(() => act(() => geriAl()));

        it('Türkçe metin kalmaz, İngilizce meal ve künye çizilir', () => {
            const a = bugununAyeti('en');
            const e = render(<GununAyetiSayfasi />);
            expect(turkceKalanlar(e.toJSON() as never, ['Günün', 'Kur'])).toEqual([]);
            expect(e.getAllByText(a.meal as string).length).toBeGreaterThan(0);
            expect(e.getByText(/^Yesterday/)).toBeTruthy();
        });
    });
});
