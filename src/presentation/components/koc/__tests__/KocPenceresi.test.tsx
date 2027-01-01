import * as React from 'react';
import { Dimensions, Platform, StyleSheet } from 'react-native';
import type { NafileAyarlari } from '../../../../core/nafile/nafileTipleri';
import { configureStore } from '@reduxjs/toolkit';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { Provider } from 'react-redux';
import { presetMatrisiOlustur } from '../../../../core/muhafiz/matrisIslemleri';
import nafileReducer from '../../../store/nafileSlice';
import yatisReducer from '../../../store/yatisHatirlatmaSlice';
import { varsayilanYatisAyarlari, type YatisAyarlari } from '../../../../core/yatis/yatisAyarlari';
import muhafizReducer, { HATIRLATMA_PRESETLERI, type MuhafizAyarlari } from '../../../store/muhafizSlice';
import { KocPenceresi, type KocPenceresiOnerisi } from '../KocPenceresi';

jest.mock('@expo/vector-icons/FontAwesome5', () => 'FontAwesome5');
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }));
const mockIzin = { izinIste: jest.fn(), tamAlarm: true as boolean, tamAlarmAyariAc: jest.fn(), ayariAc: jest.fn() };
const mockIzinAl = jest.fn(async (..._a: unknown[]) => true);
jest.mock('../../../components/izin/izinAl', () => ({ izinAl: (...a: unknown[]) => mockIzinAl(...a), modalKapansin: async () => undefined, izinHostuBagla: () => () => undefined }));
const mockRizaVer = jest.fn();
const mockPlanla = jest.fn();
const mockKabul = jest.fn((..._a: unknown[]) => Promise.resolve());
jest.mock('../../../hooks/useAlarmIzinleri', () => ({ useAlarmIzinleri: () => mockIzin }));
jest.mock('../../../hooks/useGenelRiza', () => ({ useGenelRiza: () => ({ ver: mockRizaVer }) }));
jest.mock('../../../hooks/useMuhafizPlanlama', () => ({ useMuhafizPlanlama: () => ({ planlamayiKuyrugaAl: mockPlanla }) }));
jest.mock('../../../hooks/useHareketAzalt', () => ({ useHareketAzalt: () => true }));
jest.mock('../../../hooks/useDonanimGeriTusu', () => ({ useDonanimGeriTusu: jest.fn() }));
jest.mock('../../../../domain/services/KocOneriServisi', () => ({ kocOnerisiKabulEdildi: (...a: unknown[]) => mockKabul(...a) }));

jest.mock('../../../../data/local/LocalNafileServisi', () => ({
    ...jest.requireActual('../../../../data/local/LocalNafileServisi'),
    LocalNafileServisi: { saveAyarlar: async (a: unknown) => { mockNafile = a; return true; }, getAyarlar: async () => mockNafile },
}));
jest.mock('../../../../domain/services/NafileHatirlatmaServisi', () => ({
    NafileHatirlatmaServisi: { getInstance: () => ({ hatirlatmalariGuncelle: jest.fn() }) },
}));
jest.mock('../../../../data/local/LocalYatisHatirlatmaServisi', () => ({
    LocalYatisHatirlatmaServisi: { saveAyarlar: async (a: unknown) => { mockYatis = a; return true; }, getAyarlar: async () => mockYatis },
}));
jest.mock('../../../../domain/services/YatisHatirlatmaServisi', () => ({
    YatisHatirlatmaServisi: { getInstance: () => ({ hatirlatmalariGuncelle: jest.fn() }) },
}));
let mockNafile: unknown = null;
let mockYatis: unknown = null;

const ac = async (oneri: KocPenceresiOnerisi = { id: 'sabahAlarmi', vakit: 'imsak' }, aktif = true) => {
    const store = configureStore({
        reducer: {
            muhafiz: muhafizReducer,
            nafile: nafileReducer,
            konum: () => ({ koordinatlar: { lat: 41.0082, lng: 28.9784 } }),
            vakitSayac: () => ({ ayarlar: {} }),
            yatisHatirlatma: yatisReducer,
        },
        preloadedState: {
            muhafiz: { ...muhafizReducer(undefined, { type: '@@x' }), aktif, matris: presetMatrisiOlustur(HATIRLATMA_PRESETLERI.normal.seviyeler, false) },
            nafile: { ...nafileReducer(undefined, { type: '@@x' }), yuklendi: true },
        },
    } as never) as unknown as { getState: () => { muhafiz: MuhafizAyarlari; nafile: { ayarlar: NafileAyarlari } }; dispatch: never };
    const onKapat = jest.fn();
    const onTakvim = jest.fn();
    await render(<Provider store={store as never}><KocPenceresi oneri={oneri} onKapat={onKapat} onTakvim={onTakvim} /></Provider>);
    const alarmVar = () => store.getState().muhafiz.matris!.imsak.seviyeler.some((x) => x.kanallar.alarm === true);
    return { onKapat, onTakvim, alarmVar, store };
};

beforeEach(() => {
    jest.clearAllMocks();
    mockIzin.tamAlarm = true;
    mockIzin.izinIste.mockResolvedValue('izinli');
    jest.replaceProperty(Platform, 'OS', 'android');
});

it('tek dokunuşla kurar, aynı yerden kapatır', async () => {
    const { alarmVar } = await ac();
    await fireEvent.press(screen.getByTestId('koc-birincil'));
    await waitFor(() => expect(screen.getByText('Ayarlandı')).toBeTruthy());
    expect(alarmVar()).toBe(true);
    expect(mockRizaVer).toHaveBeenCalledWith({ alarmOnayi: true });
    expect(mockKabul).toHaveBeenCalledWith('sabahAlarmi', expect.any(String));
    await fireEvent.press(screen.getByTestId('koc-ikincil'));
    await waitFor(() => expect(screen.getByText('Sabahları alarmla kalkın')).toBeTruthy());
    expect(alarmVar()).toBe(false);
    expect(mockPlanla).toHaveBeenCalledTimes(2);
});

it.each(['ios', 'android'] as const)('%s izin vermezse alarm açılmış görünmez', async (os) => {
    jest.replaceProperty(Platform, 'OS', os);
    mockIzin.tamAlarm = false;
    mockIzinAl.mockResolvedValueOnce(false);
    const { alarmVar } = await ac();
    await fireEvent.press(screen.getByTestId('koc-birincil'));
    await waitFor(() => expect(mockIzinAl).toHaveBeenCalledWith('alarm'));
    expect(alarmVar()).toBe(false);
    expect(mockRizaVer).not.toHaveBeenCalled();
});

it('ayarlar okunmadan çizilmez', async () => {
    await ac(undefined, false);
    expect(screen.queryByTestId('koc-penceresi')).toBeNull();
});

it('sesli okumayı yalnız o vaktin bir adımında açar, kapatınca iz bırakmaz', async () => {
    const { store } = await ac({ id: 'sesliOkuma', vakit: 'ikindi' });
    expect(screen.getByText('İkindi vaktini sesli duyun')).toBeTruthy();
    const once = store.getState().muhafiz.matris!;
    await fireEvent.press(screen.getByTestId('koc-birincil'));
    await waitFor(() => expect(screen.getByText('Ayarlandı')).toBeTruthy());
    const acik = store.getState().muhafiz.matris!;
    expect(acik.ikindi.seviyeler.filter((x) => x.kanallar.sesli)).toHaveLength(1);
    expect(acik.ogle).toEqual(once.ogle);
    expect(mockRizaVer).toHaveBeenCalledWith({ sesliOnayi: true });
    await fireEvent.press(screen.getByTestId('koc-ikincil'));
    await waitFor(() => expect(screen.getByText('İkindi vaktini sesli duyun')).toBeTruthy());
    expect(store.getState().muhafiz.matris!.ikindi.seviyeler.some((x) => x.kanallar.sesli)).toBe(false);
});

it('öne alınan hatırlatma eski zamanlamasına döner; takvim yolu pencereyi kapatır', async () => {
    const { store, onKapat, onTakvim } = await ac({ id: 'erkenHatirlatma', vakit: 'ogle' });
    const once = store.getState().muhafiz.matris!.ogle.seviyeler.map((x) => x.esikDk);
    await fireEvent.press(screen.getByTestId('koc-birincil'));
    await waitFor(() => expect(store.getState().muhafiz.matris!.ogle.yon).toBe('girisindenItibaren'));
    await fireEvent.press(screen.getByTestId('koc-ikincil'));
    await waitFor(() => expect(store.getState().muhafiz.matris!.ogle.yon).toBe('cikisaDogru'));
    expect(store.getState().muhafiz.matris!.ogle.seviyeler.map((x) => x.esikDk)).toEqual(once);
    await fireEvent.press(screen.getByTestId('koc-takvim'));
    expect(onKapat).toHaveBeenCalled();
    expect(onTakvim).toHaveBeenCalled();
});

it('kuşluğu günlük akışa ve hatırlatmaya ekler', async () => {
    const { store } = await ac({ id: 'kusluk', vakit: 'imsak' });
    await fireEvent.press(screen.getByTestId('koc-birincil'));
    await waitFor(() => expect(screen.getByText('Ayarlandı')).toBeTruthy());
    const a = store.getState().nafile.ayarlar;
    expect([a.gosterge.kusluk, a.hatirlatmalar.kusluk.aktif]).toEqual([true, true]);
});

it('yatsıyı alışılan saatten önce hatırlatır, geri alınca eski ayar döner', async () => {
    const eski = varsayilanYatisAyarlari();
    mockYatis = eski;
    await ac({ id: 'erkenYatsi', vakit: 'yatsi', ek: { esikDk: 22 * 60, gece: 9, sabah: 8, gecGece: 7, gecSabah: 2 } });
    await waitFor(() => expect(screen.getByText('Erken kıldığınız 9 gecenin sabahında 8 kez kalktınız. Geç kıldığınız 7 gecede 2 kez.')).toBeTruthy());
    expect(screen.getByText('Her akşam 21:45. Kıldıysanız gelmez.')).toBeTruthy();
    // Düğme kurulan şeyi söyler; varsayılan etiket sesli okumanındır.
    expect(screen.getByText('Açın')).toBeTruthy();
    expect(screen.queryByText('Sesli okumayı açın')).toBeNull();
    await fireEvent.press(screen.getByTestId('koc-birincil'));
    await waitFor(() => expect(screen.getByText('Ayarlandı')).toBeTruthy());
    expect(mockYatis).toMatchObject({ aktif: true, saat: 22, dakika: 0, muhasebe: false, yatsiHatirlatmasi: true, onceDk: 15 });
    await fireEvent.press(screen.getByTestId('koc-ikincil'));
    await waitFor(() => expect((mockYatis as YatisAyarlari).aktif).toBe(false));
    expect(mockYatis).toEqual(eski);
});

it('NÖBETÇİ: kapalı duran kişisel yatış düzeni silinmez; yalnız saat ve yatağa en yakın adım değişir', async () => {
    const v = varsayilanYatisAyarlari();
    const [adim] = v.adimlar;
    const uzak = { ...adim, esikDk: 60, kanallar: { bildirim: true, titresim: true } };
    mockYatis = { ...v, saat: 0, dakika: 30, adimlar: [uzak, { ...adim, kanallar: { sesli: true } }] };
    await ac({ id: 'erkenYatsi', vakit: 'yatsi', ek: { esikDk: 22 * 60, gece: 9, sabah: 8, gecGece: 7, gecSabah: 2 } });
    await fireEvent.press(await screen.findByTestId('koc-birincil'));
    await waitFor(() => expect((mockYatis as YatisAyarlari).aktif).toBe(true));
    const { saat, dakika, muhasebe, adimlar } = mockYatis as YatisAyarlari;
    expect([saat, dakika, muhasebe]).toEqual([22, 0, true]);
    expect(adimlar.map((a) => a.esikDk)).toEqual([60, 15]);
    expect(adimlar[0].kanallar).toMatchObject({ bildirim: true, titresim: true });
    expect(adimlar[1].kanallar.sesli).toBe(true);
    expect(adimlar[1].kanallar.bildirim).not.toBe(true);
});

it('vaktin erken bittiği günü yazar, hatırlatmayı öne alır', async () => {
    const { store } = await ac({ id: 'gunKisaliyor', vakit: 'ikindi', ek: { cikis: new Date(2026, 9, 29, 18, 4).getTime(), alisilan: new Date(2026, 9, 29, 18, 5).getTime() } });
    expect(screen.getByText('Genelde 18:05 gibi kılıyorsunuz. Perşembe vaktin sonu 18:04.')).toBeTruthy();
    expect(screen.getByText(/^Vakit girince başlar: ilk hatırlatma \d\d:\d\d, sonuncusu \d\d:\d\d/)).toBeTruthy();
    await fireEvent.press(screen.getByTestId('koc-birincil'));
    await waitFor(() => expect(screen.getByText('Ayarlandı')).toBeTruthy());
    expect(store.getState().muhafiz.matris!.ikindi.yon).toBe('girisindenItibaren');
});

it('bayramdan sonra sabah alarmını kurar', async () => {
    const { alarmVar } = await ac({ id: 'bayramSonrasi', vakit: 'imsak' });
    await fireEvent.press(screen.getByTestId('koc-birincil'));
    await waitFor(() => expect(alarmVar()).toBe(true));
});

it.each([[360, 328 / 1.5], [440, 260], [800, 260]])('%i genişlikte resim düğme kadar geniş kalır', async (width, height) => {
    const eski = Dimensions.get('window');
    Dimensions.set({ window: { ...eski, width } });
    await ac();
    // aspectRatio ile birlikte verilen üst sınır eni de daraltır.
    const stil = StyleSheet.flatten(screen.getByTestId('koc-sahne', { includeHiddenElements: true }).props.style);
    expect(stil).toMatchObject({ width: '100%', height });
    expect(stil.aspectRatio).toBeUndefined();
    await screen.unmount();
    Dimensions.set({ window: eski });
});

it('daha az hatırlatma: tek dokunuşla Hafif düzeye geçer, geri alınca eski düzen birebir döner', async () => {
    const { store } = await ac({ id: 'hafifDuzey', vakit: 'ogle' });
    const once = store.getState().muhafiz;
    expect(screen.getByText('Hatırlatma düzeyi: Hafif')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('koc-birincil'));
    await waitFor(() => expect(screen.getByText('Ayarlandı')).toBeTruthy());
    expect(store.getState().muhafiz.yogunluk).toBe('hafif');
    expect(store.getState().muhafiz.matris!.ogle.seviyeler).toHaveLength(HATIRLATMA_PRESETLERI.hafif.seviyeler.length);
    expect(mockKabul).toHaveBeenCalledWith('hafifDuzey', expect.any(String));
    await fireEvent.press(screen.getByTestId('koc-ikincil'));
    await waitFor(() => expect(store.getState().muhafiz.yogunluk).toBe(once.yogunluk));
    expect(store.getState().muhafiz.matris).toEqual(once.matris);
});
