/**
 * Yoklama — SAF: kişinin alıştığı saat işaretsiz geçtiyse vaktin İLK hatırlatması o ana çekilir.
 *
 * Yeni bildirim eklenmez, var olanın yeri değişir: bildirim sayısı aynı kalır (defter bu yüzden
 * yoklamayı bilmez), son hatırlatmaya, gerçek alarma ve sesli okumaya dokunulmaz. Alışkanlık
 * yoksa ya da ilk hatırlatma zaten daha erkense plan olduğu gibi kalır.
 */
import type { MuhafizTeslimAdayi } from './muhafizTeslimPlani';

const DK = 60_000;

export interface Yoklama {
    /** Sorulacağı an (ms). */
    an: number;
    /** Genelde kıldığı an, beş dakikaya yuvarlı (ms). */
    alisilan: number;
}

/** `adaylar` vaktin GİRİŞTEN itibaren bütün listesidir (yoklama geçince ilk hatırlatma geri gelmesin). */
export function yoklamayiUygula(adaylar: MuhafizTeslimAdayi[], y: Yoklama): MuhafizTeslimAdayi[] {
    const [ilk, ...kalan] = adaylar;
    if (kalan.length === 0 || ilk.yon !== 'cikisaDogru' || ilk.uyari.alarm || ilk.uyari.sesliAnons || y.an >= ilk.zaman.getTime()) return adaylar;
    const olcuDk = Math.ceil((ilk.vakit.cikis.getTime() - y.an) / DK);
    return [{ ...ilk, zaman: new Date(y.an), uyari: { ...ilk.uyari, olcuDk }, alisilan: new Date(y.alisilan) }, ...kalan];
}
