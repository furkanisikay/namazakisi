import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { DEPOLAMA_ANAHTARLARI } from '../../../core/constants/UygulamaSabitleri';

const mockYakin = jest.fn();
const mockGun = jest.fn();
const mockKuyruk = jest.fn();
jest.mock('expo-notifications', () => ({
    scheduleNotificationAsync: jest.fn().mockResolvedValue('id'),
    dismissNotificationAsync: jest.fn().mockResolvedValue(undefined),
    cancelScheduledNotificationAsync: jest.fn().mockResolvedValue(undefined),
    SchedulableTriggerInputTypes: { TIME_INTERVAL: 'timeInterval' },
}));
jest.mock('../IosCamiAramaServisi', () => ({ yakinCamileriBul: (...a: unknown[]) => mockYakin(...a) }));
jest.mock('../../../data/local/LocalNamazServisi', () => ({ localNamazlariGetir: (...a: unknown[]) => mockGun(...a) }));
jest.mock('../KildimKuyruguServisi', () => ({
    KildimKuyruguServisi: { getInstance: () => ({ bekleyenleriIsle: mockKuyruk }) },
}));
jest.mock('../iosBildirimGorunusu', () => ({
    iosGorunusu: (title: string, body: string, kart: () => { ust: string }) => ({ title, subtitle: kart().ust, body }),
}));
jest.mock('../../../core/widget/widgetYuku', () => {
    const gercek = jest.requireActual('../../../core/widget/widgetYuku');
    return { ...gercek, widgetVerisiOlustur: () => ({ vakitler: mockVakitler }) };
});

const DK = 60_000;
const OGLE = Date.UTC(2026, 0, 5, 10, 30); // Pazartesi
const mockVakitler = [
    { vakit: 'sabah', ms: OGLE - 6 * 60 * DK, tarih: '2026-01-05' },
    { vakit: 'gunes', ms: OGLE - 5 * 60 * DK, tarih: '2026-01-05' },
    { vakit: 'ogle', ms: OGLE, tarih: '2026-01-05' },
    { vakit: 'ikindi', ms: OGLE + 3 * 60 * DK, tarih: '2026-01-05' },
];

import {
    iosCamiBildiriminiYaz,
    iosCamiBolgeleriniHazirla,
    iosCamiHaricindenCikar,
    iosCamiHaricleriniOku,
    iosCamiHaricTut,
    iosCamiOlayiniIsle,
} from '../IosCamiBildirimServisi';

const zamanla = Notifications.scheduleNotificationAsync as jest.Mock;
const kildimYok = { basarili: true, veri: { namazlar: [{ namazAdi: 'Öğle', tamamlandi: false }] } };

beforeEach(async () => {
    jest.clearAllMocks();
    jest.replaceProperty(Platform, 'OS', 'ios');
    await AsyncStorage.clear();
    await AsyncStorage.setItem(DEPOLAMA_ANAHTARLARI.KONUM_AYARLARI, JSON.stringify({ koordinatlar: { lat: 41, lng: 29 } }));
    mockYakin.mockResolvedValue([{ id: 'osm:n1', ad: 'Mihrimah Sultan', lat: 41, lng: 29, mesafeM: 120 }]);
    mockGun.mockResolvedValue(kildimYok);
    mockKuyruk.mockResolvedValue(undefined);
    await iosCamiBildiriminiYaz(true);
    await iosCamiBolgeleriniHazirla(41, 29);
});

afterEach(() => jest.restoreAllMocks());

const sonra = (ms: number) => OGLE + ms;

it('kapalıyken bölge eklemez ve olayı işlemez', async () => {
    await iosCamiBildiriminiYaz(false);
    expect(await iosCamiBolgeleriniHazirla(41, 29)).toEqual([]);
    await iosCamiOlayiniIsle(true, 'cami:osm:n1', sonra(5 * DK));
    expect(zamanla).not.toHaveBeenCalled();
});

it('Android telefonda kapalı sayılır (orada native Camideyim var)', async () => {
    jest.replaceProperty(Platform, 'OS', 'android');
    expect(await iosCamiBolgeleriniHazirla(41, 29)).toEqual([]);
});

it('kurulumdan hemen sonraki durum bildirimi giriş sayılmaz', async () => {
    jest.spyOn(Date, 'now').mockReturnValue(OGLE);
    await iosCamiBolgeleriniHazirla(41, 29);
    await iosCamiOlayiniIsle(true, 'cami:osm:n1', OGLE + 10_000);
    expect(zamanla).not.toHaveBeenCalled();
});

it('vakitte giriş sessiz "Camidesiniz", çıkış sesli "Kıldınız mı?" sorar; Kıldım ve Cami değil düğmeli kategori', async () => {
    jest.spyOn(Date, 'now').mockReturnValue(OGLE - 60 * DK);
    await iosCamiBolgeleriniHazirla(41, 29);
    await iosCamiOlayiniIsle(true, 'cami:osm:n1', sonra(5 * DK));
    expect(zamanla).toHaveBeenCalledTimes(1);
    const giris = zamanla.mock.calls[0][0];
    expect(giris.content).toMatchObject({
        title: 'Camidesiniz',
        subtitle: 'Mihrimah Sultan',
        categoryIdentifier: 'ios_cami_category',
        interruptionLevel: 'passive',
        data: { tip: 'muhafiz', vakit: 'ogle', tarih: '2026-01-05', yer: 'osm:n1' },
    });
    // Kalma eşiği (3 dk) dolunca görünür: önünden geçen çıkınca iptal edilir.
    expect(giris.trigger).toEqual({ type: 'timeInterval', seconds: 180 });

    await iosCamiOlayiniIsle(false, 'cami:osm:n1', sonra(25 * DK));
    expect(Notifications.dismissNotificationAsync).toHaveBeenCalledWith('ios_cami_giris');
    expect(mockKuyruk).toHaveBeenCalled();
    const cikis = zamanla.mock.calls[1][0];
    expect(cikis.content).toMatchObject({ title: 'Öğle namazını kıldınız mı?', interruptionLevel: 'active', sound: 'default' });
});

it('vakit dışında giriş sayılmaz; kılınmışsa çıkışta sorulmaz', async () => {
    jest.spyOn(Date, 'now').mockReturnValue(OGLE - 60 * DK);
    await iosCamiBolgeleriniHazirla(41, 29);
    await iosCamiOlayiniIsle(true, 'cami:osm:n1', sonra(2 * 60 * DK));
    expect(zamanla).not.toHaveBeenCalled();

    await iosCamiOlayiniIsle(true, 'cami:osm:n1', sonra(DK));
    mockGun.mockResolvedValue({ basarili: true, veri: { namazlar: [{ namazAdi: 'Öğle', tamamlandi: true }] } });
    await iosCamiOlayiniIsle(false, 'cami:osm:n1', sonra(20 * DK));
    expect(zamanla).toHaveBeenCalledTimes(1);
});

it('önünden geçmek (3 dk altı) soru doğurmaz, bekleyen "Camidesiniz" de iptal olur', async () => {
    jest.spyOn(Date, 'now').mockReturnValue(OGLE - 60 * DK);
    await iosCamiBolgeleriniHazirla(41, 29);
    await iosCamiOlayiniIsle(true, 'cami:osm:n1', sonra(DK));
    await iosCamiOlayiniIsle(false, 'cami:osm:n1', sonra(2 * DK));
    expect(zamanla).toHaveBeenCalledTimes(1);
    expect(Notifications.cancelScheduledNotificationAsync).toHaveBeenCalledWith('ios_cami_giris');
});

it('"Cami değil": yer bir daha sorulmaz, izlenmez; anahtar kapanıp açılsa da kalır, geri alınabilir', async () => {
    jest.spyOn(Date, 'now').mockReturnValue(OGLE - 60 * DK);
    await iosCamiBolgeleriniHazirla(41, 29);
    await iosCamiOlayiniIsle(true, 'cami:osm:n1', sonra(5 * DK));
    expect(await iosCamiHaricTut('osm:n1')).toBe('Mihrimah Sultan');
    expect(Notifications.dismissNotificationAsync).toHaveBeenCalledWith('ios_cami_giris');

    // Açık camide hâli kalktı: çıkışta soru yok; yeni giriş de sayılmaz.
    await iosCamiOlayiniIsle(false, 'cami:osm:n1', sonra(25 * DK));
    await iosCamiOlayiniIsle(true, 'cami:osm:n1', sonra(30 * DK));
    expect(zamanla).toHaveBeenCalledTimes(1);
    expect(await iosCamiBolgeleriniHazirla(41, 29)).toEqual([]);

    await iosCamiBildiriminiYaz(false);
    await iosCamiBildiriminiYaz(true);
    expect(await iosCamiHaricleriniOku()).toEqual([{ id: 'osm:n1', ad: 'Mihrimah Sultan' }]);

    await iosCamiHaricindenCikar('osm:n1');
    expect(await iosCamiHaricleriniOku()).toEqual([]);
    expect(await iosCamiBolgeleriniHazirla(41, 29)).toHaveLength(1);
});
