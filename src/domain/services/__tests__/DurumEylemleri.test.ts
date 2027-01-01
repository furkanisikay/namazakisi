/** Durum eylemleri: sistem ekranını açar, açılamazsa uygulama ayarlarına düşer. İzinler burada yoktur. */
import { Linking, Platform } from 'react-native';
import { durumEylemiUygula, SES_AYARLARI_NIYETI } from '../DurumEylemleri';

describe('durumEylemiUygula', () => {
    let ayarlar: jest.SpyInstance;
    let niyet: jest.SpyInstance;
    beforeEach(() => {
        ayarlar = jest.spyOn(Linking, 'openSettings').mockResolvedValue(undefined as never);
        niyet = jest.spyOn(Linking, 'sendIntent').mockResolvedValue(undefined as never);
        // Linking önayarda zaten jest.fn: spyOn çağrı kaydını sıfırlamaz.
        ayarlar.mockClear();
        niyet.mockClear();
        jest.replaceProperty(Platform, 'OS', 'android');
    });
    afterEach(() => jest.restoreAllMocks());

    it('niyeti açar; açılamazsa uygulama ayarlarına düşer', async () => {
        await expect(durumEylemiUygula('sesAyarlari')).resolves.toBe(true);
        expect(niyet).toHaveBeenCalledWith(SES_AYARLARI_NIYETI);
        expect(ayarlar).not.toHaveBeenCalled();
        niyet.mockRejectedValue(new Error('yok'));
        await expect(durumEylemiUygula('sesAyarlari')).resolves.toBe(true);
        expect(ayarlar).toHaveBeenCalled();
    });

    it.each(['bildirimIzni', 'konumIzni', 'takvimIzni', 'tamAlarm', 'tamEkran', 'dnd'] as const)(
        'NÖBETÇİ: %s burada uygulanmaz (ortak kart ister)',
        async (eylem) => {
            await expect(durumEylemiUygula(eylem)).resolves.toBe(false);
            expect(ayarlar).not.toHaveBeenCalled();
            expect(niyet).not.toHaveBeenCalled();
        },
    );
});
