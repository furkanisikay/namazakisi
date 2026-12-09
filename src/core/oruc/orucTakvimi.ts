/**
 * Oruç takviminin hücreleri ve dokunma kuralı — SAF (issue #426). Ekran yalnız çizer.
 *
 * Izgara bu haftanın pazartesisinden başlar. Dokunma: seçilen tarih çıkar, hariç tutulan geri
 * gelir, otomatik gün (Ramazan, her hafta) bu kez hariç tutulur, boş gün seçilir. Geçmiş gün
 * ve bayram dokunulmaz.
 */
import { gunEkle } from '../utils/TarihYardimcisi';
import { haftaGunu, orucGunuNedeni, orucYasakGunuMu, yalnizCumaMi } from './orucGunleri';
import { gecmisTarihleriAt, ORUC_AZAMI_TARIH, type OrucGunleri } from './orucAyarlari';

export type OrucHucreDurumu = 'gecmis' | 'bayram' | 'secilen' | 'otomatik' | 'haric' | 'yok';

export interface OrucHucresi {
    iso: string;
    /** Ayın günü (1–31). */
    gun: number;
    /** 0–11 */
    ay: number;
    durum: OrucHucreDurumu;
    bugunMu: boolean;
    yalnizCuma: boolean;
}

export const ORUC_TAKVIM_HAFTA = 8;

export function orucTakvimHucreleri(bugun: string, gunler: OrucGunleri, haftaSayisi = ORUC_TAKVIM_HAFTA): OrucHucresi[] {
    // Pazartesi = 0. sütun.
    const baslangic = gunEkle(bugun, -((haftaGunu(bugun) + 6) % 7));
    return Array.from({ length: haftaSayisi * 7 }, (_, i) => {
        const iso = gunEkle(baslangic, i);
        const nedeni = orucGunuNedeni(iso, gunler);
        let durum: OrucHucreDurumu;
        if (iso < bugun) durum = 'gecmis';
        else if (orucYasakGunuMu(iso)) durum = 'bayram';
        else if (nedeni === 'tarih') durum = 'secilen';
        else if (nedeni) durum = 'otomatik';
        else if (gunler.haric.includes(iso)) durum = 'haric';
        else durum = 'yok';
        return {
            iso,
            gun: Number(iso.slice(8, 10)),
            ay: Number(iso.slice(5, 7)) - 1,
            durum,
            bugunMu: iso === bugun,
            yalnizCuma: durum !== 'gecmis' && yalnizCumaMi(iso, gunler),
        };
    });
}

/** Güne dokunulunca yeni gün listesi; değişmezse `null`. Geçmiş tarihler bu sırada temizlenir. */
export function orucGunuDokun(iso: string, eski: OrucGunleri, bugun: string): OrucGunleri | null {
    if (iso < bugun || orucYasakGunuMu(iso)) return null;
    const gunler = { ...eski, tarihler: gecmisTarihleriAt(eski.tarihler, bugun), haric: gecmisTarihleriAt(eski.haric, bugun) };
    if (gunler.tarihler.includes(iso)) return { ...gunler, tarihler: gunler.tarihler.filter((t) => t !== iso) };
    if (gunler.haric.includes(iso)) return { ...gunler, haric: gunler.haric.filter((t) => t !== iso) };
    if (orucGunuNedeni(iso, gunler)) return { ...gunler, haric: [...gunler.haric, iso].sort() };
    if (gunler.tarihler.length >= ORUC_AZAMI_TARIH) return null;
    return { ...gunler, tarihler: [...gunler.tarihler, iso].sort() };
}

/** Dokunuş oruç gününü artırıyor mu (bildirim sınırı denetimi buna bakar)? */
export const orucGunuEkleniyorMu = (once: OrucGunleri, sonra: OrucGunleri, iso: string): boolean =>
    !orucGunuNedeni(iso, once) && orucGunuNedeni(iso, sonra) !== null;
