/**
 * Sabahı sık kaçırana gerçek alarm önerisi — SAF karar.
 *
 * İşaretsiz sabah "kılınmamış" demek değildir. Bu yüzden yalnız öbür vakitleri işaretleyen
 * kişinin sabahları sayılır; hiç işaretlemeyen kişide iz yetmez ve koç susar.
 */
import type { VakitAdi } from '../types';
import type { GeceSessizligi } from '../muhafiz/geceSessizligi';
import { geceBaslangicMs } from '../muhafiz/geceSessizligi';
import { sabahAlarminiAc } from '../muhafiz/matrisIslemleri';
import type { MuhafizMatrisi } from '../muhafiz/matrisTipleri';
import { muhafizVakitleriniHesapla, vakitTeslimAdaylari, type MuhafizKoordinat } from '../muhafiz/muhafizTeslimPlani';
import { gunEkle } from '../utils/TarihYardimcisi';
import { onerilebilirMi, type KocOneriHafizasi } from './oneriHafizasi';

/** Kaç güne bakılır; yeni kullanıcı da bu süre dolana kadar öneri almaz. */
export const SABAH_PENCERE_GUN = 14;
/** Bu kadar sabah işaretsizse önerilir. */
export const SABAH_ESIGI = 5;
/** Günün sayılması için işaretli olması gereken öbür vakit sayısı. */
const OBUR_VAKIT_ESIGI = 2;

const DK = 60_000;
/** Yatsı girdikten sonra kılacak kadar beklenir. */
const YATSIDAN_SONRA_MS = 60 * DK;
const EN_ERKEN_SAAT = 21;
const SINIRDAN_ONCE_MS = 15 * DK;

export type KilinanGunler = Record<string, readonly VakitAdi[]>;

/** Son iki haftanın işaretsiz sabah sayısı; geçmiş yetmiyorsa 0. */
export function isaretsizSabahSayisi(g: {
    /** Sabahı geçmiş son gün. */
    sonGun: string;
    kilinanlar: KilinanGunler;
    ozelGundeMi: (gun: string) => boolean;
}): number {
    const ilkGun = gunEkle(g.sonGun, 1 - SABAH_PENCERE_GUN);
    if (!Object.entries(g.kilinanlar).some(([gun, v]) => gun <= ilkGun && v.length > 0)) return 0;
    let sayi = 0;
    for (let gun = ilkGun; gun <= g.sonGun; gun = gunEkle(gun, 1)) {
        const v = g.kilinanlar[gun] ?? [];
        if (!v.includes('imsak') && v.length >= OBUR_VAKIT_ESIGI && !g.ozelGundeMi(gun)) sayi++;
    }
    return sayi;
}

export interface SabahAlarmi {
    /** Alarmın ilk çalacağı sabah. */
    gun: string;
    alarm: Date;
    gunes: Date;
}

/** Alarm açılırsa ilk ne zaman çalar? Zaten açıksa ya da sabahın hatırlatması yoksa null. */
export function ilkSabahAlarmi(matris: MuhafizMatrisi, koordinat: MuhafizKoordinat, simdi: Date): SabahAlarmi | null {
    if (matris.imsak?.seviyeler.some((s) => s.kanallar.alarm === true)) return null;
    const acik = sabahAlarminiAc(matris);
    for (const v of muhafizVakitleriniHesapla(koordinat, simdi, { yarininImsagi: true })) {
        if (v.vakit !== 'imsak') continue;
        const aday = vakitTeslimAdaylari(acik, v, simdi).find((a) => a.uyari.alarm === true);
        if (aday) return { gun: v.tarih, alarm: aday.zaman, gunes: v.cikis };
    }
    return null;
}

export interface SabahAlarmiOnerisi extends SabahAlarmi {
    /** Bildirimin gideceği an. */
    an: Date;
    /** Önerinin yazılacağı namaz günü (akşamın günü). */
    aksam: string;
    imsak: Date;
}

export function sabahAlarmiOnerisi(g: {
    koordinat: MuhafizKoordinat;
    simdi: Date;
    muhafiz: { aktif: boolean; matris: MuhafizMatrisi } | null;
    geceSessizligi?: GeceSessizligi;
    kilinanlar: KilinanGunler;
    ozelGundeMi: (gun: string) => boolean;
    hafiza: KocOneriHafizasi;
}): SabahAlarmiOnerisi | null {
    const { koordinat, simdi, muhafiz } = g;
    if (!muhafiz?.aktif) return null;
    const vakitler = muhafizVakitleriniHesapla(koordinat, simdi, { yarininImsagi: true });
    const yarin = vakitler.find((v) => v.yarininImsagi);
    const yatsi = yarin && vakitler.find((v) => v.vakit === 'yatsi' && v.tarih === gunEkle(yarin.tarih, -1));
    if (!yatsi) return null;
    const aksam = yatsi.tarih;
    if (g.ozelGundeMi(aksam) || g.ozelGundeMi(yarin.tarih) || !onerilebilirMi(g.hafiza, 'sabahAlarmi', aksam)) return null;

    const [y, a, d] = aksam.split('-').map(Number);
    // Sessizlik kapalıyken de gece yarısını geçmez. Yazın yatsı geç girince sınır öne geçer.
    const geceYarisi = new Date(y, a - 1, d + 1).getTime();
    const sinirMs = g.geceSessizligi?.aktif ? Math.min(geceYarisi, geceBaslangicMs(aksam, g.geceSessizligi)) : geceYarisi;
    const yatsidanSonra = Math.max(yatsi.giris.getTime() + YATSIDAN_SONRA_MS, new Date(y, a - 1, d, EN_ERKEN_SAAT).getTime());
    const anMs = Math.min(yatsidanSonra, sinirMs - SINIRDAN_ONCE_MS);
    if (anMs <= simdi.getTime()) return null;

    const sabah = isaretsizSabahSayisi({ sonGun: aksam, kilinanlar: g.kilinanlar, ozelGundeMi: g.ozelGundeMi });
    if (sabah < SABAH_ESIGI) return null;
    // Alarmın saati bildirimin gittiği andan bakılarak bulunur: bu sabahın alarmı artık geçmiştir.
    const alarm = ilkSabahAlarmi(muhafiz.matris, koordinat, new Date(anMs));
    return alarm && alarm.gun === yarin.tarih ? { ...alarm, an: new Date(anMs), aksam, imsak: yarin.giris } : null;
}
