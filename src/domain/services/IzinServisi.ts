/**
 * Telefon izinlerinin TEK kapısı: oku, iste, doğru ayar sayfasını aç.
 *
 * Ekranlar burayı doğrudan ÇAĞIRMAZ, `izinAl(tur)` kullanır (`components/izin`): izin yetiyorsa
 * hiçbir şey göstermez, yetmiyorsa önce açıklama kartını açar. Başka dosyada izin isteği yazmak
 * yasaktır; nöbetçi `aciklamasizIzin.test.ts` bütün kaynağı (saat ve televizyon dahil) tarar.
 *
 * Native modüller TEMBEL yüklenir (`CihazDurumOkuyucu` ile aynı gerekçe).
 */
import { Linking, Platform } from 'react-native';
import type { IzinDurumu } from '../../core/cihaz/durumNotlari';
import type { IzinTuru } from '../../core/cihaz/izinTurleri';
import { DEPOLAMA_ANAHTARLARI } from '../../core/constants/UygulamaSabitleri';
import { Depolama } from '../../data/local/Depolama';
import { alaniOku, izinCoz } from './CihazDurumOkuyucu';

/** Uygulama kimliği (`BileklikRehberKarti` ile aynı sabit). */
const ANDROID_PAKET_ADI = 'com.furkanisikay.namazakisi';
/** Bildirim izni çalışma zamanı izni olarak Android 13 ile geldi; öncesinde pencere yoktur. */
const ANDROID_BILDIRIM_IZNI_API = 33;
/** Android 11'den beri "her zaman" konum yalnız ayar sayfasından verilir. */
const ANDROID_HER_ZAMAN_AYARDA_API = 30;

const android = (): boolean => Platform.OS === 'android';
const api = (): number => Number(Platform.Version);

const konumModulu = () => require('expo-location') as typeof import('expo-location');
const kamera = () => (require('expo-camera') as typeof import('expo-camera')).Camera;

/** Açık/kapalı okunan Android izinleri: kapalıysa pencere yoktur, doğrudan ayar sayfası. */
const anahtardan = (acik: boolean | null): IzinDurumu | null => (acik === null ? null : acik ? 'verildi' : 'reddedildi');

const kameraOku = async (): Promise<IzinDurumu | null> => izinCoz(await kamera().getCameraPermissionsAsync());

async function herZamanKonumOku(): Promise<IzinDurumu | null> {
    const arka = izinCoz(await konumModulu().getBackgroundPermissionsAsync());
    if (arka === 'verildi') return arka;
    // Ön plan izni kapatıldıysa arka plan penceresi de açılmaz.
    return (await alaniOku('konumIzni')) === 'reddedildi' ? 'reddedildi' : arka;
}

const OKUYUCULAR: Record<IzinTuru, () => Promise<IzinDurumu | null>> = {
    bildirim: () => alaniOku('bildirimIzni'),
    konum: () => alaniOku('konumIzni'),
    cami: herZamanKonumOku,
    yol: herZamanKonumOku,
    dnd: async () => anahtardan(await alaniOku('dndErisimi')),
    kible: kameraOku,
    qr: kameraOku,
    // iOS yerel ağ izninin durumunu hiçbir uygulamaya söylemez; kart bir kez gösterilir.
    yerelAg: async () => {
        if (android()) return 'verildi';
        return (await Depolama.ham(DEPOLAMA_ANAHTARLARI.YEREL_AG_ANLATILDI)) ? 'verildi' : 'sorulabilir';
    },
    takvim: () => alaniOku('takvimIzni'),
    takvimEkle: () => alaniOku('takvimIzni'),
    alarm: async () => {
        if (android()) return anahtardan(await alaniOku('tamAlarm'));
        const d = await alaniOku('alarmKit');
        return d === 'izinli' ? 'verildi' : d === 'belirsiz' ? 'sorulabilir' : d === 'reddedildi' ? 'reddedildi' : null;
    },
    tamEkran: async () => anahtardan(await alaniOku('tamEkran')),
    sayac: async () => {
        const d = android() ? await alaniOku('canliGuncelleme') : null;
        return d === 'acik' ? 'verildi' : d === 'kapali' ? 'reddedildi' : null;
    },
};

/** İznin güncel durumu, hiçbir pencere açmadan. `null` = bilinmiyor ya da bu telefonda yok. */
export async function izinOku(tur: IzinTuru): Promise<IzinDurumu | null> {
    try {
        return await OKUYUCULAR[tur]();
    } catch {
        return null;
    }
}

/** Bu durumda telefonun penceresi açılabilir mi? Hayırsa tek yol ayar sayfasıdır. */
export function pencereAcilir(tur: IzinTuru, durum: IzinDurumu): boolean {
    return durum === 'sorulabilir' && !(tur === 'bildirim' && android() && api() < ANDROID_BILDIRIM_IZNI_API);
}

/** Pencere açılsa bile iş ayar sayfasında mı biter (Android 11+ "her zaman" konum)? */
export function ayardaBiter(tur: IzinTuru): boolean {
    return (tur === 'cami' || tur === 'yol') && android() && api() >= ANDROID_HER_ZAMAN_AYARDA_API;
}

const kameraIste = () => kamera().requestCameraPermissionsAsync();
const takvimIste = () => (require('expo-calendar/legacy') as typeof import('expo-calendar/legacy')).requestCalendarPermissionsAsync();

async function herZamanKonumIste(): Promise<void> {
    const L = konumModulu();
    if ((await L.getForegroundPermissionsAsync())?.status !== 'granted') {
        if ((await L.requestForegroundPermissionsAsync())?.status !== 'granted') return;
    }
    await L.requestBackgroundPermissionsAsync();
}

const ISTEKLER: Partial<Record<IzinTuru, () => Promise<unknown>>> = {
    bildirim: () => {
        const N = require('expo-notifications') as typeof import('expo-notifications');
        // `allowBadge: false` bilinçlidir: simgede kalan sayı, hatırlatmayı borç hissine çevirir.
        return N.requestPermissionsAsync({
            ios: { allowAlert: true, allowSound: true, allowBadge: false, provideAppNotificationSettings: true },
        });
    },
    konum: () => konumModulu().requestForegroundPermissionsAsync(),
    cami: herZamanKonumIste,
    yol: herZamanKonumIste,
    kible: kameraIste,
    qr: kameraIste,
    // Pencereyi iOS ilk bağlantıda kendisi açar.
    yerelAg: () => Depolama.hamYaz(DEPOLAMA_ANAHTARLARI.YEREL_AG_ANLATILDI, '1'),
    takvim: takvimIste,
    takvimEkle: takvimIste,
    alarm: () =>
        (require('../../../modules/expo-muhafiz-alarmkit/src') as typeof import('../../../modules/expo-muhafiz-alarmkit/src')).alarmKitIzniIste(),
};

/** Telefonun penceresini açar; yalnız açıklamadan SONRA. Sonucu `izinOku` söyler. */
export async function izinIste(tur: IzinTuru): Promise<void> {
    try {
        await ISTEKLER[tur]?.();
    } catch {
        // Durum yeniden okunur.
    }
}

async function uygulamaAyarlari(): Promise<boolean> {
    try {
        await Linking.openSettings();
        return true;
    } catch {
        return false;
    }
}

const ANDROID_AYARLARI: Partial<Record<IzinTuru, () => Promise<boolean>>> = {
    bildirim: async () => {
        await Linking.sendIntent('android.settings.APP_NOTIFICATION_SETTINGS', [
            { key: 'android.provider.extra.APP_PACKAGE', value: ANDROID_PAKET_ADI },
            { key: 'app_package', value: ANDROID_PAKET_ADI },
        ]);
        return true;
    },
    alarm: async () => {
        await (require('./SistemDurumuOkuyucu') as typeof import('./SistemDurumuOkuyucu')).alarmIzniAyariniAc();
        return true;
    },
    tamEkran: () => (require('./MuhafizAlarmKoprusu') as typeof import('./MuhafizAlarmKoprusu')).tamEkranAyariniAc(),
    dnd: async () =>
        (await (require('../../../modules/expo-cami-geofence/src') as typeof import('../../../modules/expo-cami-geofence/src')).erisimAyariniAc()) !==
        'acilamadi',
    sayac: async () =>
        (await (
            require('../../../modules/expo-countdown-notification/src') as typeof import('../../../modules/expo-countdown-notification/src')
        ).canliAyarlariniAc()) !== null,
};

/** İznin kendi ayar sayfası; o sayfa yoksa uygulamanın ayarları. `false` = hiçbiri açılamadı. */
export async function izinAyariniAc(tur: IzinTuru): Promise<boolean> {
    try {
        if (android() && (await ANDROID_AYARLARI[tur]?.())) return true;
    } catch {
        // Uygulamanın ayarlarına düşülür.
    }
    return uygulamaAyarlari();
}
