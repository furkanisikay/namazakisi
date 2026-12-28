/**
 * Native rekât sayacının planı — SAF. Android telefon ve saatte `ortak/rekat/RekatPlani.kt`,
 * iPhone'da `RekatPlani.swift` okur. Metinler planın İÇİNDEDİR: 78 dil için native kaynak yok.
 */
import { NamazAdi } from '../constants/UygulamaSabitleri';
import { cumaMi } from '../cami/vakitGirisleri';
import { bicim, metin, aktifRakamSistemi } from '../dil/aktifDil';
import { rakamlariCevir } from '../dil/rakam';
import type { KildimIzDefteri } from '../kildim/kildimIzi';
import type { VakitAdi } from '../types';
import { gunEkle } from '../utils/TarihYardimcisi';
import { aliskanligiBul, aliskanlikPenceresi, type Aliskanlik, type VakitAraligi } from './aliskanlik';
import type { RekatAyarlari } from './rekatAyarlari';

export type RekatVakti = Exclude<VakitAdi, 'gunes'>;
export const REKAT_VAKITLERI: readonly (readonly [RekatVakti, NamazAdi])[] = [
    ['imsak', NamazAdi.Sabah],
    ['ogle', NamazAdi.Ogle],
    ['ikindi', NamazAdi.Ikindi],
    ['aksam', NamazAdi.Aksam],
    ['yatsi', NamazAdi.Yatsi],
];

/** Uygulama hiç açılmasa da izleme bu kadar gün sürer; arka plan turu her gün ileri taşır. */
export const REKAT_PLAN_GUN = 7;

export interface RekatPenceresi {
    t: string;
    v: RekatVakti;
    b: number;
    s: number;
}

export interface RekatPlani {
    cihaz: RekatAyarlari['cihaz'];
    oto: boolean;
    sunnet: boolean;
    yanilinca: boolean;
    seferi: boolean;
    cuma: boolean;
    pencereler: RekatPenceresi[];
    /** Yerel rakamın sıfırı; Batı rakamında yazılmaz. */
    sifir?: string;
    m: Record<string, string>;
    vakit: Record<RekatVakti, string>;
}

/** iPhone kendiliğinden başlatamaz; alışılan saatte bu kimlikle hatırlatılır. */
export const REKAT_BILDIRIM_TIPI = 'rekat';
export const REKAT_HATIRLATMA_ONEKI = 'rekat_hatirlat_';
export const rekatHatirlatmaKimligi = (tarih: string, vakit: string): string => `${REKAT_HATIRLATMA_ONEKI}${tarih}_${vakit}`;

export interface RekatPlanGirdisi {
    ayarlar: RekatAyarlari;
    /** Kişi ikametinden uzakta görünüyor. */
    yolculukta: boolean;
    izler: KildimIzDefteri;
    bugun: string;
    aralik: (tarih: string, vakit: RekatVakti) => VakitAraligi | null;
    gunAtlanirMi: (tarih: string) => boolean;
}

/** Vakit başına alışkanlık; ekran da aynı kararı gösterir. Bilinmeyen vakit listede yoktur. */
export function aliskanliklar(g: Pick<RekatPlanGirdisi, 'izler' | 'bugun' | 'aralik'>): Partial<Record<RekatVakti, Aliskanlik>> {
    const sonuc: Partial<Record<RekatVakti, Aliskanlik>> = {};
    for (const [vakit, namaz] of REKAT_VAKITLERI) {
        const a = aliskanligiBul(g.izler, namaz, g.bugun, (t) => g.aralik(t, vakit));
        if (a) sonuc[vakit] = a;
    }
    return sonuc;
}

export function rekatPencereleri(g: RekatPlanGirdisi): RekatPenceresi[] {
    if (!g.ayarlar.oto) return [];
    const a = aliskanliklar(g);
    const sonuc: RekatPenceresi[] = [];
    // Dün: gece yarısından sonra süren yatsı düne aittir.
    for (let i = -1; i < REKAT_PLAN_GUN; i++) {
        const t = gunEkle(g.bugun, i);
        if (g.gunAtlanirMi(t)) continue;
        for (const [v] of REKAT_VAKITLERI) {
            // Cuma öğlesinde kişi hutbededir; izleme boşuna açık kalır.
            const al = v === 'ogle' && cumaMi(t) ? undefined : a[v];
            const aralik = al && g.aralik(t, v);
            const p = al && aralik && aliskanlikPenceresi(al, t, aralik);
            // Geçmiş pencereyi native eler; burada elense yük her vakitte değişip saate yeniden giderdi.
            if (p) sonuc.push({ t, v, b: p.giris, s: p.cikis });
        }
    }
    return sonuc;
}

export function rekatPlaniOlustur(g: RekatPlanGirdisi): RekatPlani {
    const { rekat: r, vakit, rehber, kaza } = metin();
    const { sayfa } = rehber;
    const kildim = vakit.eylem.kildim;
    const sifir = rakamlariCevir('0', aktifRakamSistemi());
    const { oto, cihaz, sunnet, yanilinca, cuma } = g.ayarlar;
    return {
        cihaz,
        oto,
        sunnet,
        yanilinca,
        seferi: g.yolculukta && g.ayarlar.seferi,
        cuma,
        pencereler: rekatPencereleri(g),
        ...(sifir === '0' ? {} : { sifir }),
        // Adlar Kotlin ve Swift'le sözleşmedir; `{n}` ve `{vakit}` native'de dolar.
        m: {
            baslik: r.baslik,
            say: r.say,
            cebe: r.cebe,
            bekliyor: r.bekliyor,
            tekbir: r.bekliyor,
            kilitlendi: r.kilit,
            sor: bicim(r.sor, { kildim }),
            rekat: sayfa.rekat,
            farz: sayfa.bolum.farz,
            sunnet: sayfa.bolum.sunnet,
            vitir: kaza.adlar.vitir,
            fazla: `{vakit}: ${sayfa.rekatSayi}`,
            yarim: `{vakit}: ${sayfa.rekatSayi}`,
            durdur: r.durdur,
            kildim,
        },
        vakit: {
            imsak: vakit.adlar.imsak,
            ogle: vakit.adlar.ogle,
            ikindi: vakit.adlar.ikindi,
            aksam: vakit.adlar.aksam,
            yatsi: vakit.adlar.yatsi,
        },
    };
}
