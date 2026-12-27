type TersKodlama = {
    city?: string | null;
    district?: string | null;
    subregion?: string | null;
    region?: string | null;
    isoCountryCode?: string | null;
};

/**
 * Ters kodlama cevabından gösterilecek il ve ilçe. Sistemin `district` alanı Türkiye'de MAHALLEDİR
 * (Erzurum'da "Muratpaşa"); ilçe `subregion`'dadır, `region` ildir. Öbür ülkelerde sıra aynı kalır.
 */
export function yerAdi(a: TersKodlama): { il: string; ilce: string } {
    if (a.isoCountryCode !== 'TR') return { il: a.city || a.region || '', ilce: a.district || a.subregion || '' };
    const il = a.region || a.city || '';
    return { il, ilce: [a.subregion, a.city, a.district].find((ad) => ad && ad !== il) || '' };
}
