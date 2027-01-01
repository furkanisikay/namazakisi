/**
 * Koçun önerilerini ne sıklıkta yapabileceği — SAF kurallar.
 *
 * - Haftada en çok bir öneri bildirimi (bütün öneriler birlikte sayılır).
 * - Kabul edilmeyen öneri 30 gün susar, ikinci kez de kabul edilmezse bir daha gelmez.
 *   Görmezden gelmek "Gerek yok" ile aynı sayılır.
 * - Kabul edilen öneri bir daha gelmez.
 */
import { gunEkle } from '../utils/TarihYardimcisi';

/** `kutu` bildirim değil, Ayarlar'daki karttır. */
export type KocOneriId =
    | 'bayramSonrasi'
    | 'gunKisaliyor'
    | 'erkenYatsi'
    | 'sabahAlarmi'
    | 'hafifDuzey'
    | 'sesliOkuma' | 'erkenHatirlatma' | 'kildimDugmesi' | 'kusluk' | 'kutu';

export interface KocOneriHafizasi {
    /** Önerinin gösterildiği günler (YYYY-MM-DD, eskiden yeniye). */
    gosterimler: Partial<Record<KocOneriId, string[]>>;
    /** Kabul edildiği gün. */
    kabuller: Partial<Record<KocOneriId, string>>;
    /** Kurulmuş ama henüz gelmemiş bildirim; anı geçince gösterim sayılır. */
    planli?: { id: KocOneriId; gun: string; anMs: number };
}

export const HAFTALIK_ARA_GUN = 7;
export const RET_SUSMA_GUN = 30;
export const AZAMI_GOSTERIM = 2;

const nesne = (o: unknown): Record<string, unknown> => (o && typeof o === 'object' && !Array.isArray(o) ? { ...o } : {});

/** Ham kaydı çözer; anı geçmiş planı gösterime çevirir. */
export function hafizayiCoz(ham: unknown, simdiMs: number): KocOneriHafizasi {
    const h = nesne(ham) as Partial<KocOneriHafizasi>;
    const hafiza: KocOneriHafizasi = { gosterimler: nesne(h.gosterimler), kabuller: nesne(h.kabuller) };
    const p = h.planli;
    if (!p || typeof p.anMs !== 'number') return hafiza;
    if (p.anMs > simdiMs) return { ...hafiza, planli: p };
    return gosterimEkle(hafiza, p.id, p.gun);
}

export function gosterimEkle(h: KocOneriHafizasi, id: KocOneriId, gun: string): KocOneriHafizasi {
    const eski = h.gosterimler[id] ?? [];
    if (eski.includes(gun)) return h;
    return { ...h, gosterimler: { ...h.gosterimler, [id]: [...eski, gun] } };
}

/** Önerinin kendi geçmişi izin veriyor mu? (haftalık sınır hariç) */
export function kendiSirasiMi(h: KocOneriHafizasi, id: KocOneriId, gun: string): boolean {
    if (h.kabuller[id]) return false;
    const kendi = h.gosterimler[id] ?? [];
    return kendi.length < AZAMI_GOSTERIM && !kendi.some((g) => g > gunEkle(gun, -RET_SUSMA_GUN));
}

/** `gun` günü bu öneri bildirimi yapılabilir mi? */
export function onerilebilirMi(h: KocOneriHafizasi, id: KocOneriId, gun: string): boolean {
    if (!kendiSirasiMi(h, id, gun)) return false;
    return !Object.values(h.gosterimler).flat().some((g) => g > gunEkle(gun, -HAFTALIK_ARA_GUN));
}
