import { Depolama } from './Depolama';
import { DEPOLAMA_ANAHTARLARI } from '../../core/constants/UygulamaSabitleri';
import { Logger } from '../../core/utils/Logger';
import { rekatAyarlariniNormalize, type RekatAyarlari } from '../../core/rekat/rekatAyarlari';

/** Rekât sayma seçimleri. Okuma ASLA reddetmez; yazım atomiktir. */
export const LocalRekatAyarlariServisi = {
    oku: async (): Promise<RekatAyarlari> => {
        try {
            return rekatAyarlariniNormalize(await Depolama.oku<unknown>(DEPOLAMA_ANAHTARLARI.REKAT_AYARLARI));
        } catch (e) {
            Logger.warn('LocalRekatAyarlari', 'Rekat ayarlari okunamadi; varsayilan kullaniliyor', e);
            return rekatAyarlariniNormalize(null);
        }
    },
    guncelle: async (degisim: Partial<RekatAyarlari>): Promise<RekatAyarlari> =>
        Depolama.guncelle<RekatAyarlari>(DEPOLAMA_ANAHTARLARI.REKAT_AYARLARI, (ham) =>
            rekatAyarlariniNormalize({ ...rekatAyarlariniNormalize(ham), ...degisim })
        ),
};
