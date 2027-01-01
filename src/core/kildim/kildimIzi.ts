/**
 * İşaretleme ve hatırlatma izleri — SAF kurallar (koçun "vakit neden kaçıyor" sorusunun verisi).
 *
 * - Kıldım izi: vaktin NE ZAMAN ve NEREDEN işaretlendiği. Yalnız kılınmadı → kılındı geçişinde
 *   yazılır (cemaat değişimi ilk anı ezmesin), geri alınca silinir.
 * - Hatırlatma izi: vaktin hatırlatması ilk ne zaman geldi (`ilk`), en son ne zaman hâlâ bildirim
 *   merkezinde duruyordu (`son`). İşaretsiz vakitte `son` vaktin çıkışına yakınsa hatırlatma
 *   görülmemiş, çok önceyse kaldırılmış demektir.
 *
 * İzler geçmişe doldurulamaz; `namaz_gun_*` kaydına GİRMEZ (o kayıt yedeklenir ve eşitlenir).
 */
import type { NamazAdi } from '../constants/UygulamaSabitleri';
import type { VakitAdi } from '../types';

export interface KildimIzi {
    /** İşaretin konduğu an (epoch ms). */
    an: number;
    /** Namazın gerçek başlangıcı (epoch ms); yalnız namazı ölçen kaynak bilir, varsa `an`dan önce gelir. */
    baslangic?: number;
    /**
     * Kuyruk kaynağı (`KILDIM_KAYNAKLARI`; iPhone'da ayrıca `saat`, `siri`) ya da uygulama içi yol:
     * `uygulama`, `dun` (sabah kartı), `kaza`, `camideyim`, `toplu`. Son üçü ve `dun` öğrenmeye
     * girmez: işaretin anı namazın anı değildir.
     */
    kaynak: string;
}

export interface HatirlatmaIzi {
    ilk: number;
    son: number;
}

export type IzDefteri<K extends string, T> = Record<string, Partial<Record<K, T>>>;
export type KildimIzDefteri = IzDefteri<NamazAdi, KildimIzi>;
export type HatirlatmaIzDefteri = IzDefteri<VakitAdi, HatirlatmaIzi>;

/** Defterde tutulan en fazla gün. */
export const IZ_AZAMI_GUN = 90;

/** En yeni `IZ_AZAMI_GUN` günü tutar (tarih dizesi sırası = takvim sırası). */
function buda<D extends Record<string, unknown>>(defter: D): D {
    const gunler = Object.keys(defter).sort();
    for (const gun of gunler.slice(0, Math.max(0, gunler.length - IZ_AZAMI_GUN))) delete defter[gun];
    return defter;
}

const nesneMi = (o: unknown): o is Record<string, unknown> => !!o && typeof o === 'object' && !Array.isArray(o);

/** `iz` null ise vaktin izi silinir. */
export function kildimIziIsle(
    ham: unknown,
    tarih: string,
    vakitler: readonly NamazAdi[],
    iz: KildimIzi | null
): KildimIzDefteri {
    const defter: KildimIzDefteri = nesneMi(ham) ? { ...(ham as KildimIzDefteri) } : {};
    const gun = { ...defter[tarih] };
    for (const vakit of vakitler) {
        if (iz) gun[vakit] = iz;
        else delete gun[vakit];
    }
    if (Object.keys(gun).length > 0) defter[tarih] = gun;
    else delete defter[tarih];
    return buda(defter);
}

const VAKIT_BILDIRIMI = /^muhafiz_(\d{4}-\d{2}-\d{2})_vakit_([a-z]+)_seviye_\d+_dk_-?\d+$/;

/** iOS `date` alanı saniye, Android milisaniyedir. */
export const msYap = (date: number): number => (date < 1e11 ? date * 1000 : date);

/** Bildirim merkezinde duran muhafız hatırlatmalarını deftere işler; yoksa `null` (yazma gerekmez). */
export function hatirlatmaIziIsle(
    ham: unknown,
    duranlar: readonly { id: string; date: number }[],
    simdiMs: number
): HatirlatmaIzDefteri | null {
    let defter: HatirlatmaIzDefteri | null = null;
    for (const { id, date } of duranlar) {
        const m = VAKIT_BILDIRIMI.exec(id);
        if (!m || !Number.isFinite(date)) continue;
        defter ??= nesneMi(ham) ? { ...(ham as HatirlatmaIzDefteri) } : {};
        const [, tarih, vakit] = m;
        const gun = { ...defter[tarih] };
        const eski = gun[vakit as VakitAdi];
        const geldi = msYap(date);
        gun[vakit as VakitAdi] = { ilk: eski ? Math.min(eski.ilk, geldi) : geldi, son: simdiMs };
        defter[tarih] = gun;
    }
    return defter && buda(defter);
}
