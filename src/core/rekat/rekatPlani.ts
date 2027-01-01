/**
 * Native rekât sayacının planı — SAF. Android telefon ve saatte `ortak/rekat/RekatPlani.kt`,
 * iPhone'da `RekatPlani.swift` okur. Metinler planın İÇİNDEDİR: 78 dil için native kaynak yok.
 */
import { NamazAdi } from '../constants/UygulamaSabitleri';
import { cumaMi } from '../cami/vakitGirisleri';
import { bicim, metin, aktifRakamSistemi } from '../dil/aktifDil';
import { rakamlariCevir } from '../dil/rakam';
import type { KildimIzDefteri } from '../kildim/kildimIzi';
import { gunEkle } from '../utils/TarihYardimcisi';
import { aliskanligiBul, type Aliskanlik, type VakitAraligi } from '../koc/aliskanlik';
import { aliskanlikDakikasi, aliskanlikPenceresi } from './aliskanlik';
import { etkinVakitAyari, VAKIT_NAMAZLARI, type RekatAyarlari, type RekatVakti } from './rekatAyarlari';

export type { RekatVakti } from './rekatAyarlari';
export const REKAT_VAKITLERI: readonly (readonly [RekatVakti, NamazAdi])[] = [
    ['imsak', NamazAdi.Sabah],
    ['ogle', NamazAdi.Ogle],
    ['ikindi', NamazAdi.Ikindi],
    ['aksam', NamazAdi.Aksam],
    ['yatsi', NamazAdi.Yatsi],
];

/** Uygulama hiç açılmasa da izleme bu kadar gün sürer; arka plan turu her gün ileri taşır. */
export const REKAT_PLAN_GUN = 7;

/** Saati kişi seçtiyse pencere bu kadar önce açılır, bu kadar sonra kapanır. */
const SECILEN_SAAT_YARI_DK = 15;

export interface RekatPenceresi {
    t: string;
    v: RekatVakti;
    b: number;
    s: number;
    /** Kişinin saati: iPhone bu anda hatırlatır, ekran bunu yazar. */
    o: number;
}

/** Bir vakitte sayılacaklar: kılınış sırasıyla rekâtlar, farz artı, öbürleri eksi (`[-4, 4, -2]`). */
export interface RekatVakitPlani {
    b: number[];
    /** Cuma günü `b` yerine geçer (yalnız öğlede). */
    c?: number[];
    /** Yalnız fazla rekâtta titrer. */
    y?: true;
    /** Kişi bu vakitte kendiliğinden başlamayı kapattı. */
    k?: true;
    /** Yolcu imama uyunca farzı tam kılar. */
    i?: number;
}

export interface RekatPlani {
    cihaz: RekatAyarlari['cihaz'];
    guc: RekatAyarlari['guc'];
    /** Tam sayılan namaz da sorulur. */
    sor: boolean;
    /** Kendiliğinden başlama; hiçbiri yoksa kapalıdır. */
    pencereler: RekatPenceresi[];
    /** Camideyken kendiliğinden başlar; eklenen yerin kendi seçimi bundan önce gelir. */
    cami?: true;
    v: Record<RekatVakti, RekatVakitPlani>;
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
    const { ayarlar } = g;
    if (!ayarlar.oto && !Object.values(ayarlar.vakitler).some((v) => v?.oto)) return [];
    const bilinen = aliskanliklar(g);
    const a: typeof bilinen = {};
    for (const [v] of REKAT_VAKITLERI) {
        const e = etkinVakitAyari(ayarlar, v, !!bilinen[v]);
        if (e.oto) a[v] = e.dk === undefined ? bilinen[v] : { tur: 'giris', ortancaDk: e.dk, yariDk: SECILEN_SAAT_YARI_DK };
    }
    const sonuc: RekatPenceresi[] = [];
    // Dün: gece yarısından sonra süren yatsı düne aittir.
    for (let i = -1; i < REKAT_PLAN_GUN; i++) {
        const t = gunEkle(g.bugun, i);
        if (g.gunAtlanirMi(t)) continue;
        for (const [v] of REKAT_VAKITLERI) {
            // Cuma namazında kişi hutbededir; izleme boşuna açık kalır.
            const al = v === 'ogle' && ayarlar.cuma && cumaMi(t) ? undefined : a[v];
            const aralik = al && g.aralik(t, v);
            const p = al && aralik && aliskanlikPenceresi(al, t, aralik);
            // Geçmiş pencereyi native eler; burada elense yük her vakitte değişip saate yeniden giderdi.
            if (p) sonuc.push({ t, v, b: p.giris, s: p.cikis, o: aralik.giris + aliskanlikDakikasi(al, t, aralik.giris) * 60_000 });
        }
    }
    return sonuc;
}

/** Yolcu dört rekâtlı farzı iki kılar; sünnetler o hâlde sayılmaz. */
function vakitPlani(a: RekatAyarlari, vakit: RekatVakti, seferi: boolean): RekatVakitPlani {
    const e = etkinVakitAyari(a, vakit, false);
    const sirala = (cuma: boolean) =>
        VAKIT_NAMAZLARI[vakit]
            .filter(([ad]) => (seferi ? ad === 'farz' : e.sayilir(ad)))
            .map(([ad, n]) => (ad === 'farz' ? ((cuma || seferi) && n === 4 ? 2 : n) : -(cuma ? 4 : n)));
    const tam = VAKIT_NAMAZLARI[vakit].find(([ad]) => ad === 'farz')![1];
    return {
        b: sirala(false),
        ...(vakit === 'ogle' && a.cuma && { c: sirala(true) }),
        ...(e.yanilinca && { y: true as const }),
        ...(a.vakitler[vakit]?.oto === false && { k: true as const }),
        ...(seferi && tam === 4 && { i: tam }),
    };
}

export function rekatPlaniOlustur(g: RekatPlanGirdisi): RekatPlani {
    const { rekat: r, vakit, rehber, kaza, genel } = metin();
    const { sayfa } = rehber;
    const kildim = vakit.eylem.kildim;
    const sifir = rakamlariCevir('0', aktifRakamSistemi());
    const { cihaz, guc, sor } = g.ayarlar;
    const seferi = g.yolculukta && g.ayarlar.seferi;
    return {
        cihaz,
        guc,
        sor,
        pencereler: rekatPencereleri(g),
        ...(g.ayarlar.oto && g.ayarlar.cami && { cami: true as const }),
        v: Object.fromEntries(REKAT_VAKITLERI.map(([v]) => [v, vakitPlani(g.ayarlar, v, seferi)])) as RekatPlani['v'],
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
            sorTamam: bicim(r.sorTamam, { kildim }),
            rekat: sayfa.rekat,
            farz: sayfa.bolum.farz,
            sunnet: sayfa.bolum.sunnet,
            vitir: kaza.adlar.vitir,
            soru: `{vakit}: ${sayfa.rekatSayi}`,
            durdur: r.durdur,
            kildim,
            camiBekler: r.camiBekler,
            camiKapat: r.camiKapat,
            camiEksik: bicim(r.camiEksik, { rekat: sayfa.rekatSayi }),
            camiFarz: bicim(r.camiFarz, { rekat: sayfa.rekatSayi }),
            camiCuma: `${sayfa.namaz.cuma}: ${bicim(sayfa.rekatSayi, { n: 2 })}`,
            geriAl: genel.ortak.geriAl,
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
