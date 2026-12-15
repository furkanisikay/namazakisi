/**
 * Bir günün oruç günü olup olmadığı — SAF (issue #426).
 *
 * Kaynaklar sırayla: kullanıcının hariç tuttuğu gün (`gunler.haric`) → yasak gün → seçilen tarih → hafta günü →
 * Ramazan. Tarih NAMAZ GÜNÜNÜN ISO dizesidir; orucun sahuru o günün imsağından öncedir.
 *
 * YASAK GÜNLER (Diyanet, Din İşleri Yüksek Kurulu 475): Ramazan Bayramı'nın 1. günü ve
 * Kurban Bayramı'nın dört günü. Diyanet tablosundan okunur (`ozelGunler.ts`), tahmin yok:
 * tablo dışındaki yılda bayram bilinmez → gün yasak sayılmaz, Ramazan da bilinmez.
 */
import { ozelGunBul, ramazanGunuMu, RAMAZAN_ARALIKLARI, type RamazanAraligi } from '../samimiyet/ozelGunler';
import { gunEkle, ISOTarihiDateNesnesiNeCevir } from '../utils/TarihYardimcisi';
import type { OrucGunleri } from './orucAyarlari';

export type OrucGunuNedeni = 'tarih' | 'hafta' | 'ramazan';

/** Orucun tutulması haram olan gün mü (bayram)? */
export function orucYasakGunuMu(iso: string): boolean {
    const gun = ozelGunBul(iso);
    if (!gun) return false;
    if (gun.tur === 'kurbanBayrami') return true;
    // Ramazan Bayramı'nın yalnız 1. günü: bir önceki gün arefedir.
    return gun.tur === 'ramazanBayrami' && ozelGunBul(gunEkle(iso, -1))?.tur === 'arefe';
}

export const haftaGunu = (iso: string): number => ISOTarihiDateNesnesiNeCevir(iso).getDay();

/**
 * Gün neden oruç günü (`null` = değil). Hariç tutulan ve yasak gün `null` döner;
 * yasak gün için ayrıca `orucYasakGunuMu` sorulur (ekran bunu söyler).
 */
export function orucGunuNedeni(iso: string, gunler: OrucGunleri): OrucGunuNedeni | null {
    if (gunler.haric.includes(iso) || orucYasakGunuMu(iso)) return null;
    if (gunler.tarihler.includes(iso)) return 'tarih';
    if (gunler.haftaGunleri.includes(haftaGunu(iso) as never)) return 'hafta';
    if (gunler.ramazan && ramazanGunuMu(iso)) return 'ramazan';
    return null;
}

/** `bugun`den başlayarak sıradaki N oruç günü (bugün dahil). */
export function siradakiOrucGunleri(
    bugun: string,
    gunler: OrucGunleri,
    adet: number,
    ufukGun = 400
): string[] {
    const sonuc: string[] = [];
    for (let i = 0; i < ufukGun && sonuc.length < adet; i++) {
        const iso = gunEkle(bugun, i);
        if (orucGunuNedeni(iso, gunler)) sonuc.push(iso);
    }
    return sonuc;
}

/** Bugünü içeren ya da sıradaki Ramazan (tablo dışıysa `null`). */
export function siradakiRamazan(bugun: string): RamazanAraligi | null {
    return RAMAZAN_ARALIKLARI.find((r) => r.bitis >= bugun) ?? null;
}

/**
 * Yalnız cuma günü nafile oruç tenzîhen mekruhtur (Diyanet); bir gün önce ya da sonra da
 * tutuluyorsa sorun yoktur. Kaza ve adak cuma tutulabilir → ekran yalnız hatırlatır.
 */
export function yalnizCumaMi(iso: string, gunler: OrucGunleri): boolean {
    if (haftaGunu(iso) !== 5 || !orucGunuNedeni(iso, gunler)) return false;
    return !orucGunuNedeni(gunEkle(iso, -1), gunler) && !orucGunuNedeni(gunEkle(iso, 1), gunler);
}
