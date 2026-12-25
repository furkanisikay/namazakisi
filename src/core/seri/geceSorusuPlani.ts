/**
 * Gece sorusu: yatsı işaretsizse son yatsı hatırlatmasından 20 dakika sonra bir kez, sessizce
 * "Yatsıyı kıldınız mı?" denir. Kılıp işaretlemeyi unutan kişi yatmadan tek dokunuşla cevaplar.
 *
 * Kendi başına gece bildirimi üretmez: muhafızın yatsı hatırlatması yoksa soru da yoktur. İmsağa
 * bir saatten az kala da sorulmaz; o aralık gün sonu hatırlatmasınındır.
 */
import type { MuhafizMatrisi } from '../muhafiz/matrisTipleri';
import { geceSessizliginePencereyiUyarla, type GeceSessizligi } from '../muhafiz/geceSessizligi';
import { muhafizVakitleriniHesapla, vakitTeslimAdaylari, type MuhafizKoordinat } from '../muhafiz/muhafizTeslimPlani';
import { GECE_SORUSU_ID_ONEKI } from './gunSonuPlani';

const HATIRLATMADAN_SONRA_MS = 20 * 60 * 1000;
const IMSAKTAN_ONCE_MS = 60 * 60 * 1000;

export interface GeceSorusu {
    /** Yatsının ait olduğu namaz günü. */
    gun: string;
    an: Date;
    kimlik: string;
}

export function geceSorusuPlaniOlustur(girdi: {
    koordinat: MuhafizKoordinat;
    simdi: Date;
    muhafiz: { aktif: boolean; matris: MuhafizMatrisi } | null | undefined;
    geceSessizligi?: GeceSessizligi;
    yatsiKilindiMi: (gun: string) => boolean;
    gunAtlanirMi: (gun: string) => boolean;
}): GeceSorusu[] {
    const { koordinat, simdi, muhafiz, geceSessizligi } = girdi;
    if (!muhafiz?.aktif) return [];
    const plan: GeceSorusu[] = [];
    for (const yatsi of muhafizVakitleriniHesapla(koordinat, simdi)) {
        if (yatsi.vakit !== 'yatsi' || girdi.yatsiKilindiMi(yatsi.tarih) || girdi.gunAtlanirMi(yatsi.tarih)) continue;
        const pencere = geceSessizliginePencereyiUyarla(geceSessizligi, yatsi);
        if (!pencere) continue;
        // Girişten taranır: hatırlatması geçmiş, sorusu henüz gelmemiş gece de planda kalsın.
        const anlar = vakitTeslimAdaylari(muhafiz.matris, pencere, pencere.giris, undefined, geceSessizligi).map((a) => a.zaman.getTime());
        if (anlar.length === 0) continue;
        const an = Math.max(...anlar) + HATIRLATMADAN_SONRA_MS;
        if (an <= simdi.getTime() || an > yatsi.cikis.getTime() - IMSAKTAN_ONCE_MS) continue;
        plan.push({ gun: yatsi.tarih, an: new Date(an), kimlik: `${GECE_SORUSU_ID_ONEKI}${yatsi.tarih}` });
    }
    return plan;
}
