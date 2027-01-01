import type { VakitAdi } from '../types';

export type RekatVakti = Exclude<VakitAdi, 'gunes'>;
/** Farzın dışında sayılabilen namazlar; sabah ve ikindinin tek sünneti `ilk`, akşamınki `son`. */
export type EkNamaz = 'ilk' | 'son' | 'vitir';
export type TitresimGucu = 'hafif' | 'orta' | 'guclu';

/** Vaktin kendine özgü seçimleri. Yalnız dokunulan alan yazılır; olmayan alan ilk ekranı izler. */
export interface VakitRekatAyari {
    yanilinca?: boolean;
    oto?: boolean;
    /** Vakit girdikten kaç dakika sonra; yoksa öğrenilen saat. */
    dk?: number;
    ek?: Partial<Record<EkNamaz, boolean>>;
}

/** Rekât sayma seçimleri — SAF. Cihaza özgüdür (algılayıcı, eşli saat), yedeğe girmez. */
export interface RekatAyarlari {
    /** Kişinin alıştığı saatte kendiliğinden izleme (iPhone'da hatırlatma). */
    oto: boolean;
    /** `oto` açıkken neyle başlasın: alıştığı saat ve/veya camide olduğunu Camideyim'in anlaması (yalnız Android). */
    alisilan: boolean;
    cami: boolean;
    /** Kendiliğinden izlemeyi hangi cihaz yapsın; elle başlatma ikisinde de vardır. */
    cihaz: 'telefon' | 'saat';
    /** Kişi farzla birlikte sünnetleri de cebinde telefonla kılıyor. */
    sunnet: boolean;
    /** Her rekâtta titremek yerine yalnız fazla kılınınca titre. */
    yanilinca: boolean;
    guc: TitresimGucu;
    /** Tam sayılan namaz da işaretlenmez, kişiye sorulur. */
    sor: boolean;
    /** Cuma günü öğle vaktinde cuma namazı (2) mı, öğle (4) mi kılınıyor? */
    cuma: boolean;
    /** Uzakta görünürken farzları kısaltarak kılıyor (yalnız yolculukta okunur). */
    seferi: boolean;
    vakitler: Partial<Record<RekatVakti, VakitRekatAyari>>;
}

export const VARSAYILAN_REKAT_AYARLARI: RekatAyarlari = {
    oto: false,
    alisilan: true,
    cami: false,
    cihaz: 'telefon',
    sunnet: false,
    yanilinca: false,
    guc: 'orta',
    sor: false,
    cuma: true,
    seferi: true,
    vakitler: {},
};

/** Vaktin kılınış sırası; `farz` hep sayılır. */
export const VAKIT_NAMAZLARI: Record<RekatVakti, readonly (readonly [EkNamaz | 'farz', number])[]> = {
    imsak: [['ilk', 2], ['farz', 2]],
    ogle: [['ilk', 4], ['farz', 4], ['son', 2]],
    ikindi: [['ilk', 4], ['farz', 4]],
    aksam: [['farz', 3], ['son', 2]],
    yatsi: [['ilk', 4], ['farz', 4], ['son', 2], ['vitir', 3]],
};
const VAKITLER = Object.keys(VAKIT_NAMAZLARI) as RekatVakti[];
export const VARSAYILAN_OTO_DK = 20;

const nesne = (h: unknown): Record<string, unknown> => (h && typeof h === 'object' ? (h as Record<string, unknown>) : {});

/** Bozuk/eksik alan varsayılana düşer (asla fırlatmaz). */
export function rekatAyarlariniNormalize(ham: unknown): RekatAyarlari {
    const o = nesne(ham);
    const v = VARSAYILAN_REKAT_AYARLARI;
    const b = (a: 'oto' | 'alisilan' | 'cami' | 'sunnet' | 'yanilinca' | 'sor' | 'cuma' | 'seferi') => (typeof o[a] === 'boolean' ? (o[a] as boolean) : v[a]);
    const a: RekatAyarlari = {
        oto: b('oto'),
        alisilan: b('alisilan'),
        cami: b('cami'),
        cihaz: o.cihaz === 'saat' ? 'saat' : 'telefon',
        sunnet: b('sunnet'),
        yanilinca: b('yanilinca'),
        guc: o.guc === 'hafif' || o.guc === 'guclu' ? o.guc : 'orta',
        sor: b('sor'),
        cuma: b('cuma'),
        seferi: b('seferi'),
        vakitler: {},
    };
    for (const vakit of VAKITLER) {
        const h = nesne(nesne(o.vakitler)[vakit]);
        const s: VakitRekatAyari = {};
        if (typeof h.yanilinca === 'boolean') s.yanilinca = h.yanilinca;
        if (typeof h.oto === 'boolean') s.oto = h.oto;
        if (typeof h.dk === 'number' && Number.isFinite(h.dk)) s.dk = Math.min(720, Math.max(0, Math.round(h.dk)));
        const ek = VAKIT_NAMAZLARI[vakit].flatMap(([ad]) => {
            const d = ad === 'farz' ? undefined : nesne(h.ek)[ad];
            return typeof d === 'boolean' ? [[ad, d] as const] : [];
        });
        if (ek.length) s.ek = Object.fromEntries(ek);
        if (Object.keys(s).length) a.vakitler[vakit] = s;
    }
    return a;
}

export interface EtkinVakitAyari {
    yanilinca: boolean;
    oto: boolean;
    /** Camideyken kendiliğinden başlar. */
    camide: boolean;
    /** Elle seçilmişse; yoksa öğrenilen saat, o da yoksa `VARSAYILAN_OTO_DK`. */
    dk: number | undefined;
    sayilir: (ad: EkNamaz | 'farz') => boolean;
}

/** Vakitte geçerli olan seçimler. @param ogrenildi alıştığı saat biliniyor mu */
export function etkinVakitAyari(a: RekatAyarlari, vakit: RekatVakti, ogrenildi: boolean): EtkinVakitAyari {
    const s = a.vakitler[vakit] ?? {};
    return {
        yanilinca: s.yanilinca ?? a.yanilinca,
        oto: s.oto ?? (a.oto && a.alisilan && ogrenildi),
        camide: a.oto && a.cami && s.oto !== false,
        dk: s.dk ?? (ogrenildi ? undefined : VARSAYILAN_OTO_DK),
        sayilir: (ad) => ad === 'farz' || (s.ek?.[ad] ?? a.sunnet),
    };
}

/** Vaktin ilk ekrandan ayrılan seçimleri; ayrılan yoksa `undefined`. */
export function vakitFarki(a: RekatAyarlari, vakit: RekatVakti): VakitRekatAyari | undefined {
    const { yanilinca, oto, ek, ...kalan } = a.vakitler[vakit] ?? {};
    const f: VakitRekatAyari = kalan;
    if (yanilinca !== undefined && yanilinca !== a.yanilinca) f.yanilinca = yanilinca;
    // Açık `oto` ilk ekranla aynı görünse de ayrıdır: genel anahtar yalnız öğrenilmiş vakitte başlatır.
    if (oto || (oto === false && a.oto)) f.oto = oto;
    const e = Object.entries(ek ?? {}).filter(([, d]) => d !== a.sunnet);
    if (e.length) f.ek = Object.fromEntries(e);
    return Object.keys(f).length ? f : undefined;
}

/**
 * Vaktin seçimini değiştirir; `null` vakti yeniden ilk ekrana bağlar. Dokunulan alan ilk ekranla
 * eşitlenirse silinir. İlk ekran değişince silinmez: kişi geri dönünce vaktin seçimi yerinde durur.
 */
export function vakitAyariniDegistir(a: RekatAyarlari, vakit: RekatVakti, d: VakitRekatAyari | null): RekatAyarlari['vakitler'] {
    const { [vakit]: eski, ...kalan } = a.vakitler;
    if (!d) return kalan;
    const yeni: VakitRekatAyari = { ...eski, ...d, ...(d.ek && { ek: { ...eski?.ek, ...d.ek } }) };
    if (d.yanilinca === a.yanilinca) delete yeni.yanilinca;
    if (d.oto === false && !a.oto) delete yeni.oto;
    for (const ad of Object.keys(d.ek ?? {}) as EkNamaz[]) if (d.ek?.[ad] === a.sunnet) delete yeni.ek?.[ad];
    return { ...kalan, [vakit]: yeni };
}
