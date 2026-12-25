/**
 * Sabah sorusu: dünden işaretsiz kalan vakitler. Dün hiç işaret yoksa sorulmaz
 * (uygulamayı kullanmamış kişiye beş soru sorulmasın); gün kapanınca da sorulmaz.
 */
import type { GunlukNamazlar } from '../types';
import { NAMAZ_ISIMLERI, NamazAdi } from '../constants/UygulamaSabitleri';

export function dunEksikVakitler(girdi: {
    kayit: GunlukNamazlar | null;
    kapandi: boolean;
    ozelGun: boolean;
    kilmadim: readonly string[];
}): NamazAdi[] {
    const { kayit, kapandi, ozelGun, kilmadim } = girdi;
    if (!kayit || kapandi || ozelGun) return [];
    const kilinan = new Set<string>(kayit.namazlar.filter((n) => n.tamamlandi).map((n) => n.namazAdi));
    if (kilinan.size === 0) return [];
    return NAMAZ_ISIMLERI.filter((v) => !kilinan.has(v) && !kilmadim.includes(v));
}
