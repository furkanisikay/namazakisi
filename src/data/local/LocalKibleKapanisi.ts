/** Kıble ekranının son kapanış anı (ms). Cihaza özgü, yedeklenmez; okuma asla fırlatmaz. */
import { DEPOLAMA_ANAHTARLARI } from '../../core/constants/UygulamaSabitleri';
import { Depolama } from './Depolama';

export const kibleKapanisiniOku = async (): Promise<number | null> => {
  try {
    const ms = Number(await Depolama.ham(DEPOLAMA_ANAHTARLARI.KIBLE_KAPANISI));
    return ms > 0 ? ms : null;
  } catch {
    return null;
  }
};

export const kibleKapanisiniYaz = (ms: number): Promise<void> =>
  Depolama.hamYaz(DEPOLAMA_ANAHTARLARI.KIBLE_KAPANISI, String(ms));
