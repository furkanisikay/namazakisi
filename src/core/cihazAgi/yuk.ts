/**
 * Cihaz ağı yükü (şifreli kanalın DÜZ metni). Tasarım §4.4.
 *
 * İki parça, ikisi de opsiyonel:
 * - `durum`: gönderenin ANLIK GÖRÜNTÜSÜ (alıcı en sonuncuyu tutar). TV bugün bunu kullanır.
 * - `olaylar`: KİMLİKLİ, idempotent olay günlüğü (`olayGunlugu.ts`): alıcı kimliğe göre BİRLEŞİM
 *   alır; aynı olay iki kez gelirse zararsızdır. Çift yönlü cihazlar (tablet ↔ telefon) "Kıldım"ı,
 *   kaza hareketini ve ayarı bununla taşır.
 * - `sil: true`: gönderen eşleşmeyi kaldırdı → alıcı bu üyenin anahtarını siler.
 *
 * ZAMAN DAMGASI YOK (Wear dersi: aynı içerik her seferinde "yeni" sayılmasın; tekilleştirme
 * düz metin üzerinde yapılır). "Erteleme" alanı YOK: muhafızda erteleme kaldırıldı (#289, geri
 * eklenmez) — tasarım §4.4'teki `ertele` bu yüzden düştü.
 *
 * İkizi: TV `cekirdek/CihazYuku.kt`. Saf modül.
 */
import type { VakitAdi } from '../types';
import type { GunlukOlayi } from './olayGunlugu';
import type { TvHesapOzeti } from '../vakit/tvHesapOzeti';
import type { TvRakamOzeti } from '../dil/rakam';

export const YUK_SURUMU = 2;
/** Gövde sınırı alıcıda 8 KB; yük bunun çok altında kalmalı (nöbetçi test ≤ 1 KB). */
export const YUK_AZAMI_BAYT = 1024;

export interface DurumAnlikGoruntusu {
    /** Gönderenin konum adı (ör. "Kadıköy, İstanbul"). */
    ad?: string;
    konum?: { lat: number; lng: number };
    /** Dün + bugün kılınan farzlar (namaz günü → vakit). */
    kilinan: Record<string, VakitAdi[]>;
    /** Seri dondurulmuş özel gün: TV bandı da susar. */
    ozelGun: boolean;
    /** Kullanıcı TV'deki sessiz vakit bandını istiyor mu. */
    tvHatirlat: boolean;
    /** "TV'de durumum sayılsın" (kişi başına, varsayılan KAPALI). */
    durumumSayilsin: boolean;
    /** Cuma kartı: yürüme + hazırlık = öğleden kaç dk önce çıkmalı (null = bilinmiyor). */
    cuma: { aktif: boolean; cikisDk: number | null };
    /** Ramazan: TV büyük iftar/sahur sayacını gösterir. */
    ramazan: boolean;
    /** Telefonun hesap yöntemi (`core/vakit/tvHesapOzeti`). Yoksa TV Türkiye (Diyanet) yolunu kullanır. */
    hesap?: TvHesapOzeti;
    /** Konumun ülkesi ve rakam seçimleri (`core/dil/rakam > tvRakamOzeti`); TV rakamı telefonla aynı kuralla çözer. */
    rakam?: TvRakamOzeti;
}

/** Olay günlüğünün tel biçimi (`olayGunlugu.ts`; TV yalnız `kildim`i okur, gerisini atlar). */
export type CihazOlayi = GunlukOlayi;

/** Telefonun (ya da onun üzerinden saatin) televizyona söylediği iş. İkizi: TV `TvKomut`. */
export type TvKomutu =
    | { tur: 'birlikte'; dk: 5 | 10 | 15 }
    /** `durus`: televizyon rehberindeki sekiz duruştan biri (`tvDurusu`). */
    | { tur: 'rehber'; durus: number; kadin: boolean }
    | { tur: 'rehberKapat' };

export interface BirlikteKilinan {
    gun: string;
    vakit: Exclude<VakitAdi, 'gunes'>;
}

/** Televizyonun şifreli cevabı. `komut` yoksa o sürüm işi tanımıyor; `false` = şu an yapamıyor. */
export interface TvYaniti {
    komut?: false | { gun?: string; vakit?: BirlikteKilinan['vakit']; dk?: number };
    /** Az önce televizyonla birlikte kılınan vakit; kimin kıldığı bilinmez, telefon sahibine sorar. */
    birlikte?: BirlikteKilinan;
}

const DURUS_SIRASI: Record<string, number> = { niyet: 0, tekbir: 1, kiyam: 2, ayaktaSelamSag: 2, ayaktaSelamSol: 2, ruku: 3, kavme: 4, secde: 5, secde2: 5, celse: 6, kalkis: 6 };
/** 3B rehberin duruşu → televizyondaki resmin sırası; oturarak yapılan her şey son oturuştur. */
export const tvDurusu = (durus: string): number => DURUS_SIRASI[durus] ?? 7;

export interface CihazAgiYuku {
    v: number;
    durum?: DurumAnlikGoruntusu;
    olaylar?: CihazOlayi[];
    sil?: true;
    komut?: TvKomutu;
    /** Çift yönlü cihaz: gönderenin olay günlüğünde bildiği aralık (karşı taraf eksiğini yollar). */
    bilinen?: Record<string, number>;
    /** Çift yönlü cihaz: gönderenin günlüğünde cihaz başına duran en küçük seq (`gunlukTabani`). Eski sürüm yollamaz, atlar. */
    taban?: Record<string, number>;
    /** Çift yönlü cihaz: gönderenin şu anki dinleme portu (alıcı kimliği doğrulayınca adresi tazeler). */
    port?: number;
}

const seqHaritasi = (ham: unknown): Record<string, number> => {
    const m: Record<string, number> = {};
    if (ham && typeof ham === 'object') {
        for (const [c, n] of Object.entries(ham as Record<string, unknown>)) {
            if (/^[0-9a-f]{16}$/.test(c) && Number.isInteger(n) && (n as number) >= 0) m[c] = n as number;
        }
    }
    return m;
};

/** Çift yönlü alıcıda düz yükü güvenle çözer (TV'nin `CihazYuku.kt` ayrıştırıcısının JS ikizi). */
export function yukCoz(duz: string | null): { olaylar: unknown[]; bilinen: Record<string, number>; taban: Record<string, number>; sil: boolean; port: number | null } | null {
    if (!duz) return null;
    try {
        const o = JSON.parse(duz) as Record<string, unknown>;
        if (!o || typeof o !== 'object' || o.v !== YUK_SURUMU) return null;
        const port = Number.isInteger(o.port) && (o.port as number) >= 1024 && (o.port as number) <= 65535 ? (o.port as number) : null;
        return { olaylar: Array.isArray(o.olaylar) ? o.olaylar.slice(0, 200) : [], bilinen: seqHaritasi(o.bilinen), taban: seqHaritasi(o.taban), sil: o.sil === true, port };
    } catch {
        return null;
    }
}

const VAKITLER: readonly BirlikteKilinan['vakit'][] = ['imsak', 'ogle', 'ikindi', 'aksam', 'yatsi'];

const vakitGunu = (o: { gun?: unknown; vakit?: unknown } | null | undefined): BirlikteKilinan | null =>
    o && typeof o.gun === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(o.gun) && VAKITLER.includes(o.vakit as BirlikteKilinan['vakit']) ? { gun: o.gun, vakit: o.vakit as BirlikteKilinan['vakit'] } : null;

/** Televizyonun çözülmüş cevabını süzer; bozuk alan yok sayılır. */
export function tvYanitiCoz(duz: string | null): TvYaniti {
    try {
        const o = JSON.parse(duz ?? '{}') as { komut?: false | { gun?: unknown; vakit?: unknown; dk?: unknown }; birlikte?: { gun?: unknown; vakit?: unknown } };
        const birlikte = vakitGunu(o.birlikte);
        const k = o.komut;
        return {
            ...(k === false ? { komut: false as const } : k ? { komut: { ...vakitGunu(k), ...(typeof k.dk === 'number' ? { dk: k.dk } : {}) } } : {}),
            ...(birlikte ? { birlikte } : {}),
        };
    } catch {
        return {};
    }
}

/** Yükü kararlı (anahtar sırası sabit) JSON'a çevirir — tekilleştirme bu dizeyle yapılır. */
export function yukuYaz(yuk: CihazAgiYuku): string {
    const d = yuk.durum;
    const durum = d
        ? {
              ...(d.ad ? { ad: d.ad.slice(0, 60) } : {}),
              ...(d.konum ? { konum: { lat: yuvarla(d.konum.lat), lng: yuvarla(d.konum.lng) } } : {}),
              kilinan: Object.fromEntries(
                  Object.keys(d.kilinan)
                      .sort()
                      .map((g) => [g, VAKITLER.filter((v) => d.kilinan[g]?.includes(v))]),
              ),
              ozelGun: d.ozelGun,
              tvHatirlat: d.tvHatirlat,
              durumumSayilsin: d.durumumSayilsin,
              cuma: { aktif: d.cuma.aktif, cikisDk: d.cuma.cikisDk },
              ramazan: d.ramazan,
              ...(d.hesap ? { hesap: hesapYaz(d.hesap) } : {}),
              ...(d.rakam ? { rakam: rakamYaz(d.rakam) } : {}),
          }
        : undefined;
    return JSON.stringify({
        v: YUK_SURUMU,
        ...(durum ? { durum } : {}),
        ...(yuk.olaylar && yuk.olaylar.length > 0 ? { olaylar: yuk.olaylar } : {}),
        ...(yuk.sil ? { sil: true } : {}),
        ...(yuk.komut ? { komut: yuk.komut } : {}),
        ...(yuk.port ? { port: yuk.port } : {}),
        ...(yuk.taban && Object.keys(yuk.taban).length > 0 ? { taban: yuk.taban } : {}),
        ...(yuk.bilinen ? { bilinen: Object.fromEntries(Object.keys(yuk.bilinen).sort().map((k) => [k, yuk.bilinen![k]])) } : {}),
    });
}

/** Hesap özeti sabit anahtar sırasıyla (tekilleştirme düz metinle yapılır). */
function hesapYaz(h: TvHesapOzeti): TvHesapOzeti {
    return {
        y: h.y,
        f: h.f,
        i: h.i,
        ia: h.ia,
        ...(h.ma ? { ma: h.ma } : {}),
        a: h.a,
        k: h.k,
        o: [h.o[0], h.o[1], h.o[2], h.o[3], h.o[4], h.o[5]],
        ...(h.r ? { r: h.r } : {}),
        ...(h.rmz ? { rmz: { b: h.rmz.b, s: h.rmz.s, dk: h.rmz.dk } } : {}),
    };
}

/** Rakam özeti sabit anahtar sırasıyla. */
function rakamYaz(r: TvRakamOzeti): TvRakamOzeti {
    return {
        ...(r.u ? { u: r.u } : {}),
        ...(r.s ? { s: Object.fromEntries(Object.keys(r.s).sort().map((k) => [k, r.s![k]])) } : {}),
    };
}

/** ~1 km (0,01°): vakit için fazlasıyla yeterli, ev adresini açık etmez (denetim D-01). */
const yuvarla = (x: number) => Math.round(x * 100) / 100;

/** UTF-8 bayt uzunluğu (Hermes'te TextEncoder'a güvenmeden). */
export function baytUzunlugu(s: string): number {
    let n = 0;
    for (const c of s) {
        const k = c.codePointAt(0) ?? 0;
        n += k < 0x80 ? 1 : k < 0x800 ? 2 : k < 0x10000 ? 3 : 4;
    }
    return n;
}
