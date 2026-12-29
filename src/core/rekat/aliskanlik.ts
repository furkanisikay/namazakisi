/**
 * Kişinin alıştığı namaz saati — SAF. Koçun iz defterinden (`core/kildim/kildimIzi.ts`) okunur.
 *
 * Alışkanlık iki türlüdür: "hep 22.30'da" (saat) ya da "hep ezandan 20 dk sonra" (girişe uzaklık).
 * Hangisi daha az oynuyorsa o izlenir; ikisi de dağınıksa pencere AÇILMAZ (tahmin yürütme, pil yakma).
 */
import type { NamazAdi } from '../constants/UygulamaSabitleri';
import type { KildimIzDefteri } from '../kildim/kildimIzi';
import { ISOTarihiDateNesnesiNeCevir, gunEkle } from '../utils/TarihYardimcisi';

const DK = 60_000;
export const ALISKANLIK_GUN = 14;
export const ALISKANLIK_EN_AZ_KAYIT = 5;
/** Kayıtların orta %60'ı bu kadar dakikaya sığmalı. */
export const ALISKANLIK_EN_COK_YAYILIM_DK = 20;
/** "Kıldım"a namazdan sonra basılır; ölçülmemiş izde namazın başı bu kadar geridir. */
const BASIS_GECIKMESI_DK = 10;
/** İşaretin anı namazın anı olmayan yollar (`KildimIzi.kaynak`). */
const OGRENME_DISI: ReadonlySet<string> = new Set(['dun', 'kaza', 'camideyim', 'toplu']);

export interface VakitAraligi {
    giris: number;
    cikis: number;
}

export interface Aliskanlik {
    tur: 'saat' | 'giris';
    /** `saat`: günün başından, `giris`: vaktin girişinden dakika. */
    ortancaDk: number;
    /** Pencerenin yarısı (dk). */
    yariDk: number;
}

const gunBasi = (tarih: string): number => ISOTarihiDateNesnesiNeCevir(tarih).getTime();

/** Sıralı dizide yüzdelik (en yakın öğe). */
const yuzdelik = (d: readonly number[], y: number): number => d[Math.round((d.length - 1) * y)];

/** @param aralik o günün vakti; hesaplanamıyorsa null */
export function aliskanligiBul(
    defter: KildimIzDefteri,
    namaz: NamazAdi,
    bugun: string,
    aralik: (tarih: string) => VakitAraligi | null
): Aliskanlik | null {
    const saat: number[] = [];
    const giris: number[] = [];
    for (let g = 0; g <= ALISKANLIK_GUN; g++) {
        const tarih = gunEkle(bugun, -g);
        const iz = defter[tarih]?.[namaz];
        const a = iz && !OGRENME_DISI.has(iz.kaynak) ? aralik(tarih) : null;
        if (!iz || !a) continue;
        const an = iz.baslangic ?? iz.an - BASIS_GECIKMESI_DK * DK;
        // Vakit çıktıktan sonraki işaret kazadır ya da geç hatırlanmıştır.
        if (iz.an > a.cikis || iz.an < a.giris) continue;
        saat.push((an - gunBasi(tarih)) / DK);
        giris.push((an - a.giris) / DK);
    }
    if (saat.length < ALISKANLIK_EN_AZ_KAYIT) return null;
    const [s, k] = [saat, giris].map((d) => {
        d.sort((x, y) => x - y);
        return { ortanca: yuzdelik(d, 0.5), yayilim: yuzdelik(d, 0.8) - yuzdelik(d, 0.2) };
    });
    const secilen = s.yayilim < k.yayilim ? { tur: 'saat' as const, ...s } : { tur: 'giris' as const, ...k };
    if (secilen.yayilim > ALISKANLIK_EN_COK_YAYILIM_DK) return null;
    return {
        tur: secilen.tur,
        ortancaDk: Math.round(secilen.ortanca),
        yariDk: Math.min(20, Math.max(12, Math.ceil(secilen.yayilim / 2) + 8)),
    };
}

/** Alıştığı an, vaktin girişinden kaç dakika sonra. */
export const aliskanlikDakikasi = (a: Aliskanlik, tarih: string, giris: number): number =>
    a.tur === 'giris' ? a.ortancaDk : Math.max(0, Math.round((gunBasi(tarih) - giris) / DK) + a.ortancaDk);

/** Alışkanlığın [tarih]teki izleme aralığı, vaktin içine kırpılmış; sığmıyorsa null. */
export function aliskanlikPenceresi(a: Aliskanlik, tarih: string, aralik: VakitAraligi): VakitAraligi | null {
    const orta = aralik.giris + aliskanlikDakikasi(a, tarih, aralik.giris) * DK;
    const giris = Math.max(aralik.giris, orta - a.yariDk * DK);
    const cikis = Math.min(aralik.cikis, orta + a.yariDk * DK);
    return cikis - giris >= 5 * DK ? { giris, cikis } : null;
}
