/**
 * İşaretleme ve hatırlatma izlerinin deposu (kurallar: `core/kildim/kildimIzi.ts`).
 * Yalnız telefonda kalır: yedeğe, eşitlemeye ve tanı raporuna girmez. Yazım hatası yutulur;
 * iz, namaz kaydını asla düşürmez.
 */
import { DEPOLAMA_ANAHTARLARI, type NamazAdi } from '../../core/constants/UygulamaSabitleri';
import {
    hatirlatmaIziIsle,
    kildimIziIsle,
    type HatirlatmaIzDefteri,
    type KildimIzDefteri,
    type KildimIzi,
} from '../../core/kildim/kildimIzi';
import { Logger } from '../../core/utils/Logger';
import { Depolama } from './Depolama';

export const kildimIziYaz = async (
    tarih: string,
    vakitler: readonly NamazAdi[],
    iz: KildimIzi | null
): Promise<void> => {
    if (vakitler.length === 0) return;
    try {
        await Depolama.guncelle<KildimIzDefteri>(DEPOLAMA_ANAHTARLARI.KILDIM_IZI, (ham) =>
            kildimIziIsle(ham, tarih, vakitler, iz)
        );
    } catch (e) {
        Logger.warn('KildimIzi', 'Isaretleme izi yazilamadi', e);
    }
};

/** Ortak defter: koç ve alışılan namaz saatine bakan her iş buradan okur. */
export const kildimIzleriniOku = async (): Promise<KildimIzDefteri> =>
    (await Depolama.oku<KildimIzDefteri>(DEPOLAMA_ANAHTARLARI.KILDIM_IZI)) ?? {};

export const hatirlatmaIzleriniOku = async (): Promise<HatirlatmaIzDefteri> =>
    (await Depolama.oku<HatirlatmaIzDefteri>(DEPOLAMA_ANAHTARLARI.HATIRLATMA_IZI)) ?? {};

/** Bildirim merkezinde o an duran bildirimleri işler (muhafız hatırlatması yoksa diske dokunmaz). */
export const hatirlatmaIziYaz = async (
    duranlar: readonly { id: string; date: number }[],
    simdiMs: number = Date.now()
): Promise<void> => {
    if (!hatirlatmaIziIsle(null, duranlar, simdiMs)) return;
    try {
        await Depolama.guncelle<HatirlatmaIzDefteri>(
            DEPOLAMA_ANAHTARLARI.HATIRLATMA_IZI,
            (ham) => hatirlatmaIziIsle(ham, duranlar, simdiMs) ?? ham ?? {}
        );
    } catch (e) {
        Logger.warn('KildimIzi', 'Hatirlatma izi yazilamadi', e);
    }
};
