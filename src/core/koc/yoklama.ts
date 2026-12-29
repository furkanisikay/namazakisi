/** Yoklamanın anı: kişinin izlerden çıkan alışkanlığı — SAF (uygulanışı `core/muhafiz/yoklama.ts`). */
import type { KildimIzDefteri } from '../kildim/kildimIzi';
import type { MuhafizKoordinat, MuhafizVakitZamani } from '../muhafiz/muhafizTeslimPlani';
import type { Yoklama } from '../muhafiz/yoklama';
import { KOD_NAMAZ } from '../sade/sadeGorunum';
import type { VakitAdi } from '../types';
import { alisilanAn, aliskanligiBul } from './aliskanlik';
import { vakitAraligi } from './vakitAraligi';

const DK = 60_000;
/** Alıştığı saatin payından sonra bir de bu kadar beklenir. */
const SONRA_DK = 20;

export const yoklamaAnahtari = (v: { tarih: string; vakit: VakitAdi }): string => `${v.tarih}_${v.vakit}`;

/** Sabahın yolu alarmdır, orada yoklama yoktur. */
export function yoklamaBul(izler: KildimIzDefteri, v: MuhafizVakitZamani, koordinat: MuhafizKoordinat): Yoklama | null {
    if (v.vakit === 'imsak' || v.vakit === 'gunes') return null;
    const a = aliskanligiBul(izler, KOD_NAMAZ[v.vakit], v.tarih, (gun) => vakitAraligi(koordinat, gun, v.vakit));
    if (!a) return null;
    const alisilan = alisilanAn(a, v.tarih, v.giris.getTime());
    if (alisilan < v.giris.getTime()) return null;
    return { an: alisilan + (a.yariDk + SONRA_DK) * DK, alisilan: Math.round(alisilan / (5 * DK)) * 5 * DK };
}
