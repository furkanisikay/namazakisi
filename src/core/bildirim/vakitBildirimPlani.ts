/**
 * "Vakit girdi" bildirimlerinin PLANI — SAF (issue #298'de servisten çıkarıldı).
 *
 * `VakitBildirimYoneticiServisi` ve bildirim defteri AYNI listeyi kullanır.
 * Pencere bugün + yarın, artı düne ait olup gece yarısından SONRA giren yatsı (yüksek
 * enlem, yaz); özel gün (issue #272) GÜN bazında atlanır. Metin
 * (rastgele içerik) serviste kalır.
 */
import { Coordinates } from 'adhan';
import { aktifPrayerTimes } from '../vakit/aktifHesap';
import { tarihiISOFormatinaCevir } from '../utils/TarihYardimcisi';
import { gununBildirimi } from '../ozelGun/gununKartlari';

export type VakitBildirimVakti = 'imsak' | 'ogle' | 'ikindi' | 'aksam' | 'yatsi';

export type VakitBildirimPlanAyarlari = Record<VakitBildirimVakti, boolean> & {
    /** Bayram namazı ve teşrik tekbiri cümleleri; kapalı vakitte yalnız iki bildirim (`onemli`). Yalnız `false` kapatır. */
    bayramTesrik?: false;
};

export const VAKIT_BILDIRIM_ID_ONEKI = 'vakit_bildirim_';

export interface VakitBildirimPlanKaydi {
    id: string;
    vakit: VakitBildirimVakti;
    zaman: Date;
    /** Bayram, teşrik ya da teravih varsa bildirimin gövdesi; yoksa servis kendi metnini seçer. */
    govde?: string;
}

const yerelGun = (d: Date): string =>
    `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

/** Dün, bugün ve yarının gelecekteki "vakit girdi" bildirimleri (kronolojik). */
export function vakitBildirimPlaniOlustur(
    koordinat: { lat: number; lng: number },
    ayarlar: VakitBildirimPlanAyarlari,
    simdi: Date,
    gunAtlanirMi: (iso: string) => boolean = () => false
): VakitBildirimPlanKaydi[] {
    const coordinates = new Coordinates(koordinat.lat, koordinat.lng);
    const plan: VakitBildirimPlanKaydi[] = [];
    for (const kayma of [-1, 0, 1]) {
        const gun = new Date(simdi);
        gun.setDate(gun.getDate() + kayma);
        const iso = tarihiISOFormatinaCevir(gun);
        if (gunAtlanirMi(iso)) continue;
        const pt = aktifPrayerTimes(coordinates, gun);
        const zamanlar: [VakitBildirimVakti, Date][] = [
            ['imsak', pt.fajr],
            ['ogle', pt.dhuhr],
            ['ikindi', pt.asr],
            ['aksam', pt.maghrib],
            ['yatsi', pt.isha],
        ];
        for (const [vakit, zaman] of zamanlar) {
            // Kutup dairesinin ötesinde an geçersiz (NaN) olabilir; olumsuz karşılaştırma onu da eler.
            if (!(zaman.getTime() > simdi.getTime())) continue;
            const ozel = ayarlar.bayramTesrik === false ? null : gununBildirimi(iso, vakit, koordinat);
            if (!ayarlar[vakit] && !ozel?.onemli) continue;
            plan.push({ id: `${VAKIT_BILDIRIM_ID_ONEKI}${vakit}_${yerelGun(gun)}`, vakit, zaman, ...(ozel && { govde: ozel.govde }) });
        }
    }
    return plan;
}
