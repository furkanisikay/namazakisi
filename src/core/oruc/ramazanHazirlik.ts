/**
 * Ramazan hazırlık kartı (issue #426; sahip kararı 2026-12-08: "Ramazan'dan önce tek dokunuşla
 * sor") — SAF. Başlangıçtan 7 gün önce açılır, Ramazan'ın 3. gününe kadar durur. Sahura
 * kaldırma Ramazan için zaten açıksa ya da kart o Ramazan için kapatıldıysa görünmez.
 */
import { gunEkle } from '../utils/TarihYardimcisi';
import { siradakiRamazan } from './orucGunleri';
import type { RamazanAraligi } from '../samimiyet/ozelGunler';

export const RAMAZAN_KARTI_ONCE_GUN = 7;
export const RAMAZAN_KARTI_SONRA_GUN = 2;

export function ramazanHazirlikKarti(girdi: {
    bugun: string;
    orucAktif: boolean;
    ramazanSecili: boolean;
    /** Kartın kapatıldığı Ramazan'ın başlangıcı (`RAMAZAN_KARTI_GORULDU`). */
    goruldu: string | null;
}): RamazanAraligi | null {
    const r = siradakiRamazan(girdi.bugun);
    if (!r || girdi.goruldu === r.baslangic) return null;
    if (girdi.orucAktif && girdi.ramazanSecili) return null;
    const ilk = gunEkle(r.baslangic, -RAMAZAN_KARTI_ONCE_GUN);
    const son = gunEkle(r.baslangic, RAMAZAN_KARTI_SONRA_GUN);
    return girdi.bugun >= ilk && girdi.bugun <= son ? r : null;
}
