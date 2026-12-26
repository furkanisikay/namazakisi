import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import { konumDegisimBildirimiGonder } from '../KonumBildirimServisi';
import { LocalSeferilikServisi } from '../../../data/local/LocalSeferilikServisi';
import { Depolama } from '../../../data/local/Depolama';
import { DEPOLAMA_ANAHTARLARI } from '../../../core/constants/UygulamaSabitleri';

const palandoken = { ilce: 'Palandöken', il: 'Erzurum' };

describe('KonumBildirimServisi.konumDegisimBildirimiGonder', () => {
    beforeEach(() => {
        jest.clearAllMocks();
        // clearAllMocks implementasyonu silmez; her testte açıkça kur (AGENTS.md).
        (Notifications.getNotificationChannelAsync as jest.Mock).mockResolvedValue(null);
        (Notifications.scheduleNotificationAsync as jest.Mock).mockResolvedValue('id');
    });

    it('Android: sessiz "konum" kanalına, yer adını taşıyan anlık bildirim gönderir', async () => {
        jest.replaceProperty(Platform, 'OS', 'android');

        await konumDegisimBildirimiGonder(palandoken);

        expect(Notifications.scheduleNotificationAsync).toHaveBeenCalledWith({
            content: {
                title: 'Palandöken, Erzurum vakitlerine geçildi',
                body: 'Namaz saatleri buraya göre ayarlandı.',
                data: { tip: 'konum_degisti', kart: expect.any(Object) },
            },
            trigger: { channelId: 'konum' },
        });
    });

    it('kanal YOKSA düşük önemle (sessiz) oluşturulur — arka plan görevi uygulama hiç açılmadan koşabilir', async () => {
        jest.replaceProperty(Platform, 'OS', 'android');

        await konumDegisimBildirimiGonder(palandoken);

        expect(Notifications.setNotificationChannelAsync).toHaveBeenCalledWith(
            'konum',
            expect.objectContaining({ importance: Notifications.AndroidImportance.LOW }),
        );
        // Kanal bildirimden ÖNCE hazır olmalı, yoksa Android 8+ yedek kanala düşürür.
        const kanalSirasi = (Notifications.setNotificationChannelAsync as jest.Mock).mock.invocationCallOrder[0];
        const bildirimSirasi = (Notifications.scheduleNotificationAsync as jest.Mock).mock.invocationCallOrder[0];
        expect(kanalSirasi).toBeLessThan(bildirimSirasi);
    });

    it('kanal VARSA dokunulmaz: önemi sonradan değişmez, kullanıcının ayarı orada yaşar', async () => {
        jest.replaceProperty(Platform, 'OS', 'android');
        (Notifications.getNotificationChannelAsync as jest.Mock).mockResolvedValue({ id: 'konum' });

        await konumDegisimBildirimiGonder(palandoken);

        expect(Notifications.setNotificationChannelAsync).not.toHaveBeenCalled();
        expect(Notifications.scheduleNotificationAsync).toHaveBeenCalledTimes(1);
    });

    it('iOS: kanal kurmadan anında gönderir (bölge takibi iPhone\'da da arka planda)', async () => {
        jest.replaceProperty(Platform, 'OS', 'ios');

        await konumDegisimBildirimiGonder(palandoken);

        expect(Notifications.setNotificationChannelAsync).not.toHaveBeenCalled();
        expect(Notifications.scheduleNotificationAsync).toHaveBeenCalledWith(expect.objectContaining({ trigger: null }));
    });

    it('gönderim patlarsa FIRLATMAZ: konum güncellemesini bozmamalı', async () => {
        jest.replaceProperty(Platform, 'OS', 'android');
        (Notifications.scheduleNotificationAsync as jest.Mock).mockRejectedValue(new Error('izin yok'));

        await expect(konumDegisimBildirimiGonder(palandoken)).resolves.toBeUndefined();
    });
});

describe('şehir anı', () => {
    const erzurum = { lat: 39.9043, lng: 41.2679, ulkeKodu: 'TR' };
    const govdeler = () => (Notifications.scheduleNotificationAsync as jest.Mock).mock.calls.map(([b]) => b.content.body);
    const evKur = (lat: number, lng: number) =>
        jest.spyOn(LocalSeferilikServisi, 'ayarlariOku').mockResolvedValue({ ikamet: { lat, lng } } as never);

    beforeEach(async () => {
        jest.clearAllMocks();
        jest.replaceProperty(Platform, 'OS', 'android');
        (Notifications.scheduleNotificationAsync as jest.Mock).mockResolvedValue('id');
        await Depolama.sil(DEPOLAMA_ANAHTARLARI.SEHIR_FARKI);
        evKur(41.0082, 28.9784);
    });

    it('evden uzakta vaktin farkını söyler, yolda aynı farkı yinelemez', async () => {
        await konumDegisimBildirimiGonder(palandoken, erzurum);
        await konumDegisimBildirimiGonder({ ilce: 'Yakutiye', il: 'Erzurum' }, { ...erzurum, lng: 41.3 });
        expect(govdeler()).toEqual([expect.stringMatching(/ burada .+ erken · \d\d:\d\d$/)]);
    });

    it('iPhone: başlık yer adı, alt başlık vakit farkıdır', async () => {
        jest.replaceProperty(Platform, 'OS', 'ios');
        await konumDegisimBildirimiGonder(palandoken, erzurum);
        expect((Notifications.scheduleNotificationAsync as jest.Mock).mock.calls[0][0].content).toMatchObject({
            title: 'Palandöken, Erzurum',
            subtitle: expect.stringMatching(/ burada .+ erken · \d\d:\d\d$/),
            body: 'Namaz saatleri buraya göre ayarlandı.',
        });
    });

    it('küçük adımlar birikip eşiği geçince yeniden söyler', async () => {
        for (const lng of [36, 36.8, 37.6]) await konumDegisimBildirimiGonder(palandoken, { ...erzurum, lng });
        expect(govdeler()).toHaveLength(2);
    });

    it('evin yanında ve başka ülkede olağan bildirim kalır', async () => {
        await konumDegisimBildirimiGonder(palandoken, { lat: 40.99, lng: 29.03, ulkeKodu: 'TR' });
        await konumDegisimBildirimiGonder(palandoken, { lat: 52.52, lng: 13.4, ulkeKodu: 'DE' });
        expect(govdeler()).toEqual(Array(2).fill('Namaz saatleri buraya göre ayarlandı.'));
    });
});
