/**
 * Koçun bildirimle gelen önerileri — SAF karar. Sıra önceliktir; aynı anda tek öneri seçilir.
 *
 * Bütün adaylar önümüzdeki 24 saate bakar: uzak bir öneri beklerken yakındakinin yerini tutmaz.
 */
import { gununNafilePencereleri } from '../nafile/gunVakitleri';
import type { HatirlatmaIzDefteri, KildimIzDefteri } from '../kildim/kildimIzi';
import { geceSessizligiSusturuyorMu, type GeceSessizligi } from '../muhafiz/geceSessizligi';
import { adimKapaliMi, kanalAc, kanalKapat } from '../muhafiz/kanalKumesi';
import type { MuhafizMatrisi, MuhafizVakti } from '../muhafiz/matrisTipleri';
import { muhafizVakitleriniHesapla, vakitTeslimAdaylari, type MuhafizKoordinat, type MuhafizVakitZamani } from '../muhafiz/muhafizTeslimPlani';
import { VARSAYILAN_PENCERE_YONU } from '../muhafiz/pencereTipleri';
import { gunEkle, ISOTarihiDateNesnesiNeCevir } from '../utils/TarihYardimcisi';
import { isaretsizGunler, kaynakKullanildiMi, penceredekiGunler, topluIsaretlenenGunler, type Gecmis, type KilinanGunler } from './gecmis';
import { onerilebilirMi, type KocOneriHafizasi, type KocOneriId } from './oneriHafizasi';
import { sabahAlarmiOnerisi } from './sabahAlarmiOnerisi';

const DK = 60_000;
const GUN_MS = 24 * 60 * DK;
/** Vakit girdi bildiriminin üstüne binmesin. */
const GIRISTEN_SONRA_MS = 5 * DK;

/** Hatırlatma bu kadar gün vaktin sonuna kadar durduysa sesli okuma önerilir. */
export const DUYULMAMA_ESIGI = 4;
/** Vaktin çıkışına bu kadar kala hâlâ duruyorsa dokunulmamış sayılır (örnek 15 dakikada bir alınır). */
const DURUYOR_MS = 30 * DK;
const EN_AZ_DURMA_MS = 10 * DK;
/** On iş gününde bu kadar işaretsiz, hafta sonu en çok bir. */
export const HAFTA_ICI_ESIGI = 4;
const HAFTA_SONU_TAVANI = 1;
export const TOPLU_GUN_ESIGI = 5;
export const TAM_GUN_ESIGI = 21;

export interface KocOneriGirdisi {
    platform: 'android' | 'ios';
    koordinat: MuhafizKoordinat;
    simdi: Date;
    muhafiz: { aktif: boolean; matris: MuhafizMatrisi } | null;
    /** iPhone'da izin reddedildiyse alarm önerilmez. */
    alarmVar: boolean;
    kuslukAcik: boolean;
    geceSessizligi?: GeceSessizligi;
    kilinanlar: KilinanGunler;
    kildimIzleri: KildimIzDefteri;
    hatirlatmaIzleri: HatirlatmaIzDefteri;
    ozelGundeMi: (gun: string) => boolean;
    hafiza: KocOneriHafizasi;
}

export interface KocOnerisi {
    id: KocOneriId;
    /** Bildirimin gideceği an. */
    an: Date;
    /** Önerinin yazılacağı namaz günü. */
    gun: string;
    /** Kartın üst satırındaki vakit ve saati. */
    vakit?: MuhafizVakti;
    vakitAni: Date;
}

interface Baglam extends KocOneriGirdisi {
    /** Sürmekte olan günden önceki gün: bütün vakitleri geçmiştir. */
    gecmis: Gecmis;
    /** Bugünün ve yarının vakitleri. */
    vakitler: MuhafizVakitZamani[];
}

const haftaGunu = (gun: string): number => ISOTarihiDateNesnesiNeCevir(gun).getDay();
const haftaSonuMu = (gun: string): boolean => haftaGunu(gun) % 6 === 0;

/** Vaktin henüz işaretlenmemiş ilk girişi (24 saat içinde). */
function siradakiGiris(b: Baglam, vakit: MuhafizVakti): MuhafizVakitZamani | undefined {
    const simdiMs = b.simdi.getTime();
    return b.vakitler.find((v) => {
        const an = v.giris.getTime() + GIRISTEN_SONRA_MS;
        return v.vakit === vakit && an > simdiMs && an <= simdiMs + GUN_MS && !b.kilinanlar[v.tarih]?.includes(vakit);
    });
}

const vaktinde = (id: KocOneriId, v: MuhafizVakitZamani): KocOnerisi => ({
    id,
    an: new Date(v.giris.getTime() + GIRISTEN_SONRA_MS),
    gun: v.tarih,
    vakit: v.vakit as MuhafizVakti,
    vakitAni: v.giris,
});

/** En çok kaçandan aza, sabah hariç (onun yolu alarmdır). */
const kacanlar = (b: Baglam, vakitler: readonly MuhafizVakti[], olcu: (gunler: string[], v: MuhafizVakti) => number): MuhafizVakti | undefined =>
    vakitler
        .map((v) => ({ v, n: olcu(isaretsizGunler({ ...b.gecmis, vakit: v }), v) }))
        .filter((x) => x.n > 0)
        .sort((x, y) => y.n - x.n)[0]?.v;

const sabah = (b: Baglam): KocOnerisi | null => {
    const o = b.alarmVar ? sabahAlarmiOnerisi(b) : null;
    return o && { id: 'sabahAlarmi', an: o.an, gun: o.aksam, vakit: 'imsak', vakitAni: o.imsak };
};

export const sesliAcikMi = (matris: MuhafizMatrisi, vakit: MuhafizVakti): boolean =>
    matris[vakit].seviyeler.some((s) => s.kanallar.sesli === true);

function sesliOkuma(b: Baglam): KocOnerisi | null {
    const m = b.muhafiz;
    if (!m?.aktif) return null;
    const vakit = kacanlar(b, ['ogle', 'ikindi', 'aksam', 'yatsi'], (gunler, v) => {
        if (sesliAcikMi(m.matris, v) || !m.matris[v].seviyeler.some((s) => !adimKapaliMi(s.kanallar))) return 0;
        const n = gunler.filter((gun) => {
            const iz = b.hatirlatmaIzleri[gun]?.[v];
            if (!iz || iz.son - iz.ilk < EN_AZ_DURMA_MS) return false;
            const cikis = muhafizVakitleriniHesapla(b.koordinat, new Date(ISOTarihiDateNesnesiNeCevir(gun).setHours(12))).find(
                (x) => x.vakit === v && x.tarih === gun
            )?.cikis;
            return !!cikis && iz.son >= cikis.getTime() - DURUYOR_MS;
        }).length;
        return n >= DUYULMAMA_ESIGI ? n : 0;
    });
    const giris = vakit && siradakiGiris(b, vakit);
    return giris ? vaktinde('sesliOkuma', giris) : null;
}

export const girisYonluMu = (matris: MuhafizMatrisi, vakit: MuhafizVakti): boolean =>
    (matris[vakit].yon ?? VARSAYILAN_PENCERE_YONU) === 'girisindenItibaren';

function erkenHatirlatma(b: Baglam): KocOnerisi | null {
    const m = b.muhafiz;
    if (!m?.aktif) return null;
    const { simdi } = b;
    // Pazar akşamı, hafta başlamadan.
    const an = new Date(simdi.getFullYear(), simdi.getMonth(), simdi.getDate(), 20, 30);
    if (an.getDay() !== 0 || an <= simdi) return null;
    const vakit = kacanlar(b, ['ogle', 'ikindi'], (gunler, v) => {
        if (girisYonluMu(m.matris, v)) return 0;
        const haftaSonu = gunler.filter(haftaSonuMu).length;
        const haftaIci = gunler.length - haftaSonu;
        return haftaIci >= HAFTA_ICI_ESIGI && haftaSonu <= HAFTA_SONU_TAVANI ? haftaIci : 0;
    });
    const giris = vakit && b.vakitler.filter((v) => v.vakit === vakit).pop();
    return giris ? { id: 'erkenHatirlatma', an, gun: gunEkle(b.gecmis.sonGun, 1), vakit, vakitAni: giris.giris } : null;
}

/** iPhone'da bildirimin düğmesi uygulamayı açar; orada yalnız Ayarlar'daki kutu önerilir. */
function kildimDugmesi(b: Baglam): KocOnerisi | null {
    if (b.platform !== 'android' || kaynakKullanildiMi(b.gecmis, b.kildimIzleri, ['bildirim', 'widget'])) return null;
    if (topluIsaretlenenGunler(b.gecmis, b.kildimIzleri).length < TOPLU_GUN_ESIGI) return null;
    const giris = siradakiGiris(b, 'ogle');
    return giris ? vaktinde('kildimDugmesi', giris) : null;
}

function kusluk(b: Baglam): KocOnerisi | null {
    if (b.kuslukAcik) return null;
    const gunler = penceredekiGunler(b.gecmis, TAM_GUN_ESIGI);
    if (gunler.length === 0 || gunler.some((g) => (b.kilinanlar[g]?.length ?? 0) < 5)) return null;
    const bugun = gunEkle(b.gecmis.sonGun, 1);
    for (const gun of [bugun, gunEkle(bugun, 1)]) {
        const giris = haftaSonuMu(gun) && gununNafilePencereleri(b.koordinat, gun).find((p) => p.tur === 'kusluk')?.baslangic;
        if (giris && giris.getTime() + GIRISTEN_SONRA_MS > b.simdi.getTime()) {
            return { id: 'kusluk', an: new Date(giris.getTime() + GIRISTEN_SONRA_MS), gun, vakitAni: giris };
        }
    }
    return null;
}

const SIRA = [sabah, sesliOkuma, erkenHatirlatma, kildimDugmesi, kusluk];

/** Kaç günlük kayıt okunmalı. */
export const KOC_KAYIT_GUNU = 30;

export function kocOnerisiSec(g: KocOneriGirdisi): KocOnerisi | null {
    const vakitler = [g.simdi, new Date(g.simdi.getTime() + GUN_MS)]
        .flatMap((t, i) => muhafizVakitleriniHesapla(g.koordinat, t).filter((v) => i === 0 || v.giris > g.simdi))
        .filter((v, i, d) => d.findIndex((x) => x.vakit === v.vakit && x.tarih === v.tarih) === i);
    const suren = vakitler.filter((v) => v.giris <= g.simdi).pop() ?? vakitler[0];
    const b: Baglam = { ...g, vakitler, gecmis: { sonGun: gunEkle(suren.tarih, -1), kilinanlar: g.kilinanlar, ozelGundeMi: g.ozelGundeMi } };
    for (const oner of SIRA) {
        const o = oner(b);
        if (!o || o.an.getTime() > g.simdi.getTime() + GUN_MS) continue;
        if (g.ozelGundeMi(o.gun) || !onerilebilirMi(g.hafiza, o.id, o.gun)) continue;
        if (geceSessizligiSusturuyorMu(g.geceSessizligi, o.gun, o.an.getTime())) continue;
        return o;
    }
    return null;
}

/** Vaktin tek adımında sesli okumayı açar: ikinci adım (tek adımlıysa o), kapalı adım uyandırılmaz. */
export function sesliOkumayiAc(matris: MuhafizMatrisi, vakit: MuhafizVakti): MuhafizMatrisi {
    const { seviyeler } = matris[vakit];
    const acik = seviyeler.filter((s) => !adimKapaliMi(s.kanallar));
    const hedef = acik[1] ?? acik[0];
    return { ...matris, [vakit]: { ...matris[vakit], seviyeler: seviyeler.map((s) => (s === hedef ? { ...s, kanallar: kanalAc(s.kanallar, 'sesli') } : s)) } };
}

export const sesliOkumayiKapat = (matris: MuhafizMatrisi, vakit: MuhafizVakti): MuhafizMatrisi => ({
    ...matris,
    [vakit]: { ...matris[vakit], seviyeler: matris[vakit].seviyeler.map((s) => ({ ...s, kanallar: kanalKapat(s.kanallar, 'sesli') })) },
});

/** Sesli okuma ilk ne zaman konuşur? */
export function ilkSesliOkuma(matris: MuhafizMatrisi, vakit: MuhafizVakti, koordinat: MuhafizKoordinat, simdi: Date): { gun: string; an: Date; cikis: Date } | null {
    for (const t of [simdi, new Date(simdi.getTime() + GUN_MS)]) {
        for (const v of muhafizVakitleriniHesapla(koordinat, t)) {
            const aday = v.vakit === vakit && vakitTeslimAdaylari(matris, v, simdi).find((a) => a.uyari.sesliAnons);
            if (aday) return { gun: v.tarih, an: aday.zaman, cikis: v.cikis };
        }
    }
    return null;
}

/** Ayarlar'daki kutu kartı: bildirimden "Kıldım" anlatıldı ya da anlatılamıyor, işaret yine toplu. */
export function kutuOnerilirMi(g: Pick<KocOneriGirdisi, 'platform' | 'kilinanlar' | 'kildimIzleri' | 'ozelGundeMi' | 'hafiza'> & { bugun: string }): boolean {
    const gecmis: Gecmis = { sonGun: gunEkle(g.bugun, -1), kilinanlar: g.kilinanlar, ozelGundeMi: g.ozelGundeMi };
    if (g.platform === 'android') {
        const son = g.hafiza.gosterimler.kildimDugmesi?.slice(-1)[0];
        if (!son || son > gunEkle(g.bugun, -7)) return false;
    }
    return (
        !g.ozelGundeMi(g.bugun) &&
        !kaynakKullanildiMi(gecmis, g.kildimIzleri, ['widget']) &&
        topluIsaretlenenGunler(gecmis, g.kildimIzleri).length >= TOPLU_GUN_ESIGI
    );
}
