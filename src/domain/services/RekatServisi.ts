/**
 * Rekât sayma — planı hazırlar ve native sayaca verir. Sayma, titreşim ve "Kıldım" NATIVE'dedir
 * (Android `rekat/RekatTelefon.kt`, iPhone `RekatTelefon.swift`): JS uyurken de çalışır.
 *
 * Store'a bağımlı değildir (arka planda Redux yok). Saat aynı planı kendi yüküyle alır
 * (`WearSenkronServisi` → `wearYuku.rekat`).
 */
import { DeviceEventEmitter, NativeModules, Platform } from 'react-native';
import { LocalRekatAyarlariServisi } from '../../data/local/LocalRekatAyarlariServisi';
import { hatirlatmaKurulabilirMi } from '../../data/local/LocalCihazRoluServisi';
import { LocalSeferilikServisi } from '../../data/local/LocalSeferilikServisi';
import { kildimIzleriniOku } from '../../data/local/LocalKildimIziServisi';
import { ozelGunSuzgeciniOku } from '../../data/local/LocalOzelGunOkuyucu';
import { gunVakitleriniHesapla, koordinatGecerliMi, type NafileKoordinat } from '../../core/nafile/gunVakitleri';
import {
    aliskanliklar,
    REKAT_BILDIRIM_TIPI,
    REKAT_HATIRLATMA_ONEKI,
    REKAT_VAKITLERI,
    rekatHatirlatmaKimligi,
    rekatPlaniOlustur,
    type RekatPlani,
    type RekatPlanGirdisi,
    type RekatVakti,
} from '../../core/rekat/rekatPlani';
import type { RekatAyarlari, TitresimGucu } from '../../core/rekat/rekatAyarlari';
import type { VakitAraligi } from '../../core/koc/aliskanlik';
import { aliskanlikDakikasi } from '../../core/rekat/aliskanlik';
import { seferilikDurumunuHesapla } from '../../core/seferilik/seferilikKarari';
import { bugunuAl, gunEkle } from '../../core/utils/TarihYardimcisi';
import { Logger } from '../../core/utils/Logger';

/** Süren sayımın ekrana yansıyan hâli. */
export interface RekatDurumu {
    otomatik: boolean;
    tarih: string;
    vakit: RekatVakti;
    /** Namaza duruldu mu; değilse beklemede. */
    sayiyor: boolean;
    rekat: number;
    beklenen: number;
    farz: boolean;
}

/** Eksik ya da fazla sayılan (kişi istediyse her) namazın sorusu. */
export interface RekatSorusu {
    rekat: number;
    /** Sayım tamdı. */
    tam?: boolean;
    tarih: string;
    vakit: RekatVakti;
}

export interface RekatYuku {
    durum: RekatDurumu | null;
    soru: RekatSorusu | null;
    /** Az önce sayılıp işaretlenen vakit: sayfa sonucu gösterir. */
    kabul?: { tarih: string; vakit: RekatVakti; /** Farzın rekât sayısı. */ rekat: number };
}

interface AndroidKoprusu {
    yetenek(): Promise<{ sayar: boolean; yakinlik: boolean }>;
    planYaz(json: string): Promise<void>;
    basla(): Promise<boolean>;
    durdur(): Promise<void>;
    durum(): Promise<unknown>;
    /** Soruyu ve son sonucu kaldırır. */
    soruyuKapat(): Promise<void>;
    /** Seçilen titreşimi bir kez hissettirir. */
    dene(titresim: number, guc: TitresimGucu): Promise<void>;
}

interface RekatKoprusu extends Omit<AndroidKoprusu, 'durum'> {
    durum(): Promise<RekatYuku>;
    dinle(fn: (y: RekatYuku) => void): { remove(): void };
}

const yukle = (y: unknown): RekatYuku => {
    const o = (y ?? {}) as Partial<RekatYuku>;
    return { durum: o.durum ?? null, soru: o.soru ?? null, ...(o.kabul && { kabul: o.kabul }) };
};

const kopru = (): RekatKoprusu | null => (Platform.OS === 'android' ? androidKoprusu() : iosKoprusu());

function androidKoprusu(): RekatKoprusu | null {
    const m = NativeModules.RekatSayimi as AndroidKoprusu | undefined;
    if (!m) return null;
    return {
        yetenek: () => m.yetenek(),
        planYaz: (json) => m.planYaz(json),
        basla: () => m.basla(),
        durdur: () => m.durdur(),
        durum: async () => yukle(await m.durum()),
        dinle: (fn) => DeviceEventEmitter.addListener('RekatDurumu', (y: unknown) => fn(yukle(y))),
        soruyuKapat: () => m.soruyuKapat(),
        dene: (n, guc) => m.dene(n, guc),
    };
}

function iosKoprusu(): RekatKoprusu | null {
    try {
        const { iosRekat } =
            require('../../../modules/expo-siri-kisayollari/src') as typeof import('../../../modules/expo-siri-kisayollari/src');
        const m = iosRekat();
        if (!m) return null;
        return {
            yetenek: () => m.rekatYetenek(),
            planYaz: (json) => m.rekatPlanYaz(json),
            basla: () => m.rekatBasla(),
            durdur: () => m.rekatDurdur(),
            durum: async () => yukle(await m.rekatDurum()),
            dinle: (fn) => m.addListener('onRekat', (y) => fn(yukle(y))),
            soruyuKapat: () => m.rekatSoruyuKapat(),
            dene: (n, guc) => m.rekatDene(n, guc),
        };
    } catch {
        return null;
    }
}

/** Aynı gün planda beş vakit için yinelenir; adhan hesabı güne bir kez yapılır. */
function aralikOkuyucu(k: NafileKoordinat): RekatPlanGirdisi['aralik'] {
    const gunler = new Map<string, ReturnType<typeof gunVakitleriniHesapla>>();
    const gun = (t: string) => {
        const v = gunler.get(t) ?? gunVakitleriniHesapla(k, t);
        gunler.set(t, v);
        return v;
    };
    return (tarih, vakit): VakitAraligi | null => {
        const g = gun(tarih);
        const bitis = {
            imsak: () => g.gunes,
            ogle: () => g.ikindi,
            ikindi: () => g.aksam,
            aksam: () => g.yatsi,
            yatsi: () => gun(gunEkle(tarih, 1)).imsak,
        }[vakit]();
        const [giris, cikis] = [g[vakit].getTime(), bitis.getTime()];
        // Kutup günlerinde vakit hesaplanamayabilir.
        return cikis > giris ? { giris, cikis } : null;
    };
}

/** Bilekte sayma bu iOS derlemesinde var mı? (`plugins/withRekatDenemesi.js` bayrağı) */
export function appleWatchSayarMi(): boolean {
    try {
        const { default: C } = require('expo-constants') as typeof import('expo-constants');
        return C?.expoConfig?.extra?.rekatDenemesi === true;
    } catch {
        return false;
    }
}

export async function yolculuktaMi(k: NafileKoordinat): Promise<boolean> {
    const [ayarlar, hafiza] = await Promise.all([LocalSeferilikServisi.ayarlariOku(), LocalSeferilikServisi.hafizaOku()]);
    return seferilikDurumunuHesapla({ ayarlar, hafiza, konum: k }).yolculukta;
}

/** Plan; konum yoksa ya da okunamadıysa null (ASLA reddetmez). */
export async function rekatPlaniniHazirla(k: NafileKoordinat | null | undefined): Promise<RekatPlani | null> {
    if (!koordinatGecerliMi(k)) return null;
    try {
        const [ayarlar, izler, gunAtlanirMi, yolculukta] = await Promise.all([
            LocalRekatAyarlariServisi.oku(),
            kildimIzleriniOku(),
            ozelGunSuzgeciniOku(),
            yolculuktaMi(k),
        ]);
        return rekatPlaniOlustur({ ayarlar, izler, gunAtlanirMi, yolculukta, bugun: bugunuAl(), aralik: aralikOkuyucu(k) });
    } catch (e) {
        Logger.warn('RekatServisi', 'Rekat plani hazirlanamadi', e);
        return null;
    }
}

/** Bekleyen bildirim sınırı (64) muhafızındır; tur her açılışta ve vakitte yinelenir. */
const HATIRLATMA_SAYISI = 3;

/** iPhone: alışılan (ya da seçilen) saatte "Rekât say" hatırlatması; dokununca sayma başlar. */
async function hatirlatmalariKur(plan: RekatPlani): Promise<void> {
    const N = require('expo-notifications') as typeof import('expo-notifications');
    const eski = (await N.getAllScheduledNotificationsAsync()).map((b) => b.identifier).filter((id) => id.startsWith(REKAT_HATIRLATMA_ONEKI));
    await Promise.all(eski.map((id) => N.cancelScheduledNotificationAsync(id)));
    if (!plan.pencereler.length || !(await hatirlatmaKurulabilirMi())) return;
    const { yakinKilinanlariOku } = require('./TakvimCakismaServisi') as typeof import('./TakvimCakismaServisi');
    const kilinan = await yakinKilinanlariOku();
    const siradaki = plan.pencereler
        .filter((p) => p.o > Date.now() && !kilinan[p.t]?.includes(p.v))
        .sort((a, b) => a.o - b.o)
        .slice(0, HATIRLATMA_SAYISI);
    for (const p of siradaki) {
        await N.scheduleNotificationAsync({
            identifier: rekatHatirlatmaKimligi(p.t, p.v),
            content: { title: `${plan.m.say}: ${plan.vakit[p.v]}`, body: plan.m.cebe, sound: true, data: { tip: REKAT_BILDIRIM_TIPI } },
            trigger: { type: N.SchedulableTriggerInputTypes.DATE, date: p.o },
        });
    }
}

/** Planı bu telefonun sayacına yazar (ASLA reddetmez). */
export async function rekatPlaniniTazele(k: NafileKoordinat | null | undefined): Promise<void> {
    try {
        const m = kopru();
        const plan = m && (await rekatPlaniniHazirla(k));
        if (!m || !plan) return;
        await m.planYaz(JSON.stringify(plan));
        if (Platform.OS === 'ios') await hatirlatmalariKur(plan);
    } catch (e) {
        Logger.warn('RekatServisi', 'Rekat plani yazilamadi', e);
    }
}

/** Vaktin bugünkü başlangıcı ve öğrenilen kılma dakikası. */
export interface VakitSaati {
    /** Bugün vakit girişi (epoch ms). */
    giris: number;
    /** Vaktin süresi (dk). */
    sureDk: number;
    /** Alıştığı saat, girişten kaç dakika sonra; bilinmiyorsa yok. */
    ogrenilenDk?: number;
}

/** Ekran: vakitler bugün kaçta giriyor, kişi hangisinde ne zaman kılıyor. */
export async function vakitSaatleri(k: NafileKoordinat): Promise<Partial<Record<RekatVakti, VakitSaati>>> {
    const [izler, bugun, aralik] = [await kildimIzleriniOku(), bugunuAl(), aralikOkuyucu(k)];
    const bilinen = aliskanliklar({ izler, bugun, aralik });
    return Object.fromEntries(
        REKAT_VAKITLERI.flatMap(([v]) => {
            const a = aralik(bugun, v);
            if (!a) return [];
            const p = bilinen[v];
            const saat: VakitSaati = { giris: a.giris, sureDk: Math.floor((a.cikis - a.giris) / 60_000) };
            return [[v, p ? { ...saat, ogrenilenDk: aliskanlikDakikasi(p, bugun, a.giris) } : saat]];
        })
    );
}

/** Seçimi kaydeder, planı telefona ve saate yeniden verir. */
export async function rekatAyariniDegistir(degisim: Partial<RekatAyarlari>, k: NafileKoordinat): Promise<RekatAyarlari> {
    const yeni = await LocalRekatAyarlariServisi.guncelle(degisim);
    await rekatPlaniniTazele(k);
    const { WearSenkronServisi } = require('./WearSenkronServisi') as typeof import('./WearSenkronServisi');
    void WearSenkronServisi.getInstance().gonder();
    return yeni;
}

/** Native `RekatOturumu.FAZLA`. */
export const FAZLA_REKAT = -2;

export const RekatSayaci = {
    yetenek: async (): Promise<{ sayar: boolean; yakinlik: boolean }> => (await kopru()?.yetenek()) ?? { sayar: false, yakinlik: false },
    /** `false`: kılınacak vakit yok ya da konum seçilmemiş. */
    basla: async (k: NafileKoordinat): Promise<boolean> => {
        await rekatPlaniniTazele(k);
        return (await kopru()?.basla()) ?? false;
    },
    durdur: async (): Promise<void> => kopru()?.durdur(),
    durum: async (): Promise<RekatYuku> => (await kopru()?.durum()) ?? { durum: null, soru: null },
    soruyuKapat: async (): Promise<void> => kopru()?.soruyuKapat(),
    /** @param titresim rekât sayısı; `FAZLA_REKAT` üç uzun titrer. */
    dene: async (titresim: number, guc: TitresimGucu): Promise<void> => kopru()?.dene(titresim, guc),
    dinle: (fn: (y: RekatYuku) => void): (() => void) => {
        const a = kopru()?.dinle(fn);
        return () => a?.remove();
    },
};
