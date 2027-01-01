/**
 * Koçun bildirimle gelen önerileri — SAF karar. Sıra önceliktir; aynı anda tek öneri seçilir.
 *
 * Bütün adaylar önümüzdeki 24 saate bakar: uzak bir öneri beklerken yakındakinin yerini tutmaz.
 */
import { gununNafilePencereleri } from '../nafile/gunVakitleri';
import type { HatirlatmaIzDefteri, KildimIzDefteri } from '../kildim/kildimIzi';
import { geceSessizligiSusturuyorMu, type GeceSessizligi } from '../muhafiz/geceSessizligi';
import { adimKapaliMi, kanalAc, kanalKapat } from '../muhafiz/kanalKumesi';
import { girisZamanlamasiniSec } from '../muhafiz/girisZamanlamasi';
import { vaktinYonunuDegistir } from '../muhafiz/matrisIslemleri';
import type { MuhafizMatrisi, MuhafizVakti } from '../muhafiz/matrisTipleri';
import { muhafizVakitleriniHesapla, vakitTeslimAdaylari, type MuhafizKoordinat, type MuhafizVakitZamani } from '../muhafiz/muhafizTeslimPlani';
import { VARSAYILAN_PENCERE_YONU } from '../muhafiz/pencereTipleri';
import { gunEkle, ISOTarihiDateNesnesiNeCevir } from '../utils/TarihYardimcisi';
import { bitenRamazan } from '../samimiyet/ozelGunler';
import { KOD_NAMAZ } from '../sade/sadeGorunum';
import { ekAdim } from '../hatirlatma/adimDizisi';
import { varsayilanYatisAyarlari, YATIS_SAATLERI, yatisAyarlariniNormalize, type YatisAyarlari } from '../yatis/yatisAyarlari';
import { alisilanAn, aliskanligiBul, gunBasi, namazAni } from './aliskanlik';
import { isaretsizGunler, kaynakKullanildiMi, PENCERE_GUN, penceredekiGunler, topluIsaretlenenGunler, type Gecmis, type KilinanGunler } from './gecmis';
import { onerilebilirMi, type KocOneriHafizasi, type KocOneriId } from './oneriHafizasi';
import { sabahAlarmiOnerisi } from './sabahAlarmiOnerisi';
import { vakitAraligi } from './vakitAraligi';

const DK = 60_000;
const GUN_MS = 24 * 60 * DK;
const BES_DK = 5 * DK;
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
/** Hatırlatmalar geldiği hâlde bu kadar gün üst üste hiç işaret yoksa düzey indirmek önerilir. */
export const ISARETSIZ_GUN_ESIGI = 3;
export const TAM_GUN_ESIGI = 21;
/** Yatsının erken ve geç kılındığı geceler ancak ikisinden de bu kadar varsa karşılaştırılır. */
export const GECE_ESIGI = 5;
const GECE_PENCERESI = 30;
const SABAH_FARKI = 0.4;
const YARIM_SAAT = 30;
/** Yatsı hatırlatması eşikten bu kadar önce gelir. */
export const ERKEN_YATSI_ONCE_DK = 15;

/**
 * Erken yatsı önerisinin yatış ayarına uygulanışı. Kişinin kapalı duran kendi düzeni korunur:
 * saat değişir, yatağa en yakın adım `ERKEN_YATSI_ONCE_DK`'ya çekilir, kalanına dokunulmaz.
 */
export function yatsiyiErkeneAl(mevcut: YatisAyarlari, esikDk: number): Partial<YatisAyarlari> {
    const ortak = { aktif: true, saat: Math.floor(esikDk / 60) % 24, dakika: esikDk % 60, yatsiHatirlatmasi: true };
    const dokunulmamis =
        JSON.stringify(yatisAyarlariniNormalize({ ...mevcut, aktif: false })) ===
        JSON.stringify(yatisAyarlariniNormalize(varsayilanYatisAyarlari()));
    if (dokunulmamis) return { ...ortak, muhasebe: false, adimlar: [ekAdim(ERKEN_YATSI_ONCE_DK)] };
    const hazir = mevcut.adimlar.findIndex((a) => a.esikDk === ERKEN_YATSI_ONCE_DK);
    const hedef = hazir >= 0 ? hazir : mevcut.adimlar.length - 1;
    return {
        ...ortak,
        adimlar: mevcut.adimlar.map((a, i) =>
            i !== hedef
                ? a
                : { ...a, esikDk: ERKEN_YATSI_ONCE_DK, ...(adimKapaliMi(a.kanallar) ? { kanallar: { ...a.kanallar, bildirim: true } } : {}) }
        ),
    };
}

export interface KocOneriGirdisi {
    platform: 'android' | 'ios';
    koordinat: MuhafizKoordinat;
    simdi: Date;
    muhafiz: { aktif: boolean; yogunluk?: string; matris: MuhafizMatrisi } | null;
    /** iPhone'da izin reddedildiyse alarm önerilmez. */
    alarmVar: boolean;
    kuslukAcik: boolean;
    /** Yatmadan önceki yatsı hatırlatması açık mı? */
    yatisAcik: boolean;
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
    /** Pazar akşamı gelen önerilerde yoktur: vakit çoktan çıkmıştır. */
    vakitAni?: Date;
    /** Pencerenin yazacağı bilgi; bildirimin verisiyle taşınır. */
    ek?: KocOneriEki;
}

export interface KocOneriEki {
    /** `gunKisaliyor`: vaktin alışılan saatten önce çıktığı ilk günün çıkışı ve o alışılan saat (ms). */
    cikis?: number;
    alisilan?: number;
    /** `erkenYatsi`: erken sayılan saat (günün başından dk), o geceler ve sabahı işaretli olanlar; geç geceler. */
    esikDk?: number;
    gece?: number;
    sabah?: number;
    gecGece?: number;
    gecSabah?: number;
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

/** Bayramın son akşamı: Ramazan'da sabahı oturan, öncesinde oturmamış kişiye. */
function bayramSonrasi(b: Baglam): KocOnerisi | null {
    if (!b.alarmVar || !onerilebilirMi(b.hafiza, 'bayramSonrasi', gunEkle(b.gecmis.sonGun, 1))) return null;
    const oran = (sonGun: string, gunSayisi: number): number | null => {
        const gunler = penceredekiGunler({ ...b.gecmis, sonGun }, gunSayisi);
        return gunler.length < 10 ? null : gunler.filter((g) => b.kilinanlar[g]?.includes('imsak')).length / gunler.length;
    };
    const o = sabahAlarmiOnerisi(b, (aksam) => {
        const r = bitenRamazan(aksam);
        if (!r) return false;
        const ramazanda = oran(r.bitis, Math.round((gunBasi(r.bitis) - gunBasi(r.baslangic)) / GUN_MS) + 1);
        const once = oran(gunEkle(r.baslangic, -1), PENCERE_GUN);
        return ramazanda !== null && once !== null && ramazanda >= 0.8 && once <= 0.5;
    });
    return o && { id: 'bayramSonrasi', an: o.an, gun: o.aksam, vakit: 'imsak', vakitAni: o.imsak };
}

/** Pazar akşamı 20.30, hafta başlamadan. */
function pazarAksami(simdi: Date): Date | null {
    const an = new Date(simdi.getFullYear(), simdi.getMonth(), simdi.getDate(), 20, 30);
    return an.getDay() === 0 && an > simdi ? an : null;
}

/** Vakit, kişinin alıştığı saatten önce çıkmaya bu hafta başlıyor. */
function gunKisaliyor(b: Baglam): KocOnerisi | null {
    const an = pazarAksami(b.simdi);
    if (!b.muhafiz?.aktif || !an) return null;
    const bugun = gunEkle(b.gecmis.sonGun, 1);
    for (const vakit of ['ikindi', 'ogle'] as const) {
        const aralik = (gun: string) => vakitAraligi(b.koordinat, gun, vakit);
        const bugunku = aralik(bugun);
        const dunku = aralik(b.gecmis.sonGun);
        const a = !girisYonluMu(b.muhafiz.matris, vakit) && aliskanligiBul(b.kildimIzleri, KOD_NAMAZ[vakit], bugun, aralik);
        if (!a || a.tur !== 'saat' || !bugunku || !dunku || alisilanAn(a, b.gecmis.sonGun, 0) >= dunku.cikis) continue;
        // Altı gün: haftanın adı tek bir günü gösterir. Bugün başladıysa yarın da öyledir.
        for (let i = 1; i <= 6; i++) {
            const gun = gunEkle(bugun, i);
            const cikis = aralik(gun)?.cikis;
            const alisilan = alisilanAn(a, gun, 0);
            if (cikis && cikis <= alisilan) {
                return { id: 'gunKisaliyor', an, gun: bugun, vakit, ek: { cikis, alisilan: Math.ceil(alisilan / BES_DK) * BES_DK } };
            }
        }
    }
    return null;
}

/** Yatsıyı erken kıldığı gecelerin sabahı belirgin biçimde daha doluysa. */
function erkenYatsi(b: Baglam): KocOnerisi | null {
    if (b.yatisAcik) return null;
    const giris = siradakiGiris(b, 'yatsi');
    if (!giris) return null;
    const olculen = penceredekiGunler(b.gecmis, GECE_PENCERESI).flatMap((gun) => {
        const ertesi = gunEkle(gun, 1);
        const iz = b.kildimIzleri[gun]?.[KOD_NAMAZ.yatsi];
        const sabahlar = b.kilinanlar[ertesi] ?? [];
        const sabah = sabahlar.includes('imsak');
        // Hiç işaretlenmemiş gün "kalkmadı" demek değildir.
        if (!iz || ertesi > b.gecmis.sonGun || b.ozelGundeMi(ertesi) || (!sabah && sabahlar.length < 2)) return [];
        const an = namazAni(iz, vakitAraligi(b.koordinat, gun, 'yatsi'));
        return an === null ? [] : [{ dk: (an - gunBasi(gun)) / DK, sabah }];
    });
    if (olculen.length < 2 * GECE_ESIGI) return null;
    const ortanca = olculen.map((x) => x.dk).sort((x, y) => x - y)[Math.floor(olculen.length / 2)];
    // Ortancanın hemen üstündeki buçuk ya da tam saat: ortancaya yığılan geceler erken sayılır.
    const esikDk = (Math.floor(ortanca / YARIM_SAAT) + 1) * YARIM_SAAT;
    const erken = olculen.filter((x) => x.dk < esikDk);
    const gec = olculen.filter((x) => x.dk >= esikDk);
    const dolu = (d: typeof olculen) => d.filter((x) => x.sabah).length;
    if (erken.length < GECE_ESIGI || gec.length < GECE_ESIGI) return null;
    if (dolu(erken) / erken.length - dolu(gec) / gec.length < SABAH_FARKI) return null;
    // Hatırlatma saati ayarın sunduğu saatlerden olmalı ve o akşam vakit çoktan girmiş olmalı.
    if (!YATIS_SAATLERI.includes(Math.floor(esikDk / 60) % 24)) return null;
    if (gunBasi(giris.tarih) + (esikDk - ERKEN_YATSI_ONCE_DK) * DK <= giris.giris.getTime() + GIRISTEN_SONRA_MS) return null;
    return { ...vaktinde('erkenYatsi', giris), ek: { esikDk, gece: erken.length, sabah: dolu(erken), gecGece: gec.length, gecSabah: dolu(gec) } };
}

/**
 * Hiç işaretlemeyen kişiye en çok bildirim giden kişidir (düğme susturmaz). Kendi düzenini kurana
 * önerilmez. Pencereden eski bir hatırlatma izi aranır: yeni kurulumda boş kayıt "işaretlemedi" demek değildir.
 */
function hafifDuzey(b: Baglam): KocOnerisi | null {
    if (!b.muhafiz?.aktif || !['normal', 'yogun'].includes(b.muhafiz.yogunluk ?? '')) return null;
    const { sonGun } = b.gecmis;
    const ilkGun = gunEkle(sonGun, 1 - ISARETSIZ_GUN_ESIGI);
    for (let i = 0; i <= ISARETSIZ_GUN_ESIGI; i++) {
        const gun = gunEkle(sonGun, 1 - i);
        if (b.ozelGundeMi(gun) || b.kilinanlar[gun]?.length) return null;
    }
    if (!Object.keys(b.hatirlatmaIzleri).some((g) => g <= ilkGun)) return null;
    const giris = siradakiGiris(b, 'ogle');
    return giris ? vaktinde('hafifDuzey', giris) : null;
}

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
    const an = pazarAksami(b.simdi);
    if (!an) return null;
    const vakit = kacanlar(b, ['ogle', 'ikindi'], (gunler, v) => {
        if (girisYonluMu(m.matris, v)) return 0;
        const haftaSonu = gunler.filter(haftaSonuMu).length;
        const haftaIci = gunler.length - haftaSonu;
        return haftaIci >= HAFTA_ICI_ESIGI && haftaSonu <= HAFTA_SONU_TAVANI ? haftaIci : 0;
    });
    return vakit ? { id: 'erkenHatirlatma', an, gun: gunEkle(b.gecmis.sonGun, 1), vakit } : null;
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

const SIRA = [bayramSonrasi, hafifDuzey, sabah, gunKisaliyor, sesliOkuma, erkenHatirlatma, erkenYatsi, kildimDugmesi, kusluk];

/** Kaç günlük kayıt okunmalı: biten Ramazan, bayram ve öncesindeki iki hafta sığar. */
export const KOC_KAYIT_GUNU = 50;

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

/** Tek adımlı vakitte öne gelen hatırlatma bu arayla yinelenir: vaktin sonuna doğru sessizlik kalmaz. */
const TEK_ADIM_TEKRAR_DK = 90;

/**
 * Hatırlatmayı vaktin girişine alır. Taban tablo az adımlı vakitte SON adımlarını verir (`zamanlamayiUyarla`):
 * öneri "vakit girince" dediği için ilk adım tablonun ilk eşiğine çekilir. Kişinin kendi giriş ayarı varsa o döner.
 */
export function hatirlatmayiOneAl(matris: MuhafizMatrisi, vakit: MuhafizVakti, yogunluk: string): MuhafizMatrisi {
    if (girisYonluMu(matris, vakit)) return matris;
    const yeni = vaktinYonunuDegistir(matris[vakit], vakit, 'girisindenItibaren', [], yogunluk);
    if (matris[vakit].yonYedegi?.girisindenItibaren) return { ...matris, [vakit]: yeni };
    const tek = yeni.seviyeler.length === 1;
    const { esikDk } = girisZamanlamasiniSec(vakit, yogunluk).nazik;
    const seviyeler = yeni.seviyeler.map((s, i) => (i === 0 ? { ...s, esikDk, ...(tek && { siklik: { herDk: TEK_ADIM_TEKRAR_DK } }) } : s));
    return { ...matris, [vakit]: { ...yeni, seviyeler } };
}

/** Vaktin sıradaki girişinde hatırlatmalar ne zaman gelir? */
export function siradakiPlan(matris: MuhafizMatrisi, vakit: MuhafizVakti, koordinat: MuhafizKoordinat, simdi: Date): { ilk: Date; son: Date; sayi: number } | null {
    for (const t of [simdi, new Date(simdi.getTime() + GUN_MS)]) {
        const v = muhafizVakitleriniHesapla(koordinat, t).find((x) => x.vakit === vakit && x.giris > simdi);
        const adaylar = v ? vakitTeslimAdaylari(matris, v, simdi) : [];
        if (adaylar.length > 0) return { ilk: adaylar[0].zaman, son: adaylar[adaylar.length - 1].zaman, sayi: adaylar.length };
    }
    return null;
}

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
