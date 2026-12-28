/**
 * Koçun geçmişe bakışı — SAF. İşaretsiz vakit "kılınmamış" demek değildir: yalnız öbür vakitleri
 * işaretleyen kişinin eksiği sayılır, hiç işaretlemeyen günden sonuç çıkmaz.
 */
import type { KildimIzDefteri } from '../kildim/kildimIzi';
import type { VakitAdi } from '../types';
import { gunEkle } from '../utils/TarihYardimcisi';

/** Kaç güne bakılır; yeni kullanıcı da bu süre dolana kadar öneri almaz. */
export const PENCERE_GUN = 14;
/** Günün sayılması için işaretli olması gereken öbür vakit sayısı. */
const OBUR_VAKIT_ESIGI = 2;

export type KilinanGunler = Record<string, readonly VakitAdi[]>;

export interface Gecmis {
    /** Vakti geçmiş son gün. */
    sonGun: string;
    kilinanlar: KilinanGunler;
    ozelGundeMi: (gun: string) => boolean;
}

/** Bakılan günler (özel günler hariç); kayıt pencereden kısaysa boş. */
export function penceredekiGunler({ sonGun, kilinanlar, ozelGundeMi }: Gecmis, gunSayisi = PENCERE_GUN): string[] {
    const ilkGun = gunEkle(sonGun, 1 - gunSayisi);
    if (!Object.entries(kilinanlar).some(([gun, v]) => gun <= ilkGun && v.length > 0)) return [];
    return Array.from({ length: gunSayisi }, (_, i) => gunEkle(ilkGun, i)).filter((g) => !ozelGundeMi(g));
}

/** Son iki haftada bu vaktin işaretsiz kaldığı günler. */
export const isaretsizGunler = (g: Gecmis & { vakit: VakitAdi }): string[] =>
    penceredekiGunler(g).filter((gun) => {
        const v = g.kilinanlar[gun] ?? [];
        return !v.includes(g.vakit) && v.length >= OBUR_VAKIT_ESIGI;
    });

const TOPLU_ARALIK_MS = 10 * 60_000;
/** En az üç vaktin on dakika içinde art arda işaretlendiği günler. */
export const topluIsaretlenenGunler = (g: Gecmis, izler: KildimIzDefteri): string[] =>
    penceredekiGunler(g).filter((gun) => {
        const anlar = Object.values(izler[gun] ?? {}).map((iz) => iz.an).sort((a, b) => a - b);
        return anlar.some((an, i) => i >= 2 && an - anlar[i - 2] <= TOPLU_ARALIK_MS);
    });

/** Pencerede bu kaynaktan gelmiş işaret var mı? */
export const kaynakKullanildiMi = (g: Gecmis, izler: KildimIzDefteri, kaynaklar: readonly string[]): boolean =>
    penceredekiGunler(g).some((gun) => Object.values(izler[gun] ?? {}).some((iz) => kaynaklar.includes(iz.kaynak)));
