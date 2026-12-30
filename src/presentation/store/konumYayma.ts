import type { KonumState } from './konumSlice';
import { Depolama } from '../../data/local/Depolama';
import { DEPOLAMA_ANAHTARLARI } from '../../core/constants/UygulamaSabitleri';
import { siraliCalistirici } from '../../core/utils/siraliCalistirici';
import { Logger } from '../../core/utils/Logger';

const sirala = siraliCalistirici();
let sonIstek = 0;

/**
 * Ekranda seçilen konumu bildirim, sayaç, widget, saat gibi bütün tüketicilere yayar.
 * `konumAyarlariniGuncelle`den hemen SONRA gönderilir. Art arda seçimlerde yalnız sonuncusu
 * yayılır (tam yeniden planlama pahalıdır). Hata fırlatmaz.
 */
export const konumuYay = () => (_dispatch: unknown, getState: () => { konum: KonumState }): Promise<void> => {
  const istek = ++sonIstek;
  return sirala(async () => {
    if (istek !== sonIstek) return;
    try {
      // Tüketiciler diskten okur: aynı anahtarın kuyruğunda bekleyip konum yazımının bitmesini sağlar.
      await Depolama.hamGuncelle(DEPOLAMA_ANAHTARLARI.KONUM_AYARLARI, () => null);
      // Tembel `require`: native köprüler store testlerine sızmasın (bkz. `konumSlice`).
      const { konumDegistiUygula } = require('../../domain/services/KonumDegisikligiServisi') as
        typeof import('../../domain/services/KonumDegisikligiServisi');
      await konumDegistiUygula(getState().konum.koordinatlar);
    } catch (e) {
      Logger.error('KonumYayma', 'Konum yayılamadı', e);
    }
  });
};
