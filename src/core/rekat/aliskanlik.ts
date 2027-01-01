/** Alışılan namaz saatinden (`core/koc/aliskanlik.ts`) rekât saymanın izleme penceresi — SAF. */
import { gunBasi, type Aliskanlik, type VakitAraligi } from '../koc/aliskanlik';

const DK = 60_000;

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
