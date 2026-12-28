/** Rekât sayma seçimleri — SAF. Cihaza özgüdür (algılayıcı, eşli saat), yedeğe girmez. */
export interface RekatAyarlari {
    /** Kişinin alıştığı saatte kendiliğinden izleme (iPhone'da hatırlatma). */
    oto: boolean;
    /** Kendiliğinden izlemeyi hangi cihaz yapsın; elle başlatma ikisinde de vardır. */
    cihaz: 'telefon' | 'saat';
    /** Kişi farzla birlikte sünnetleri de cebinde telefonla kılıyor. */
    sunnet: boolean;
    /** Her rekâtta titremek yerine yalnız fazla kılınınca titre. */
    yanilinca: boolean;
    /** Cuma günü öğle vaktinde cuma namazı (2) mı, öğle (4) mi kılınıyor? */
    cuma: boolean;
    /** Uzakta görünürken farzları kısaltarak kılıyor (yalnız yolculukta okunur). */
    seferi: boolean;
}

export const VARSAYILAN_REKAT_AYARLARI: RekatAyarlari = {
    oto: false,
    cihaz: 'telefon',
    sunnet: false,
    yanilinca: false,
    cuma: true,
    seferi: true,
};

/** Bozuk/eksik alan varsayılana düşer (asla fırlatmaz). */
export function rekatAyarlariniNormalize(ham: unknown): RekatAyarlari {
    const o = ham && typeof ham === 'object' ? (ham as Record<string, unknown>) : {};
    const v = VARSAYILAN_REKAT_AYARLARI;
    const b = (a: 'oto' | 'sunnet' | 'yanilinca' | 'cuma' | 'seferi') => (typeof o[a] === 'boolean' ? (o[a] as boolean) : v[a]);
    return {
        oto: b('oto'),
        cihaz: o.cihaz === 'saat' ? 'saat' : 'telefon',
        sunnet: b('sunnet'),
        yanilinca: b('yanilinca'),
        cuma: b('cuma'),
        seferi: b('seferi'),
    };
}
