import { Depolama } from './Depolama';
import { DEPOLAMA_ANAHTARLARI } from '../../core/constants/UygulamaSabitleri';
import { Logger } from '../../core/utils/Logger';
import { orucAyarlariniNormalize, varsayilanOrucAyarlari, type OrucAyarlari } from '../../core/oruc/orucAyarlari';

/** Oruç günleri + sahura kaldırma ayarı (issue #426). Normalize saf modülde. */
export const LocalOrucServisi = {
    /** Asla fırlatmaz: bozuk kayıt / okuma hatası varsayılana (KAPALI) düşer. */
    getAyarlar: async (): Promise<OrucAyarlari> => {
        try {
            return await LocalOrucServisi.getAyarlarKati();
        } catch (e) {
            Logger.error('LocalOrucServisi', 'Ayarlar okunamadi:', e);
            return varsayilanOrucAyarlari();
        }
    },

    /** Disk OKUNAMAZSA FIRLATIR — kanal çöp toplaması "kapalı" sanıp kanalı silmesin. */
    getAyarlarKati: async (): Promise<OrucAyarlari> => {
        const ham = await Depolama.ham(DEPOLAMA_ANAHTARLARI.ORUC_AYARLARI);
        if (ham == null) return varsayilanOrucAyarlari();
        try {
            return orucAyarlariniNormalize(JSON.parse(ham));
        } catch {
            Logger.warn('LocalOrucServisi', 'Bozuk kayit (JSON), varsayilana donuldu');
            return varsayilanOrucAyarlari();
        }
    },

    saveAyarlar: async (ayarlar: OrucAyarlari): Promise<boolean> => {
        try {
            await Depolama.yaz(DEPOLAMA_ANAHTARLARI.ORUC_AYARLARI, orucAyarlariniNormalize(ayarlar));
            return true;
        } catch (e) {
            Logger.error('LocalOrucServisi', 'Ayarlar kaydedilemedi:', e);
            return false;
        }
    },
};
