/**
 * Günün ayeti ekranı: ayet widget'la aynı seçimden gelir, atıf görünür ve paylaşılan metinle gider.
 * Android'de duvar kâğıdı onaysız açılmaz, engel ve hata yazılır; görünüm tek dokunuşla değişir ve
 * geri alınır; iPhone'da Kısayollar kurulumu açılır. İngilizcede Türkçe metin kalmaz.
 */
import React from 'react';
import { act, fireEvent, render, waitFor, type RenderAPI } from '@testing-library/react-native';
import { Linking, Platform, Share, StatusBar, StyleSheet } from 'react-native';
import { GununAyetiSayfasi } from '../GununAyetiSayfasi';
import { ayetPaylasimMetni } from '../../components/gununAyeti/ekran/PaylasPaneli';
import * as gununAyeti from '../../../core/icerik/gununAyeti';
import { VARSAYILAN_DUVAR_AYARI } from '../../../core/icerik/gununAyetiYuku';
import { kisaBildirimGoster } from '../../components/common/KisaBildirim';
import { ingilizceyeGec, turkceKalanlar } from '../../../__tests__/yardimci/ingilizceDenetimi';
import { aktifDiliKur, aktifDilSifirla, sozluk } from '../../../core/dil/aktifDil';
import { DILLER } from '../../../core/dil/diller';

const { aktifNamazGunu, gununAyetiGorunumu, gununAyetiKaydi, isoGun, okumaKunyesi, sonDilimler } = gununAyeti;
let mockSiklik: gununAyeti.AyetSikligi = 'gun';
let mockIcerik: gununAyeti.GunlukIcerik = 'ayet';
let mockParametreler: object | undefined;
let mockKoordinat = { lat: 0, lng: 0 };
const mockNavigate = jest.fn();
const mockGoBack = jest.fn();
const mockSetOptions = jest.fn();
const mockServis = {
    siklikDinle: () => () => undefined,
    siklikAnlik: () => mockSiklik,
    siklikKaydet: jest.fn(),
    icerikAnlik: () => mockIcerik,
    icerikKaydet: jest.fn(),
    duvarAyariOku: jest.fn(),
    duvarAyariKaydet: jest.fn(),
    duvarKagidiDurumu: jest.fn(),
    duvarKagidiniSimdiUygula: jest.fn(),
    widgetSabitlenebilirMi: jest.fn(),
    widgetiSabitle: jest.fn(),
};
jest.mock('../../../domain/services/GununAyetiServisi', () => ({ GununAyetiServisi: { getInstance: () => mockServis } }));
jest.mock('@react-navigation/native', () => ({
    useIsFocused: () => true,
    useRoute: () => ({ params: mockParametreler }),
    useNavigation: () => ({ navigate: mockNavigate, goBack: mockGoBack, setOptions: mockSetOptions, addListener: () => () => undefined }),
}));
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 24, bottom: 0, left: 0, right: 0 }) }));
jest.mock('../../../core/theme', () => {
    const renkler = { arkaplan: '#ffffff', kartArkaplan: '#eeeeee', birincil: '#4CAF50', metin: '#333333', metinIkincil: '#666666', sinir: '#cccccc' };
    return { useRenkler: () => renkler, useTema: () => ({ koyuMu: false }), KOYU_TEMA: { renkler } };
});
jest.mock('@expo/vector-icons/FontAwesome5', () => () => null);
jest.mock('expo-font', () => ({ useFonts: () => [true] }));
jest.mock('../../hooks/useHareketAzalt', () => ({ useHareketAzalt: () => true }));
jest.mock('../../store/hooks', () => ({
    useAppSelector: (sec: (s: unknown) => unknown) => sec({ konum: { koordinatlar: mockKoordinat } }),
}));
const mockKestirmePaylas = jest.fn(() => Promise.resolve(true));
jest.mock('../../components/gununAyeti/ekran/hazirKestirme', () => ({ KESTIRME_ADI: 'Ayet', hazirKestirmeyiPaylas: () => mockKestirmePaylas() }));
jest.mock('../../components/common/KisaBildirim', () => ({ kisaBildirimGoster: jest.fn() }));
jest.mock('../../components/gununAyeti/duvar/duvarFotografi', () => ({ fotografSecVeKopyala: jest.fn(), fotografiSil: jest.fn(() => Promise.resolve()) }));
jest.mock('../../components/ortak/AnahtarSatiri', () => {
    const { Text: T } = require('react-native');
    return {
        AnahtarSatiri: (p: { testID?: string; baslik: string; ozet?: string; deger: boolean; devreDisi?: boolean; onDegistir: (d: boolean) => void }) => (
            <T testID={p.testID} onPress={() => !p.devreDisi && p.onDegistir(!p.deger)}>{`${p.baslik} | ${p.ozet ?? ''}`}</T>
        ),
    };
});
jest.mock('../../components/common/BildirimModali', () => {
    const { Text: T, View: V } = require('react-native');
    return {
        BildirimModali: (p: { gorunur: boolean; baslik: string; mesaj: string; birincilEtiket?: string; onBirincil?: () => void; icerik?: React.ReactNode }) =>
            p.gorunur ? (
                <V>
                    <T>{p.baslik}</T>
                    <T>{p.mesaj}</T>
                    {p.icerik}
                    <T testID="onay-birincil" onPress={p.onBirincil}>{p.birincilEtiket}</T>
                </V>
            ) : null,
    };
});

/** Konum yokken (0,0) gün sınırı yerel 05:00. */
const bugununAyeti = (dil: 'tr' | 'en') => gununAyetiGorunumu(gununAyetiKaydi(isoGun(aktifNamazGunu(new Date(), () => null)), dil), dil);
const yerlesim = (width: number, height: number) => ({ nativeEvent: { layout: { x: 0, y: 0, width, height } } });
const ayarla = (d: object) => mockServis.duvarAyariOku.mockResolvedValue({ ...VARSAYILAN_DUVAR_AYARI, ...d });

/** 412×915 ekran, 330 boyunda panel; ayet ancak ölçülünce çizilir. */
const ac = async (): Promise<RenderAPI> => {
    const e = render(<GununAyetiSayfasi />);
    await act(async () => undefined);
    fireEvent(e.root, 'layout', yerlesim(412, 915));
    let panel = e.getByTestId('gunun-ayeti-tutamak');
    while (!panel.props.onLayout) panel = panel.parent as typeof panel;
    act(() => panel.props.onLayout(yerlesim(412, 330)));
    fireEvent(e.getByTestId('gunun-ayeti-kart'), 'layout', yerlesim(412, 300));
    return e;
};

describe('GununAyetiSayfasi', () => {
    beforeEach(() => {
        jest.clearAllMocks();
        mockSiklik = 'gun';
        mockIcerik = 'ayet';
        mockParametreler = undefined;
        mockServis.icerikKaydet.mockResolvedValue(undefined);
        mockKoordinat = { lat: 0, lng: 0 };
        mockServis.siklikKaydet.mockResolvedValue(undefined);
        ayarla({});
        mockServis.duvarAyariKaydet.mockResolvedValue(undefined);
        mockServis.duvarKagidiDurumu.mockResolvedValue({ destekli: true, engelli: false, sonHataVar: false });
        mockServis.duvarKagidiniSimdiUygula.mockResolvedValue(true);
        mockServis.widgetSabitlenebilirMi.mockResolvedValue(false);
        mockServis.widgetiSabitle.mockResolvedValue(true);
        jest.replaceProperty(Platform, 'OS', 'android');
    });
    afterEach(() => jest.restoreAllMocks());

    describe('ayet', () => {
        it('bugünün ayetini künyesi ve meal kaynağıyla gösterir; tam künye ve Tanzil açılan panelde', async () => {
            const baglanti = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
            const a = bugununAyeti('tr');
            const e = await ac();
            // Android kutuda keser: son satırın kesrası taşabilmeli.
            expect(StyleSheet.flatten(e.getAllByText(a.ar)[0].props.style).overflow).toBe('visible');
            expect(e.getAllByText(a.meal as string).length).toBeGreaterThan(0);
            expect(e.getByText(okumaKunyesi(a.ref, 'tr'))).toBeTruthy();
            expect(e.getByTestId('gunun-ayeti-zaman').props.children).toBe('Bugün');
            expect(e.queryByText(a.tamKunye)).toBeNull();
            fireEvent.press(e.getByTestId('gunun-ayeti-digerleri'));
            expect(e.getAllByText(a.tamKunye).length).toBeGreaterThan(0);
            fireEvent.press(e.getByTestId('gunun-ayeti-tanzil'));
            expect(baglanti).toHaveBeenCalledWith('https://tanzil.net/');
        });

        it('oklar önceki ayete götürür, "Bugün"e dönülür; paylaşım ekrandaki ayeti gönderir', async () => {
            const paylas = jest.spyOn(Share, 'share').mockResolvedValue({ action: 'sharedAction', activityType: undefined });
            const dunku = gununAyetiGorunumu(sonDilimler(new Date(), () => null, 'gun', () => null, 1, 'tr')[1].kayit, 'tr');
            const e = await ac();
            fireEvent.press(e.getByTestId('gunun-ayeti-onceki'));
            await waitFor(() => expect(e.getByTestId('gunun-ayeti-zaman').props.children).toBe('Dün'));
            expect(e.getByText(okumaKunyesi(dunku.ref, 'tr'))).toBeTruthy();
            fireEvent.press(e.getByTestId('gunun-ayeti-paylas-ac'));
            fireEvent.press(e.getByTestId('gunun-ayeti-metin-paylas'));
            expect(paylas).toHaveBeenCalledWith({ message: ayetPaylasimMetni(dunku) });
            fireEvent.press(e.getByTestId('gunun-ayeti-baska-arka'));
            expect(mockNavigate).toHaveBeenCalledWith('AyetPaylas', expect.objectContaining({ ayetRef: dunku.ref, gorunum: expect.objectContaining({ arka: expect.any(String), foto: null }) }));
            fireEvent.press(e.getByTestId('gunun-ayeti-geri'));
            expect(mockGoBack).not.toHaveBeenCalled();
            fireEvent.press(e.getByTestId('gunun-ayeti-zaman'));
            await waitFor(() => expect(e.getByTestId('gunun-ayeti-zaman').props.children).toBe('Bugün'));
            fireEvent.press(e.getByTestId('gunun-ayeti-geri'));
            expect(mockGoBack).toHaveBeenCalled();
        });

        it('uzun ayet alana sığana kadar küçülür, kesilmez', async () => {
            const a = bugununAyeti('tr');
            const e = await ac();
            const boyut = () => ([] as { fontSize?: number }[]).concat(e.getByText(a.meal as string).props.style).find((x) => x?.fontSize)?.fontSize as number;
            const ilk = boyut();
            fireEvent(e.getByTestId('gunun-ayeti-kart'), 'layout', yerlesim(412, 900));
            expect(boyut()).toBeLessThan(ilk);
            for (let i = 0; i < 20; i++) fireEvent(e.getByTestId('gunun-ayeti-kart'), 'layout', yerlesim(412, 900));
            expect(boyut()).toBeGreaterThanOrEqual(13);
        });

        it('secde ayeti çıkan günde tilavet secdesinin rehberi açılır, öbür günde satır yoktur', async () => {
            const gunler = Array.from({ length: 800 }, (_, i) => new Date(2026, 0, 1 + i, 12));
            const secdeli = gunler.find((g) => gununAyetiKaydi(isoGun(g), 'tr').ref === '32:15') as Date;
            const dilim = (g: Date) => [{ gun: isoGun(g), baslangicMs: g.getTime(), sira: 0, kayit: gununAyetiKaydi(isoGun(g), 'tr') }];
            const casus = jest.spyOn(gununAyeti, 'sonDilimler').mockReturnValue(dilim(secdeli));
            const e = await ac();
            fireEvent.press(e.getByTestId('gunun-ayeti-secde'));
            expect(mockNavigate).toHaveBeenCalledWith('NamazRehberi', { namaz: 'tilavet' });
            e.unmount();
            casus.mockReturnValue(dilim(new Date(secdeli.getTime() + 86_400_000)));
            expect((await ac()).queryByTestId('gunun-ayeti-secde')).toBeNull();
        });

        it('mealsiz dilde (ku, sd, pa) Arapça metin, künye ve "meal yok" satırı çizilir; paylaşımda meal satırı yok', async () => {
            for (const dil of ['ku', 'sd', 'pa'] as const) {
                act(() => aktifDiliKur(dil));
                try {
                    const a = gununAyetiGorunumu(gununAyetiKaydi(isoGun(aktifNamazGunu(new Date(), () => null)), dil), dil);
                    expect(a.meal).toBeNull();
                    const e = await ac();
                    expect(e.getAllByText(a.ar).length).toBeGreaterThan(0);
                    expect(e.getByText(okumaKunyesi(a.ref, dil))).toBeTruthy();
                    expect(e.getByText(sozluk(dil).gununAyeti.sayfa.mealYok)).toBeTruthy();
                    expect(ayetPaylasimMetni(a).split('\n')).toEqual([a.ar, '', a.kisaKunye]);
                    e.unmount();
                } finally {
                    act(() => aktifDilSifirla());
                }
            }
        });

        it('ayetPaylasimMetni: atıf satırları her zaman sonda', () => {
            const a = bugununAyeti('tr');
            const satirlar = ayetPaylasimMetni(a).split('\n');
            expect(satirlar[0]).toBe(a.ar);
            expect(satirlar.slice(-2)).toEqual([a.kisaKunye, a.mealKaynagi]);
        });
    });

    describe('Android duvar kâğıdı', () => {
        it('anahtar onay penceresi açar; "Açın" kaydeder, hemen uygular ve kilit ekranını gösterir', async () => {
            const e = await ac();
            fireEvent.press(e.getByTestId('gunun-ayeti-duvar-anahtar'));
            expect(mockServis.duvarAyariKaydet).not.toHaveBeenCalled();
            expect(e.getByText('Duvar kâğıdınız değişecek')).toBeTruthy();
            // Fıkıh notu onay penceresinde (sahip kararı).
            expect(e.getByText(/lavaboya/)).toBeTruthy();
            fireEvent.press(e.getByTestId('onay-birincil'));
            await waitFor(() => expect(mockServis.duvarKagidiniSimdiUygula).toHaveBeenCalled());
            expect(mockServis.duvarAyariKaydet).toHaveBeenCalledWith({ ...VARSAYILAN_DUVAR_AYARI, acik: true });
            expect(e.queryByTestId('gunun-ayeti-onizleme-kapat')).toBeNull();
            fireEvent.press(e.getByTestId('gunun-ayeti-onizleme'));
            expect(e.queryByTestId('gunun-ayeti-onizleme')).toBeNull();
        });

        it('uygulanamazsa bilgi satırı gösterir', async () => {
            mockServis.duvarKagidiniSimdiUygula.mockResolvedValue(false);
            const e = await ac();
            fireEvent.press(e.getByTestId('gunun-ayeti-duvar-anahtar'));
            fireEvent.press(e.getByTestId('onay-birincil'));
            expect(await e.findByTestId('gunun-ayeti-yazilamadi')).toBeTruthy();
        });

        it('sistem engelliyse anahtar açılmaz ve nedeni yazılır', async () => {
            mockServis.duvarKagidiDurumu.mockResolvedValue({ destekli: true, engelli: true, sonHataVar: false });
            const e = await ac();
            fireEvent.press(e.getByTestId('gunun-ayeti-duvar-anahtar'));
            expect(e.queryByText('Duvar kâğıdınız değişecek')).toBeNull();
            expect(e.getByText(/iş ya da okul yönetimi/)).toBeTruthy();
            expect(e.getByText(/Kullanılamıyor/)).toBeTruthy();
        });

        it('kapatmak tek dokunuş; "Geri al" yeniden açar', async () => {
            ayarla({ acik: true });
            const e = await ac();
            fireEvent.press(e.getByTestId('gunun-ayeti-duvar-anahtar'));
            await waitFor(() => expect(mockServis.duvarAyariKaydet).toHaveBeenLastCalledWith(expect.objectContaining({ acik: false })));
            fireEvent.press(await e.findByText('Geri al'));
            await waitFor(() => expect(mockServis.duvarAyariKaydet).toHaveBeenLastCalledWith(expect.objectContaining({ acik: true })));
        });

        it('görünüm tek dokunuşla değişir: kapalıyken yalnız kaydeder, açıkken uygular ve geri alınır', async () => {
            const kapali = await ac();
            fireEvent.press(kapali.getByTestId('gorunum-aksam'));
            await waitFor(() => expect(mockServis.duvarAyariKaydet).toHaveBeenCalledWith(expect.objectContaining({ zemin: 'aksam', vakteUysun: false, acik: false })));
            expect(mockServis.duvarKagidiniSimdiUygula).not.toHaveBeenCalled();
            kapali.unmount();

            ayarla({ acik: true });
            const e = await ac();
            fireEvent.press(e.getByTestId('gorunum-kagit'));
            await waitFor(() => expect(mockServis.duvarKagidiniSimdiUygula).toHaveBeenCalled());
            fireEvent.press(await e.findByText('Geri al'));
            await waitFor(() => expect(mockServis.duvarAyariKaydet).toHaveBeenLastCalledWith(expect.objectContaining({ zemin: VARSAYILAN_DUVAR_AYARI.zemin, vakteUysun: VARSAYILAN_DUVAR_AYARI.vakteUysun })));
        });

        it('yer seçimi ve kapatma notu yalnız açıkken; başlatıcı destekliyorsa widget tek dokunuşla eklenir', async () => {
            const kapali = await ac();
            fireEvent.press(kapali.getByTestId('gunun-ayeti-digerleri'));
            expect(kapali.queryByText('Nerede')).toBeNull();
            expect(kapali.queryByTestId('gunun-ayeti-widget-ayet')).toBeNull();
            kapali.unmount();

            ayarla({ acik: true });
            mockServis.widgetSabitlenebilirMi.mockResolvedValue(true);
            const e = await ac();
            fireEvent.press(e.getByTestId('gunun-ayeti-digerleri'));
            expect(e.getByText(/galeriden kendiniz/)).toBeTruthy();
            fireEvent.press(e.getAllByText('İkisi')[0]);
            await waitFor(() => expect(mockServis.duvarAyariKaydet).toHaveBeenCalledWith(expect.objectContaining({ yer: 'ikisi' })));
            for (const tur of ['ayet', 'bilgi', 'ikisi']) {
                fireEvent.press(e.getByTestId(`gunun-ayeti-widget-${tur}`));
                expect(mockServis.widgetiSabitle).toHaveBeenLastCalledWith(tur);
            }
        });

        it('kalem: yazı taşınır ve tipi değişir, duvar kâğıdı "Tamam"da bir kez yazılır; "Tüm ayarlar" düzenleyiciyi açar', async () => {
            ayarla({ acik: true });
            const e = await ac();
            fireEvent.press(e.getByTestId('gunun-ayeti-kalem'));
            // Kalem kipinde zemin temanınkidir: açık temada saat ve pil koyu yazılır.
            expect(e.UNSAFE_getByType(StatusBar).props.barStyle).toBe('dark-content');
            fireEvent.press(e.getByTestId('gunun-ayeti-tip-sade'));
            act(() => e.getByTestId('gunun-ayeti-yazi-tasi').props.onAccessibilityAction({ nativeEvent: { actionName: 'decrement' } }));
            await waitFor(() => expect(mockServis.duvarAyariKaydet).toHaveBeenCalledTimes(2));
            expect(mockServis.duvarAyariKaydet).toHaveBeenLastCalledWith(expect.objectContaining({ yazi: expect.objectContaining({ tip: 'sade', kilitY: expect.any(Number) }) }));
            expect(mockServis.duvarKagidiniSimdiUygula).not.toHaveBeenCalled();
            fireEvent.press(e.getByTestId('duvar-duzenle'));
            expect(mockNavigate).toHaveBeenCalledWith('DuvarDuzenleyici');
            fireEvent.press(e.getByTestId('gunun-ayeti-tamam'));
            await waitFor(() => expect(mockServis.duvarKagidiniSimdiUygula).toHaveBeenCalledTimes(1));
        });

        it('yer yalnız ana ekranken anahtar ve kalem kilit ekranı demez', async () => {
            ayarla({ acik: true, yer: 'ana' });
            const e = await ac();
            expect(e.queryByText(/Kilit ekran/)).toBeNull();
            expect(e.getByText(/^Ana ekran \|/)).toBeTruthy();
            fireEvent.press(e.getByTestId('gunun-ayeti-kalem'));
            expect(e.getByText('Ana ekran')).toBeTruthy();
            expect(e.queryByText('Kilit ekranı')).toBeNull();
        });

        it('kalemde çarpı yazıyı eski hâline döndürür', async () => {
            ayarla({ acik: true });
            const e = await ac();
            fireEvent.press(e.getByTestId('gunun-ayeti-kalem'));
            fireEvent.press(e.getByTestId('gunun-ayeti-tip-sade'));
            fireEvent.press(e.getByTestId('gunun-ayeti-panel-kapat'));
            await waitFor(() => expect(mockServis.duvarAyariKaydet).toHaveBeenLastCalledWith(expect.objectContaining({ yazi: expect.objectContaining({ tip: 'klasik' }) })));
            expect(mockServis.duvarKagidiniSimdiUygula).not.toHaveBeenCalled();
        });

        it.each(['android', 'ios'] as const)('kilit ekranında durmuyorken "Tamam" değişikliğin görüneceği yeri önerir (%s)', async (os) => {
            jest.replaceProperty(Platform, 'OS', os);
            const e = await ac();
            fireEvent.press(e.getByTestId('gunun-ayeti-kalem'));
            fireEvent.press(e.getByTestId('gunun-ayeti-tip-sade'));
            fireEvent.press(e.getByTestId('gunun-ayeti-tamam'));
            if (os === 'ios') expect(e.getByTestId('gunun-ayeti-kurulum')).toBeTruthy();
            else expect(e.getByTestId('onay-birincil')).toBeTruthy();
        });
    });

    describe('sıklık', () => {
        const kaydir = (e: RenderAPI, ad: 'increment' | 'decrement') => fireEvent(e.getByTestId('gunun-ayeti-siklik-kaydirici'), 'accessibilityAction', { nativeEvent: { actionName: ad } });

        it('kaydırıcı seçimi kaydeder ve duvar kâğıdına hemen uygular', async () => {
            mockKoordinat = { lat: 41, lng: 29 };
            const e = await ac();
            fireEvent.press(e.getByTestId('gunun-ayeti-siklik-ac'));
            expect(e.getByTestId('gunun-ayeti-siklik-ad').props.children).toBe('Günde bir');
            kaydir(e, 'increment');
            expect(e.getByTestId('gunun-ayeti-siklik-ad').props.children).toBe('Her vakit girince');
            expect(mockServis.siklikKaydet).toHaveBeenCalledWith('vakit');
            await waitFor(() => expect(mockServis.duvarKagidiniSimdiUygula).toHaveBeenCalled());
        });

        it('saatlik sıklıkta o saatin ayeti, saatiyle önceki ayet; "her gün imsakta" yazmaz', async () => {
            mockSiklik = 1;
            ayarla({ acik: true });
            const e = await ac();
            const [suanki, onceki] = sonDilimler(new Date(), () => null, 1, () => null, 1, 'tr');
            expect(e.getByText(okumaKunyesi(suanki.kayit.ref, 'tr'))).toBeTruthy();
            expect(e.queryByText(/her gün imsakta/i)).toBeNull();
            fireEvent.press(e.getByTestId('gunun-ayeti-onceki'));
            const saat = new Date(onceki.baslangicMs).toTimeString().slice(0, 5);
            await waitFor(() => expect(e.getByTestId('gunun-ayeti-zaman').props.children).toMatch(new RegExp(`${saat}$`)));
        });

        it('vakit seçili ama konum yoksa nedeni yazılır; iPhone ek otomasyonu anlatır', async () => {
            mockSiklik = 'vakit';
            const e = await ac();
            fireEvent.press(e.getByTestId('gunun-ayeti-siklik-ac'));
            expect(e.getByText(sozluk('tr').seferilik.sayfa.konumBilinmiyor)).toBeTruthy();
            expect(e.queryByTestId('gunun-ayeti-siklik-ios')).toBeNull();
            e.unmount();
            jest.replaceProperty(Platform, 'OS', 'ios');
            const i = await ac();
            fireEvent.press(i.getByTestId('gunun-ayeti-siklik-ac'));
            expect(i.getByTestId('gunun-ayeti-siklik-ios')).toBeTruthy();
        });
    });

    describe('bilgi', () => {
        const dilim = () => sonDilimler(new Date(), () => null, 'gun', () => null, 0, 'tr')[0];
        const bugununBilgisi = () => gununAyeti.siradakiBilgi(dilim().sira, 'tr');

        it('soru gelir, cevabı dokununca kaynağıyla açılır; ayete özgü satırlar çizilmez, paylaşım soruyla gider', async () => {
            const paylas = jest.spyOn(Share, 'share').mockResolvedValue({ action: 'sharedAction', activityType: undefined });
            mockIcerik = 'bilgi';
            const b = bugununBilgisi();
            const e = await ac();
            expect(e.getByText('Bunu biliyor muydunuz?')).toBeTruthy();
            expect(e.getByText(b.soru)).toBeTruthy();
            expect(e.queryByTestId('gunun-ayeti-cevap')).toBeNull();
            fireEvent.press(e.getByTestId('gunun-ayeti-cevabi-gor'));
            expect(e.getByTestId('gunun-ayeti-cevap').props.children).toBe(b.cevap);
            expect(e.getAllByText(b.kaynak ?? b.kunye).length).toBeGreaterThan(0);
            fireEvent.press(e.getByTestId('gunun-ayeti-digerleri'));
            expect(e.queryByTestId('gunun-ayeti-tanzil')).toBeNull();
            fireEvent.press(e.getByTestId('gunun-ayeti-paylas-ac'));
            fireEvent.press(e.getByTestId('gunun-ayeti-metin-paylas'));
            expect((paylas.mock.calls[0][0] as { message: string }).message.split('\n').slice(0, 3)).toEqual([b.soru, '', b.cevap]);
        });

        it('ikisi: ayet tam durur, bilgi altındadır', async () => {
            mockIcerik = 'ikisi';
            const e = await ac();
            expect(e.getByText(okumaKunyesi(bugununAyeti('tr').ref, 'tr'))).toBeTruthy();
            expect(e.getByText(bugununBilgisi().soru)).toBeTruthy();
            fireEvent.press(e.getByTestId('gunun-ayeti-cevabi-gor'));
            expect(e.getByTestId('gunun-ayeti-cevap').props.children).toBe(bugununBilgisi().cumle);
        });

        it('ana sayfadaki sorudan açılınca seçim "Ayet" olsa da cevap açık gelir; seçim yapınca ayete döner', async () => {
            mockParametreler = { icerik: 'bilgi', cevap: true };
            const e = await ac();
            expect(e.getByTestId('gunun-ayeti-cevap').props.children).toBe(bugununBilgisi().cevap);
            fireEvent.press(e.getByTestId('gunun-ayeti-siklik-ac'));
            await act(async () => fireEvent.press(e.getByTestId('gunun-ayeti-icerik-ayet')));
            expect(mockServis.icerikKaydet).not.toHaveBeenCalled();
            await waitFor(() => expect(e.getByText(okumaKunyesi(bugununAyeti('tr').ref, 'tr'))).toBeTruthy());
        });

        it("widget'tan açılınca seçim başka olsa da dokunulan içerik okunur; bozuk değer seçimi ezmez", async () => {
            mockIcerik = 'bilgi';
            mockParametreler = { icerik: 'ayet' };
            const e = await ac();
            expect(e.getByText(okumaKunyesi(bugununAyeti('tr').ref, 'tr'))).toBeTruthy();
            e.unmount();
            mockParametreler = { icerik: 'x' as never };
            const b = await ac();
            expect(b.getByText(bugununBilgisi().soru)).toBeTruthy();
        });

        it('seçim kaydedilir ve duvar kâğıdına hemen uygulanır', async () => {
            const e = await ac();
            fireEvent.press(e.getByTestId('gunun-ayeti-siklik-ac'));
            expect(e.getByTestId('gunun-ayeti-icerik-ayet').props.accessibilityState.selected).toBe(true);
            fireEvent.press(e.getByTestId('gunun-ayeti-icerik-sirayla'));
            expect(mockServis.icerikKaydet).toHaveBeenCalledWith('sirayla');
            await waitFor(() => expect(mockServis.duvarKagidiniSimdiUygula).toHaveBeenCalled());
        });
    });

    describe('iPhone', () => {
        beforeEach(() => jest.replaceProperty(Platform, 'OS', 'ios'));

        it('saat ve pil rengini gezinme ekranına verir: koyu gökte beyaz, açık temalı kalem kipinde koyu', async () => {
            ayarla({ zemin: 'gece' });
            const e = await ac();
            await waitFor(() => expect(mockSetOptions).toHaveBeenLastCalledWith({ statusBarStyle: 'light' }));
            fireEvent.press(e.getByTestId('gunun-ayeti-kalem'));
            expect(mockSetOptions).toHaveBeenLastCalledWith({ statusBarStyle: 'dark' });
        });

        it.each([
            ['26.5', 'shortcuts://create-automation'],
            ['27.2', 'shortcuts://automations'],
        ])('iOS %s: hazır kestirme paylaşılır, otomasyon ve ilk çalıştırma kendi yerinde açılır; Android köprüsüne dokunmaz', async (surum, otomasyon) => {
            jest.spyOn(Platform, 'Version', 'get').mockReturnValue(surum as never);
            const baglanti = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
            const e = await ac();
            expect(e.queryByTestId('gunun-ayeti-duvar-anahtar')).toBeNull();
            fireEvent.press(e.getByTestId('gunun-ayeti-kur'));
            expect(e.getByText(/Bazı âlimler/)).toBeTruthy();
            await act(async () => void fireEvent.press(e.getByTestId('gunun-ayeti-adim-ekle')));
            expect(mockKestirmePaylas).toHaveBeenCalledTimes(1);
            fireEvent.press(e.getByTestId('gunun-ayeti-adim-otomasyon'));
            expect(baglanti).toHaveBeenLastCalledWith(otomasyon);
            // iOS 27'de saat hazırdır, yalnız anahtar açılır; öncesinde saat kişiye seçtirilir.
            expect(e.queryByTestId('gunun-ayeti-otomasyon-acik') !== null).toBe(surum === '27.2');
            expect(e.queryByTestId('gunun-ayeti-yol-otomasyon') !== null).toBe(surum === '26.5');
            fireEvent.press(e.getByTestId('gunun-ayeti-adim-dene'));
            expect(baglanti).toHaveBeenLastCalledWith('shortcuts://run-shortcut?name=Ayet');
            fireEvent.press(e.getByTestId('gunun-ayeti-nasil-duracak'));
            expect(e.getByTestId('gunun-ayeti-onizleme')).toBeTruthy();
            // Kişi istediği için açıldı: kendiliğinden kapanmaz, kapatma düğmesi görünür.
            expect(e.getByTestId('gunun-ayeti-onizleme-kapat')).toBeTruthy();
            expect(mockServis.duvarKagidiDurumu).not.toHaveBeenCalled();
        });

        it('kestirme paylaşılamaz ya da Kestirmeler açılmazsa söyler', async () => {
            jest.spyOn(Linking, 'openURL').mockRejectedValue(new Error('yok'));
            mockKestirmePaylas.mockRejectedValueOnce(new Error('dosya yok'));
            const e = await ac();
            fireEvent.press(e.getByTestId('gunun-ayeti-kur'));
            fireEvent.press(e.getByTestId('gunun-ayeti-adim-ekle'));
            await waitFor(() => expect(kisaBildirimGoster).toHaveBeenCalledWith(expect.stringContaining('Paylaşım bu cihazda')));
            fireEvent.press(e.getByTestId('gunun-ayeti-adim-otomasyon'));
            await waitFor(() => expect(kisaBildirimGoster).toHaveBeenCalledWith(expect.stringContaining('Kestirmeler açılamadı'), true));
        });

        it('vakte uyan gökte ek otomasyon satırı görünür, düz zeminde görünmez', async () => {
            const e = await ac();
            fireEvent.press(e.getByTestId('gunun-ayeti-kur'));
            expect(e.getByTestId('gunun-ayeti-vakte-uysun-ios')).toBeTruthy();
            e.unmount();
            ayarla({ zemin: 'gece' });
            const d = await ac();
            fireEvent.press(d.getByTestId('gunun-ayeti-kur'));
            expect(d.queryByTestId('gunun-ayeti-vakte-uysun-ios')).toBeNull();
        });
    });

    describe('diller', () => {
        it.each(['android', 'ios'] as const)('%s: İngilizcede hiçbir panelde Türkçe metin kalmaz', async (os) => {
            jest.replaceProperty(Platform, 'OS', os);
            ayarla({ acik: true });
            const geriAl = ingilizceyeGec();
            try {
                const paneller = ['gunun-ayeti-digerleri', 'gunun-ayeti-siklik-ac', 'gunun-ayeti-paylas-ac', 'gunun-ayeti-kalem', ...(os === 'ios' ? ['gunun-ayeti-kur'] : [])];
                for (const p of paneller) {
                    const e = await ac();
                    expect(e.getAllByText(bugununAyeti('en').meal as string).length).toBeGreaterThan(0);
                    fireEvent.press(e.getByTestId(p));
                    expect(turkceKalanlar(e.toJSON() as never, ['Günün', 'Kur'])).toEqual([]);
                    e.unmount();
                }
            } finally {
                act(() => geriAl());
            }
        });

        it('ekran metinleri her dilde dolu ve dilin kendi yazısında', () => {
            const YAZI: Record<string, RegExp> = { pa: /[\u0600-\u06FF]/, ru: /[А-я]/, ar: /[\u0600-\u06FF]/ };
            for (const { kod } of DILLER) {
                for (const [ad, v] of Object.entries(sozluk(kod).gununAyeti.ekran)) {
                    expect(`${kod}.${ad}:${v.trim().length > 0}`).toBe(`${kod}.${ad}:true`);
                    if (YAZI[kod] && !['uzunKunye', 'seyrek', 'sik', 'siradaki'].includes(ad)) expect(`${kod}.${ad}: ${v}`).toMatch(new RegExp(`: .*${YAZI[kod].source}`));
                }
            }
        });
    });
});
