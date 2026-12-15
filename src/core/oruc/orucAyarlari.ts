/**
 * Oruç planı ve sahura kaldırma AYARI — tip, kısıtlar, normalize (SAF; issue #426).
 *
 * İki parça: hangi günler oruç günüdür (`gunler`) ve o günlerin imsağından önce sahura
 * kaldıran hatırlatma (`aktif` + `adimlar`, cuma deseni: yön SABİT, ölçü imsağa kalan süre,
 * 1–3 adım, ton yok). Ortak adım modeli `core/hatirlatma/adimDizisi.ts`.
 *
 * Varsayılan KAPALI: gece bildirimi sormadan açılmaz (oruç tutamayan yolcu/hastayı
 * uyandırırdı). Ramazan günleri varsayılan olarak SEÇİLİ gelir — kişi sahura kaldırmayı
 * açınca Ramazan kendiliğinden kapsanır.
 */
import type { SeviyeAyari } from '../muhafiz/matrisTipleri';
import { adimlariNormalize, ekAdim, EK_HATIRLATMA_MAKS_ADIM, type AdimKisitlari } from '../hatirlatma/adimDizisi';

export const ORUC_ESIK_MIN_DK = 15;
export const ORUC_ESIK_MAX_DK = 180;
export const ORUC_ESIK_ADIM_DK = 5;
export const ORUC_TEKRAR_MIN_DK = 2;
export const ORUC_TEKRAR_MAX_DK = 30;
export const ORUC_VARSAYILAN_TEKRAR_DK = 5;
/** Sahur için imsaktan 45 dk önce: yemek + abdest + niyete yeter (tipik sahur süresi). */
export const ORUC_VARSAYILAN_ESIK_DK = 45;
/** Seçilebilecek en fazla tarih (kaza/adak listesi). Daha fazlası ekranı ve yedeği şişirir. */
export const ORUC_AZAMI_TARIH = 60;

export const ORUC_ADIM_KISITLARI: AdimKisitlari = {
    maksAdim: EK_HATIRLATMA_MAKS_ADIM,
    tekrarMinDk: ORUC_TEKRAR_MIN_DK,
    tekrarMaxDk: ORUC_TEKRAR_MAX_DK,
    esikMinDk: ORUC_ESIK_MIN_DK,
    esikMaxDk: ORUC_ESIK_MAX_DK,
    esikAdimDk: ORUC_ESIK_ADIM_DK,
};

/** Haftanın günü, `Date.getDay()` ile aynı: 1 pazartesi, 4 perşembe. */
export type HaftaGunuNo = 0 | 1 | 2 | 3 | 4 | 5 | 6;

/** Ekranın sunduğu haftalık sünnet günleri (Diyanet: pazartesi ve perşembe). */
export const ORUC_HAFTA_GUNLERI: readonly HaftaGunuNo[] = [1, 4];

export interface OrucGunleri {
    /** Ramazan günleri (Diyanet tablosu) kendiliğinden oruç günü. */
    ramazan: boolean;
    /** Her hafta tekrarlanan günler (ekranda pazartesi/perşembe). */
    haftaGunleri: HaftaGunuNo[];
    /** Tek tek seçilen tarihler (kaza, adak, nafile) — YYYY-MM-DD, artan, tekil. */
    tarihler: string[];
    /** Ramazan ya da hafta gününden gelen ama bu kez tutulmayacak günler ("bu gün yok"). */
    haric: string[];
}

export interface OrucAyarlari {
    /** Sahura kaldırma açık mı? */
    aktif: boolean;
    gunler: OrucGunleri;
    /** 1..3 adım, KRONOLOJİK (eşik azalan = imsaktan en uzak önce), eşik tekil. */
    adimlar: SeviyeAyari[];
}

const nesneMi = (d: unknown): d is Record<string, unknown> =>
    !!d && typeof d === 'object' && !Array.isArray(d);

const ISO_DESENI = /^\d{4}-\d{2}-\d{2}$/;

export function varsayilanOrucAyarlari(): OrucAyarlari {
    return {
        aktif: false,
        gunler: { ramazan: true, haftaGunleri: [], tarihler: [], haric: [] },
        adimlar: [ekAdim(ORUC_VARSAYILAN_ESIK_DK)],
    };
}

const haftaGunleriNormalize = (ham: unknown): HaftaGunuNo[] =>
    Array.isArray(ham)
        ? [...new Set(ham.filter((g): g is HaftaGunuNo => Number.isInteger(g) && g >= 0 && g <= 6))].sort()
        : [];

/** Tekil, sıralı, geçerli biçimli tarihler; fazlası (en eskiler, yani geçmiş günler) atılır. */
export const tarihleriNormalize = (ham: unknown): string[] =>
    Array.isArray(ham)
        ? [...new Set(ham.filter((t): t is string => typeof t === 'string' && ISO_DESENI.test(t)))]
              .sort()
              .slice(-ORUC_AZAMI_TARIH)
        : [];

/** Ham kaydı (disk, yedek, ekran) güvenli ayara çevirir. Asla fırlatmaz. */
export function orucAyarlariniNormalize(ham: unknown): OrucAyarlari {
    const v = varsayilanOrucAyarlari();
    if (!nesneMi(ham)) return v;
    const gunler = nesneMi(ham.gunler) ? ham.gunler : {};
    return {
        aktif: ham.aktif === true,
        gunler: {
            ramazan: gunler.ramazan !== false,
            haftaGunleri: haftaGunleriNormalize(gunler.haftaGunleri),
            tarihler: tarihleriNormalize(gunler.tarihler),
            haric: tarihleriNormalize(gunler.haric),
        },
        adimlar: Array.isArray(ham.adimlar)
            ? adimlariNormalize(ham.adimlar, 'cikisaDogru', ORUC_VARSAYILAN_ESIK_DK, ORUC_ADIM_KISITLARI)
            : v.adimlar,
    };
}

/** Kısmi değişikliği uygular ve normalize eder (`gunler` alan alan birleşir). */
export function orucAyarlariniBirlestir(mevcut: OrucAyarlari, degisiklik: Partial<OrucAyarlari>): OrucAyarlari {
    const temel = orucAyarlariniNormalize(mevcut);
    return orucAyarlariniNormalize({
        ...temel,
        ...degisiklik,
        gunler: { ...temel.gunler, ...(degisiklik.gunler ?? {}) },
    });
}

/** Geçmiş tarihleri listeden atar (ekran açılışında; plan zaten geçmişi kurmaz). */
export const gecmisTarihleriAt = (tarihler: readonly string[], bugunIso: string): string[] =>
    tarihler.filter((t) => t >= bugunIso);
