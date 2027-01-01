/** İzin kapısı: durum okuma, pencere mi ayar sayfası mı kararı, doğru ayar sayfası. */
import { Linking, Platform } from 'react-native';

const mockAlan = jest.fn();
jest.mock('../CihazDurumOkuyucu', () => ({
    ...jest.requireActual('../CihazDurumOkuyucu'),
    alaniOku: (...a: unknown[]) => mockAlan(...a),
}));
const mockKonum = {
    getForegroundPermissionsAsync: jest.fn(),
    getBackgroundPermissionsAsync: jest.fn(),
    requestForegroundPermissionsAsync: jest.fn(),
    requestBackgroundPermissionsAsync: jest.fn(),
};
jest.mock('expo-location', () => mockKonum);
const mockErisim = jest.fn();
jest.mock('../../../../modules/expo-cami-geofence/src', () => ({ erisimAyariniAc: () => mockErisim() }));

import { ayardaBiter, izinAyariniAc, izinIste, izinOku, pencereAcilir } from '../IzinServisi';

const surum = (os: 'android' | 'ios', api = 35) => {
    jest.replaceProperty(Platform, 'OS', os);
    jest.spyOn(Platform, 'Version', 'get').mockReturnValue(api);
};

let ayarlar: jest.SpyInstance;
let niyet: jest.SpyInstance;
beforeEach(() => {
    jest.clearAllMocks();
    ayarlar = jest.spyOn(Linking, 'openSettings').mockResolvedValue(undefined as never);
    niyet = jest.spyOn(Linking, 'sendIntent').mockResolvedValue(undefined as never);
    ayarlar.mockClear();
    niyet.mockClear();
    surum('android');
});
afterEach(() => jest.restoreAllMocks());

describe('izinOku', () => {
    it('açık/kapalı izinler: açık → verildi, kapalı → reddedildi, okunamadı → null', async () => {
        mockAlan.mockResolvedValueOnce(true).mockResolvedValueOnce(false).mockResolvedValueOnce(null);
        expect([await izinOku('dnd'), await izinOku('tamEkran'), await izinOku('alarm')]).toEqual(['verildi', 'reddedildi', null]);
    });

    it('"her zaman" konum: yalnız "kullanırken" verilmişse YETMEZ', async () => {
        mockAlan.mockResolvedValue('verildi');
        mockKonum.getBackgroundPermissionsAsync.mockResolvedValue({ status: 'denied', canAskAgain: true });
        expect(await izinOku('cami')).toBe('sorulabilir');
        expect(await izinOku('konum')).toBe('verildi');
        mockKonum.getBackgroundPermissionsAsync.mockResolvedValue({ status: 'granted' });
        expect(await izinOku('cami')).toBe('verildi');
    });

    it('okuma fırlatırsa null', async () => {
        mockAlan.mockRejectedValue(new Error('x'));
        expect(await izinOku('takvim')).toBeNull();
    });
});

describe('pencere mi ayar sayfası mı', () => {
    it('reddedilmiş izinde ve Android 13 öncesi bildirimde pencere yoktur', () => {
        expect(pencereAcilir('bildirim', 'sorulabilir')).toBe(true);
        expect(pencereAcilir('bildirim', 'reddedildi')).toBe(false);
        surum('android', 32);
        expect(pencereAcilir('bildirim', 'sorulabilir')).toBe(false);
        expect(pencereAcilir('takvim', 'sorulabilir')).toBe(true);
    });

    it('"her zaman" konum Android 11+ telefonda ayar sayfasında biter', () => {
        expect(ayardaBiter('cami')).toBe(true);
        expect(ayardaBiter('konum')).toBe(false);
        surum('android', 29);
        expect(ayardaBiter('cami')).toBe(false);
        surum('ios', 26);
        expect(ayardaBiter('yol')).toBe(false);
    });
});

describe('izinIste', () => {
    it('"her zaman" konum: ön plan reddedilirse arka plan istenmez; zaten varsa yeniden sorulmaz', async () => {
        mockKonum.getForegroundPermissionsAsync.mockResolvedValue({ status: 'undetermined' });
        mockKonum.requestForegroundPermissionsAsync.mockResolvedValue({ status: 'denied' });
        await izinIste('cami');
        expect(mockKonum.requestBackgroundPermissionsAsync).not.toHaveBeenCalled();
        mockKonum.requestForegroundPermissionsAsync.mockClear();
        mockKonum.getForegroundPermissionsAsync.mockResolvedValue({ status: 'granted' });
        await izinIste('cami');
        expect(mockKonum.requestForegroundPermissionsAsync).not.toHaveBeenCalled();
        expect(mockKonum.requestBackgroundPermissionsAsync).toHaveBeenCalledTimes(1);
    });
});

describe('izinAyariniAc', () => {
    it('bildirimin kendi sayfası; açılamazsa uygulamanın ayarları', async () => {
        expect(await izinAyariniAc('bildirim')).toBe(true);
        expect(niyet).toHaveBeenCalledWith('android.settings.APP_NOTIFICATION_SETTINGS', expect.arrayContaining([
            { key: 'android.provider.extra.APP_PACKAGE', value: 'com.furkanisikay.namazakisi' },
        ]));
        expect(ayarlar).not.toHaveBeenCalled();
        niyet.mockRejectedValue(new Error('yok'));
        expect(await izinAyariniAc('bildirim')).toBe(true);
        expect(ayarlar).toHaveBeenCalledTimes(1);
    });

    it('Rahatsız Etmeyin sayfası açılamazsa uygulamanın ayarları', async () => {
        mockErisim.mockResolvedValue('acildi');
        await izinAyariniAc('dnd');
        expect(ayarlar).not.toHaveBeenCalled();
        mockErisim.mockResolvedValue('acilamadi');
        await izinAyariniAc('dnd');
        expect(ayarlar).toHaveBeenCalledTimes(1);
    });
});
