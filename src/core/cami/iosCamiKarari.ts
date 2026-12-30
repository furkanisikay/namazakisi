/**
 * iPhone'da camiye giriş/çıkış — saf kurallar.
 *
 * Android'de karar native geofence + güven puanıyla verilir (`modules/expo-cami-geofence`).
 * iPhone'da o modül yoktur; yakındaki camiler iOS bölge izlemesine (en çok 20 bölge,
 * uygulama kapalıyken de uyandırır) eklenir ve olay JS'te bu kurallarla işlenir.
 * iOS bölge olayı bina ölçeğinde hassas değildir (yarıçap ~100 m, olay birkaç dakika
 * gecikebilir), bu yüzden kapı VAKİTTİR: yalnız namaz vakti yakınındaki giriş sayılır.
 */
import type { WidgetVakitAni } from '../widget/widgetYuku';
import { aktifVakitBul } from '../widget/widgetYuku';
import type { YerKaydi } from './camiTipleri';
import { mesafeM } from './geometri';

export const IOS_CAMI_ONEKI = 'cami:';
/** iOS'un güvenilir izleyebildiği en küçük ölçek civarı; daha küçük daire olay üretmeyebilir. */
export const IOS_CAMI_YARICAP_M = 100;
/** 20 bölge sınırı: biri seyahat bölgesi, kalanın bir kısmı pay. */
export const IOS_CAMI_AZAMI = 15;
/** Merkezden bu kadar uzaktaki cami izlenmez (seyahat bölgesi dışına taşmasın). */
export const IOS_CAMI_UZAKLIK_M = 5000;
/** Bölge kurulduktan hemen sonra iOS her bölge için durum bildirir; o olaylar giriş/çıkış sayılmaz. */
export const IOS_KAYIT_SESSIZ_MS = 60_000;

const DK = 60_000;
/** Ezandan önce gelen (sünnet, cemaat bekleme). Cuma hutbesi için daha erken. */
const ONCE_DK = 20;
const CUMA_ONCE_DK = 45;
/** Vakit girdikten sonra bu süre içinde giren de sayılır (sabah namazı vaktin tamamı). */
const SONRA_DK = 60;
const CUMA_SONRA_DK = 90;
/** Çıkışta sorulması için camide en az / en çok kalma. */
export const IOS_EN_AZ_KALMA_MS = 3 * DK;
export const IOS_EN_COK_KALMA_MS = 3 * 60 * DK;

export interface IosCamiOzeti {
    id: string;
    ad: string;
    lat: number;
    lng: number;
    mesafeM: number;
}

export interface IosCamiBolgesi {
    identifier: string;
    latitude: number;
    longitude: number;
    radius: number;
    notifyOnEnter: true;
    notifyOnExit: true;
}

/**
 * İzlenecek bölgeler. Önce kullanıcının kendi eklediği ve favori yerleri (merkeze 5 km içinde),
 * sonra en yakın camiler; "Cami değil" denenler hiç girmez. Kullanıcı daireyi büyüttüyse
 * o yarıçap kullanılır (100 m altı iOS'ta güvenilir değil, alt sınır odur).
 */
export function iosCamiBolgeleri(
    camiler: readonly IosCamiOzeti[],
    yerler: Readonly<Record<string, YerKaydi>> = {},
    merkez: { lat: number; lng: number } | null = null,
): IosCamiBolgesi[] {
    const bolge = (id: string, lat: number, lng: number): IosCamiBolgesi => ({
        identifier: IOS_CAMI_ONEKI + id,
        latitude: lat,
        longitude: lng,
        radius: Math.max(IOS_CAMI_YARICAP_M, yerler[id]?.alanM ?? 0),
        notifyOnEnter: true,
        notifyOnExit: true,
    });
    const secilen = merkez
        ? Object.entries(yerler)
              .filter(([, y]) => (y.kendi || y.durum === 'favori') && y.durum !== 'haric' && y.lat != null && y.lng != null)
              .map(([id, y]) => ({ id, lat: y.lat as number, lng: y.lng as number, m: mesafeM(merkez.lat, merkez.lng, y.lat as number, y.lng as number) }))
              .filter((y) => y.m <= IOS_CAMI_UZAKLIK_M)
              .sort((a, b) => a.m - b.m)
        : [];
    const alinan = new Set(secilen.map((y) => y.id));
    const yakin = camiler.filter((c) => c.mesafeM <= IOS_CAMI_UZAKLIK_M && yerler[c.id]?.durum !== 'haric' && !alinan.has(c.id));
    return [...secilen.map((y) => bolge(y.id, y.lat, y.lng)), ...yakin.map((c) => bolge(c.id, c.lat, c.lng))].slice(0, IOS_CAMI_AZAMI);
}

export const iosCamiBolgesiMi = (kimlik: string | undefined | null): kimlik is string =>
    typeof kimlik === 'string' && kimlik.startsWith(IOS_CAMI_ONEKI);

export const iosCamiKimligi = (bolge: string): string => bolge.slice(IOS_CAMI_ONEKI.length);

/** Camiye girişin ait olduğu namaz: içinde bulunulan vaktin başı ya da yaklaşan vakit. */
export function iosCamiVakti(
    vakitler: readonly WidgetVakitAni[],
    simdiMs: number,
    cumaMi: (tarih: string) => boolean
): WidgetVakitAni | null {
    const { aktif, sonraki } = aktifVakitBul(vakitler, simdiMs);
    const cuma = (v: WidgetVakitAni) => v.vakit === 'ogle' && cumaMi(v.tarih);
    if (sonraki && sonraki.ms - simdiMs <= (cuma(sonraki) ? CUMA_ONCE_DK : ONCE_DK) * DK) return sonraki;
    if (!aktif) return null;
    if (aktif.vakit === 'sabah') return aktif;
    return simdiMs - aktif.ms <= (cuma(aktif) ? CUMA_SONRA_DK : SONRA_DK) * DK ? aktif : null;
}

export interface IosCamideKaydi {
    yer: string;
    ad: string;
    /** Widget kodu (`sabah`, `ogle`…). */
    vakit: string;
    tarih: string;
    cuma: boolean;
    girisMs: number;
}

export type IosCikisKarari = 'sor' | 'sorma' | 'yok';

/** `yok`: bu yer için camide kaydı yok (çıkış görmezden gelinir). */
export function iosCikisKarari(kayit: IosCamideKaydi | null, yer: string, simdiMs: number): IosCikisKarari {
    if (!kayit || kayit.yer !== yer) return 'yok';
    const kalma = simdiMs - kayit.girisMs;
    return kalma >= IOS_EN_AZ_KALMA_MS && kalma <= IOS_EN_COK_KALMA_MS ? 'sor' : 'sorma';
}

/** Süresi geçmiş camide kaydı (çıkış hiç gelmediyse) yeni girişi engellemesin. */
export const iosCamideKaydiBayatMi = (kayit: IosCamideKaydi, simdiMs: number): boolean =>
    simdiMs - kayit.girisMs > IOS_EN_COK_KALMA_MS;
