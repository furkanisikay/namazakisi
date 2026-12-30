/**
 * Native'e son başarıyla yazılan yükün özeti — "aynıysa yazma" hafızası süreç ölünce de kalsın.
 *
 * Yalnız 15 dk arka plan turu diskten okur (`sonYazimOku`): süreç turlar arasında ölürse her turda aynı
 * yük yeniden yazılır, bütün kutular yeniden çizilirdi. Uygulama açılışı okumaz ve her zaman yazar:
 * zorla durdurmada düşen alarm zinciri açılışta onarılır.
 */
import { Platform } from 'react-native';

import { DEPOLAMA_ANAHTARLARI, UYGULAMA } from '../../core/constants/UygulamaSabitleri';
import { metinOzeti } from '../../core/utils/kararliOzet';
import { Depolama } from '../../data/local/Depolama';

/** İçerik aynı olsa da Android'de yükün yeniden yazılma aralığı (düşen alarm zincirinin onarımı). */
export const WIDGET_ONARIM_ARALIGI_MS = 60 * 60 * 1000;

export type SonYazimYuku = 'vakit' | 'kilinan' | 'ayet';
export interface SonYazim {
    ozet: string;
    ms: number;
}

const anahtar = (yuk: SonYazimYuku) => `${DEPOLAMA_ANAHTARLARI.WIDGET_SON_YAZIM}_${yuk}`;

/** Sürüm özetin içindedir: güncellemeden sonra kutular bir kez yeniden çizilir. */
export const yukOzeti = (yuk: string): string => metinOzeti(`${UYGULAMA.VERSIYON}|${yuk}`);

/** Onarım süresi dolmamış kayıt; yoksa, bozuksa ya da Android değilse `null`. ASLA reddetmez. */
export async function sonYazimOku(yuk: SonYazimYuku): Promise<SonYazim | null> {
    if (Platform.OS !== 'android') return null;
    const k = await Depolama.oku<SonYazim>(anahtar(yuk)).catch(() => null);
    if (typeof k?.ozet !== 'string' || typeof k.ms !== 'number') return null;
    const yas = Date.now() - k.ms;
    return yas >= 0 && yas < WIDGET_ONARIM_ARALIGI_MS ? { ozet: k.ozet, ms: k.ms } : null;
}

/** ASLA reddetmez: kayıt yazılamazsa sonraki süreç yükü bir kez daha yazar. */
export async function sonYazimKaydet(yuk: SonYazimYuku, kayit: SonYazim): Promise<void> {
    if (Platform.OS !== 'android') return;
    await Depolama.yaz(anahtar(yuk), kayit).catch(() => undefined);
}
