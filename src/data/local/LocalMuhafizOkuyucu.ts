/**
 * Muhafız durumunun HAM depolamadan, store'suz okunması (arka planda Redux yoktur). Matris
 * `muhafizMatrisiniCoz`'dan geçer (göçler + `yogunluk`; yoğunluk geçilmezse slice ile ayrışır).
 * Okunamazsa `null`; ASLA fırlatmaz.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { DEPOLAMA_ANAHTARLARI } from '../../core/constants/UygulamaSabitleri';
import type { MuhafizMatrisi } from '../../core/muhafiz/matrisTipleri';
import { muhafizMatrisiniCoz } from '../../core/muhafiz/motorAdaptoru';
import { Logger } from '../../core/utils/Logger';

export async function muhafizDurumunuOku(): Promise<{ aktif: boolean; yogunluk?: string; matris: MuhafizMatrisi } | null> {
    try {
        const ham = await AsyncStorage.getItem(DEPOLAMA_ANAHTARLARI.MUHAFIZ_AYARLARI);
        if (!ham) return null;
        const a = JSON.parse(ham) as Record<string, unknown> | null;
        if (!a || typeof a !== 'object') return null;
        const esikler = (a.esikler ?? {}) as Partial<Record<'seviye1' | 'seviye2' | 'seviye3' | 'seviye4', number>>;
        const sikliklar = (a.sikliklar ?? {}) as Partial<Record<'seviye1' | 'seviye2' | 'seviye3' | 'seviye4', number>>;
        return {
            aktif: a.aktif === true,
            ...(typeof a.yogunluk === 'string' && { yogunluk: a.yogunluk }),
            matris: muhafizMatrisiniCoz({
                matris: a.matris as Parameters<typeof muhafizMatrisiniCoz>[0]['matris'],
                yogunluk: a.yogunluk,
                // `ArkaplanGorevServisi` ile AYNI tarihsel taban.
                esikler: {
                    seviye1: esikler.seviye1 || 45,
                    seviye2: esikler.seviye2 || 25,
                    seviye3: esikler.seviye3 || 10,
                    seviye4: esikler.seviye4 || 3,
                },
                sikliklar: {
                    seviye1: sikliklar.seviye1 || 15,
                    seviye2: sikliklar.seviye2 || 10,
                    seviye3: sikliklar.seviye3 || 5,
                    seviye4: sikliklar.seviye4 || 1,
                },
            }),
        };
    } catch (e) {
        Logger.warn('MuhafizOkuyucu', 'Muhafiz ayarlari okunamadi', e);
        return null;
    }
}
