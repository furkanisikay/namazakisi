/** Bir namaz gününün vakti (ms); hesaplanamıyorsa null. SAF. */
import { muhafizVakitleriniHesapla, type MuhafizKoordinat } from '../muhafiz/muhafizTeslimPlani';
import type { VakitAdi } from '../types';
import { ISOTarihiDateNesnesiNeCevir } from '../utils/TarihYardimcisi';
import type { VakitAraligi } from './aliskanlik';

export function vakitAraligi(koordinat: MuhafizKoordinat, gun: string, vakit: VakitAdi): VakitAraligi | null {
    const ogleVakti = new Date(ISOTarihiDateNesnesiNeCevir(gun).setHours(12));
    const v = muhafizVakitleriniHesapla(koordinat, ogleVakti).find((x) => x.vakit === vakit && x.tarih === gun);
    return v ? { giris: v.giris.getTime(), cikis: v.cikis.getTime() } : null;
}
