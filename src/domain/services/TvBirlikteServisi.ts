/**
 * Televizyonla birlikte kılınan vakit için "kıldınız mı?" sorusu. Televizyon kimin kıldığını bilmez;
 * her telefon yalnız kendi sahibine sorar. Düğme muhafızın "Kıldım"ıdır (saate de köprülenir), kimlik
 * vaktin önekini taşıdığı için vakit işaretlenince bekleyen soru da kalkar.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { kocKarti } from '../../core/bildirim/bildirimKarti';
import type { BirlikteKilinan } from '../../core/cihazAgi/yuk';
import { BILDIRIM_SABITLERI } from '../../core/constants/UygulamaSabitleri';
import { bicim, metin } from '../../core/dil/aktifDil';
import { Logger } from '../../core/utils/Logger';
import { kilinanVakitleriAl } from '../../data/local/LocalNamazServisi';
import { ozelGunSuzgeciniOku } from '../../data/local/LocalOzelGunOkuyucu';
import { bildirimKategorileriniGarantile } from './bildirimKategorileri';
import { iosGorunusu } from './iosBildirimGorunusu';

/** Aynı vakit bir kez sorulur: telefon başlattıysa televizyonun sonradan bildirmesi ikinci soru kurmaz. */
const SON_SORU_ANAHTARI = 'cihazAgi_birlikte_soru';

/** ASLA fırlatmaz. `an` yoksa hemen sorar. */
export async function birlikteSorusunuKur({ gun, vakit }: BirlikteKilinan, tvAdi: string, an?: Date): Promise<void> {
    try {
        const kimlik = `muhafiz_${gun}_vakit_${vakit}_tv`;
        // Telefon yeniden başlatırsa (süre değişti) soru yeni ana taşınır.
        if (!an && (await AsyncStorage.getItem(SON_SORU_ANAHTARI)) === kimlik) return;
        if ((await kilinanVakitleriAl(gun)).includes(vakit) || (await ozelGunSuzgeciniOku())(gun)) return;
        await bildirimKategorileriniGarantile();
        const m = metin().cihaz.tv.birlikte;
        const baslik = bicim(m.soru, { vakit: m.namaz[vakit] });
        const govde = `${tvAdi}. ${m.soruAlt}`;
        const kart = () => kocKarti({ baslik, govde, vakit });
        await Notifications.scheduleNotificationAsync({
            identifier: kimlik,
            content: {
                ...(Platform.OS === 'ios' ? iosGorunusu(baslik, govde, kart) : { title: baslik, body: govde }),
                sound: true,
                categoryIdentifier: BILDIRIM_SABITLERI.KATEGORI.MUHAFIZ,
                data: { tip: 'gunSonu', tarih: gun, vakit, ...(Platform.OS === 'android' && { kart: kart() }) },
            },
            trigger: an ? { type: Notifications.SchedulableTriggerInputTypes.DATE, date: an } : null,
        });
        await AsyncStorage.setItem(SON_SORU_ANAHTARI, kimlik);
    } catch (e) {
        Logger.warn('TvBirlikte', 'Soru kurulamadı', { hata: String(e) });
    }
}
