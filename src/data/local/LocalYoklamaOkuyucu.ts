/**
 * Verilen vakitlerin yoklama anları (anahtar `yoklamaAnahtari`). Ayar muhafız kaydının içindeki
 * `yoklama` alanıdır (yazılmamış = açık; yedekleme bu kaydı zaten taşır).
 *
 * ASLA fırlatmaz: okunamazsa boş döner, hatırlatmalar kendi anlarında gelir.
 */
import { DEPOLAMA_ANAHTARLARI } from '../../core/constants/UygulamaSabitleri';
import { yoklamaAnahtari, yoklamaBul } from '../../core/koc/yoklama';
import type { MuhafizKoordinat, MuhafizVakitZamani } from '../../core/muhafiz/muhafizTeslimPlani';
import type { Yoklama } from '../../core/muhafiz/yoklama';
import { Logger } from '../../core/utils/Logger';
import { Depolama } from './Depolama';
import { kildimIzleriniOku } from './LocalKildimIziServisi';

export async function yoklamalariOku(koordinat: MuhafizKoordinat, vakitler: readonly MuhafizVakitZamani[]): Promise<Record<string, Yoklama>> {
    try {
        const ayar = await Depolama.oku<{ yoklama?: boolean }>(DEPOLAMA_ANAHTARLARI.MUHAFIZ_AYARLARI);
        if (ayar?.yoklama === false) return {};
        const izler = await kildimIzleriniOku();
        return Object.fromEntries(
            vakitler.flatMap((v) => {
                const y = yoklamaBul(izler, v, koordinat);
                return y ? [[yoklamaAnahtari(v), y]] : [];
            })
        );
    } catch (e) {
        Logger.warn('YoklamaOkuyucu', 'Yoklama anlari okunamadi', e);
        return {};
    }
}
