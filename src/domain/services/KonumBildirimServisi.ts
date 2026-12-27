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
import { DEPOLAMA_ANAHTARLARI } from '../../core/constants/UygulamaSabitleri';
import { SEHIR_FARKI_ESIGI_DK, sehirAni } from '../../core/konum/sehirAni';
import { turkiyeyeUzaklikKm } from '../../core/konum/ulkeTespiti';
import { Depolama } from '../../data/local/Depolama';
import { LocalSeferilikServisi } from '../../data/local/LocalSeferilikServisi';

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

interface YeniKonum {
    lat: number;
    lng: number;
    ulkeKodu?: string;
}

/**
 * Şehir anı ya da olağan "konumunuz güncellendi" metni; `null` = aynı fark az önce söylendi, sus.
 * shortcut: yalnız ev ve yeni yer Türkiye'deyken karşılaştırır (tek saat dilimi); ikamet ülkesi
 * saklanırsa öbür ülkelere açılabilir.
 */
async function metniSec(adres: KonumAdiGirdisi, konum: YeniKonum | undefined): Promise<{ baslik: string; govde: string; farkDk?: number } | null> {
    const olagan = konumDegisimBildirimMetni(adres);
    if (konum?.ulkeKodu !== 'TR') return olagan;
    try {
        const { ikamet } = await LocalSeferilikServisi.ayarlariOku();
        if (!ikamet || turkiyeyeUzaklikKm(ikamet.lat, ikamet.lng) > 40) return olagan;
        const an = sehirAni(konum, adres, ikamet, new Date());
        const onceki = await Depolama.oku<number>(DEPOLAMA_ANAHTARLARI.SEHIR_FARKI);
        await Depolama.yaz(DEPOLAMA_ANAHTARLARI.SEHIR_FARKI, an?.farkDk ?? 0);
        if (!an) return olagan;
        if (onceki && Math.abs(an.farkDk - onceki) < SEHIR_FARKI_ESIGI_DK) {
            // Eşik SÖYLENEN farka göredir: küçük adımlar birikince yeniden söylenir.
            await Depolama.yaz(DEPOLAMA_ANAHTARLARI.SEHIR_FARKI, onceki);
            return null;
        }
        return an;
    } catch (e) {
        Logger.warn('KonumBildirim', 'Şehir farkı hesaplanamadı', e);
        return olagan;
    }
}

export async function konumDegisimBildirimiGonder(yeniAdres: KonumAdiGirdisi, konum?: YeniKonum): Promise<void> {
    const android = Platform.OS === 'android';
    try {
        const secilen = await metniSec(yeniAdres, konum);
        if (!secilen) return;
        if (android) await kanaliGarantile();
        const { baslik, govde } = secilen;
        const kart = () => konumKarti(konumAdiMetni(yeniAdres), secilen.farkDk === undefined ? undefined : govde);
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
