/** Bir namaz gününün vakti (ms); hesaplanamıyorsa null. SAF. */
import { muhafizVakitleriniHesapla, type MuhafizKoordinat, type MuhafizVakitZamani } from '../muhafiz/muhafizTeslimPlani';
import type { VakitAdi } from '../types';
import { aktifHesapSurumu } from '../vakit/aktifHesap';
import { ISOTarihiDateNesnesiNeCevir } from '../utils/TarihYardimcisi';
import type { VakitAraligi } from './aliskanlik';

/** Son günlerin vakitleri: yoklama aynı ~15 günü her vakit için yeniden sorar. */
const gunler = new Map<string, MuhafizVakitZamani[]>();
const GUN_SINIRI = 40;

function gununVakitleri(koordinat: MuhafizKoordinat, ogleVakti: Date): MuhafizVakitZamani[] {
    const anahtar = `${koordinat.lat},${koordinat.lng}|${aktifHesapSurumu()}|${ogleVakti.getTime()}`;
    let v = gunler.get(anahtar);
    if (!v) {
        v = muhafizVakitleriniHesapla(koordinat, ogleVakti);
        if (gunler.size >= GUN_SINIRI) gunler.clear();
        gunler.set(anahtar, v);
    }
    return v;
}

export function vakitAraligi(koordinat: MuhafizKoordinat, gun: string, vakit: VakitAdi): VakitAraligi | null {
    const ogleVakti = new Date(ISOTarihiDateNesnesiNeCevir(gun).setHours(12));
    const v = gununVakitleri(koordinat, ogleVakti).find((x) => x.vakit === vakit && x.tarih === gun);
    return v ? { giris: v.giris.getTime(), cikis: v.cikis.getTime() } : null;
}
