/**
 * Gerçek alarmın (issue #74) izinleri.
 *
 * Android: tam ekran (Android 14+) ve tam alarm izni.
 * iOS: AlarmKit durumu (iOS 26; `desteklenmiyor` | `belirsiz` | `izinli` | `reddedildi`).
 *
 * Yalnız `etkin` iken okunur ve ayar ekranından dönüşte (`AppState` 'active') yeniden
 * okunur — pil rehberi deseni. `null` = bilinmiyor: ekran o durumda HİÇBİR UYARI
 * göstermez.
 */
import { useCallback, useEffect, useState } from 'react';
import { AppState } from 'react-native';
import { izinIste as alarmIzniIste } from '../../domain/services/IzinServisi';
import {
    tamAlarmIzniVarMi,
    tamEkranIzniVarMi,
} from '../../domain/services/MuhafizAlarmKoprusu';
import { izinAl } from '../components/izin/izinAl';
import { kisaBildirimGoster } from '../components/common/KisaBildirim';
import { metin } from '../../core/dil/aktifDil';
import type { MuhafizPlatformu } from '../../core/muhafiz/ios/platformYetenekleri';
import {
    alarmKitDurumu,
    type AlarmKitDurumu,
} from '../../../modules/expo-muhafiz-alarmkit/src';

export interface AlarmIzinleri {
    /** Kilit ekranında tam ekran açılabilir mi? (Android) */
    tamEkran: boolean | null;
    /** Alarm tam saatinde kurulabilir mi? false → alarm normal bildirime düşer. (Android) */
    tamAlarm: boolean | null;
    /** iOS AlarmKit durumu; Android'de/bilinmiyorsa `null`. */
    alarmKit: AlarmKitDurumu | null;
    /** İzni ortak karttan alır (Android: tam ekran; iOS: alarm). */
    ayariAc: () => Promise<void>;
    /** iOS: açıklaması gerçek alarm onayında yapılmış alarm izninin penceresi. Android'de `null`. */
    izinIste: () => Promise<AlarmKitDurumu | null>;
    /** Android 12+: tam alarm iznini ortak karttan alır. iOS'ta etkisizdir. */
    tamAlarmAyariAc: () => Promise<void>;
}

/** Muhafızı mevcut ayarlarla yeniden planlar (tembel: servis native köprü grafiği çeker). */
function muhafiziYenidenPlanla(): void {
    try {
        const { ArkaplanMuhafizServisi } =
            require('../../domain/services/ArkaplanMuhafizServisi') as typeof import('../../domain/services/ArkaplanMuhafizServisi');
        void ArkaplanMuhafizServisi.getInstance().yenidenPlanla().catch(() => undefined);
    } catch {
        // Planlama bir sonraki açılış/15 dk turunda yapılır.
    }
}

export function useAlarmIzinleri(etkin: boolean, platform: MuhafizPlatformu = 'android'): AlarmIzinleri {
    const [tamEkran, setTamEkran] = useState<boolean | null>(null);
    const [tamAlarm, setTamAlarm] = useState<boolean | null>(null);
    const [alarmKit, setAlarmKit] = useState<AlarmKitDurumu | null>(null);
    const ios = platform === 'ios';

    const oku = useCallback(async (): Promise<boolean | null> => {
        if (ios) {
            const durum = await alarmKitDurumu();
            setAlarmKit(durum);
            return durum === 'izinli';
        }
        const [ekran, alarm] = await Promise.all([tamEkranIzniVarMi(), tamAlarmIzniVarMi()]);
        setTamEkran(ekran);
        setTamAlarm(alarm);
        return ekran;
    }, [ios]);

    useEffect(() => {
        if (!etkin) return;
        let iptal = false;
        void (async () => {
            if (ios) {
                const durum = await alarmKitDurumu();
                if (!iptal) setAlarmKit(durum);
                return;
            }
            const [ekran, alarm] = await Promise.all([tamEkranIzniVarMi(), tamAlarmIzniVarMi()]);
            if (iptal) return;
            setTamEkran(ekran);
            setTamAlarm(alarm);
        })();
        return () => {
            iptal = true;
        };
    }, [etkin, ios]);

    // Ayar ekranından dönüşte (kartsız değişiklik dahil) durum tazelenir.
    useEffect(() => {
        if (!etkin) return;
        const abonelik = AppState.addEventListener('change', (d) => {
            if (d === 'active') void oku();
        });
        return () => abonelik.remove();
    }, [etkin, oku]);

    /** Ortak kart; izin bu dokunuşla geldiyse durum okunur, `acildi` mesajı gösterilir. */
    const al = useCallback(
        async (tur: 'alarm' | 'tamEkran', acildi: () => string) => {
            const verildi = await izinAl(tur);
            await oku();
            if (!verildi) return;
            if (tur === 'alarm') muhafiziYenidenPlanla();
            kisaBildirimGoster(acildi());
        },
        [oku]
    );

    const ayariAc = useCallback(
        () =>
            ios
                ? al('alarm', () => metin().muhafizAyar.kanca.iosAlarmAcildi)
                : al('tamEkran', () => metin().muhafizAyar.kanca.tamEkranAcildi),
        [al, ios]
    );

    const izinIste = useCallback(async (): Promise<AlarmKitDurumu | null> => {
        if (!ios) return null;
        // Açıklama onay modalında yapıldı → telefonun penceresi kartsız açılır.
        await alarmIzniIste('alarm');
        const sonra = await alarmKitDurumu();
        setAlarmKit(sonra);
        return sonra;
    }, [ios]);

    const tamAlarmAyariAc = useCallback(
        async () => {
            if (!ios) await al('alarm', () => metin().muhafizAyar.kanca.tamAlarmAcildi);
        },
        [al, ios]
    );

    return { tamEkran, tamAlarm, alarmKit, ayariAc, izinIste, tamAlarmAyariAc };
}
