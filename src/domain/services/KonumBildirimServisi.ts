/**
 * Otomatik konum değişikliğini kullanıcıya SESSİZ bir bildirimle haber verir.
 *
 * Neden bildirim (toast değil): otomatik algılama neredeyse her zaman arka
 * planda, uygulama kapalıyken olur; toast yalnız uygulama açıkken görünür.
 * Elle yenilemede ise bu servis ÇAĞRILMAZ, orada ekrandaki kısa mesaj yeter.
 *
 * İki platformda da çalışır: iPhone'da bölge takibi "Her zaman" izniyle arka planda
 * da tetiklenir; iOS'ta kanal olmadığı için anında gönderilir.
 */

import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import { BILDIRIM_SABITLERI } from '../../core/constants/UygulamaSabitleri';
import {
    KonumAdiGirdisi,
    konumAdiMetni,
    konumDegisimBildirimMetni,
} from '../../core/konum/konumDegisimBildirimi';
import { konumKarti } from '../../core/bildirim/bildirimKarti';
import { iosGorunusu } from './iosBildirimGorunusu';
import { Logger } from '../../core/utils/Logger';
import { metin } from '../../core/dil/aktifDil';

const KANAL_ID = BILDIRIM_SABITLERI.KANALLAR.KONUM;

/**
 * Kanalı YOKSA oluşturur. Bu çağrı arka plan görevinden (headless) gelir ve
 * kullanıcı güncellemeden sonra uygulamayı hiç açmamış olabilir; kanal yoksa
 * Android 8+ bildirimi yedek kanala düşürür. Mevcut kanala dokunulmaz: önem
 * kanal oluşturulduktan sonra değiştirilemez, kullanıcının ayarı orada yaşar.
 */
async function kanaliGarantile(): Promise<void> {
    const mevcut = await Notifications.getNotificationChannelAsync(KANAL_ID);
    if (mevcut) return;
    await Notifications.setNotificationChannelAsync(KANAL_ID, {
        name: metin().konum.bildirim.kanalAdi,
        description: metin().konum.bildirim.kanalAciklamasi,
        // LOW: ses ve titreşim yok, ekrana düşmez; bildirim gölgeliğinde durur.
        importance: Notifications.AndroidImportance.LOW,
    });
}

export async function konumDegisimBildirimiGonder(yeniAdres: KonumAdiGirdisi): Promise<void> {
    const android = Platform.OS === 'android';
    try {
        if (android) await kanaliGarantile();
        const { baslik, govde } = konumDegisimBildirimMetni(yeniAdres);
        const kart = () => konumKarti(konumAdiMetni(yeniAdres));
        await Notifications.scheduleNotificationAsync({
            content: {
                ...(android ? { title: baslik, body: govde } : iosGorunusu(baslik, govde, kart)),
                data: { tip: 'konum_degisti', ...(android ? { kart: kart() } : {}) },
            },
            // iOS'ta kanal yok: anında gönderim (bölge takibi iPhone'da da arka planda çalışır).
            trigger: android ? { channelId: KANAL_ID } : null,
        });
        Logger.info('KonumBildirim', 'Konum degisikligi bildirimi gonderildi');
    } catch (hata) {
        // Bildirim bir bilgilendirmedir; patlaması konum güncellemesini bozmamalı.
        Logger.warn('KonumBildirim', 'Konum degisikligi bildirimi gonderilemedi', hata);
    }
}
