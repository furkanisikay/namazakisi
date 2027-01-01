/**
 * `DurumNotu.eylem` → gerçek sistem çağrısı (tek eşleme tablosu). Asla fırlatmaz.
 *
 * İzin eylemleri burada YOKTUR: `DurumSatiri` onları ortak karta (`izinAl`) verir.
 * Native modüller TEMBEL yüklenir (`CihazDurumOkuyucu` ile aynı gerekçe).
 *
 * Sonuç: `true` = ekran/diyalog açıldı (dönüşte durum yeniden okunmalı), `false` = açılamadı.
 */
import { Linking, Platform } from 'react-native';
import type { DurumEylemi } from '../../core/cihaz/durumNotlari';

/** Android TTS verisi indirme ekranı (`TextToSpeech.Engine.ACTION_INSTALL_TTS_DATA`). */
export const TTS_INDIRME_NIYETI = 'android.speech.tts.engine.INSTALL_TTS_DATA';
/** Android ses ayarları (alarm ses düzeyi). */
export const SES_AYARLARI_NIYETI = 'android.settings.SOUND_SETTINGS';

async function ayarlariAc(): Promise<boolean> {
    try {
        await Linking.openSettings();
        return true;
    } catch {
        return false;
    }
}

/** Niyet açılamazsa uygulama ayarlarına düşülür (`BileklikRehberKarti` deseni). */
async function niyetAc(niyet: string): Promise<boolean> {
    if (Platform.OS !== 'android') return ayarlariAc();
    try {
        await Linking.sendIntent(niyet);
        return true;
    } catch {
        return ayarlariAc();
    }
}

const EYLEMLER: Partial<Record<DurumEylemi, () => Promise<boolean>>> = {
    pil: async () => {
        const { pilAyarlariniAc } = require('./SistemDurumuOkuyucu') as typeof import('./SistemDurumuOkuyucu');
        return (await pilAyarlariniAc()) !== null;
    },
    uygulamaAyarlari: ayarlariAc,
    ttsIndir: () => niyetAc(TTS_INDIRME_NIYETI),
    sesAyarlari: () => niyetAc(SES_AYARLARI_NIYETI),
};

export async function durumEylemiUygula(eylem: DurumEylemi): Promise<boolean> {
    try {
        return (await EYLEMLER[eylem]?.()) ?? false;
    } catch {
        return false;
    }
}
