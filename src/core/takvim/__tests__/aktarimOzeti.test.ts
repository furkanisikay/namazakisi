import { aktifHesapAyariniKur, aktifHesapSifirla } from '../../vakit/aktifHesap';
import { aktarimOzeti, bekleyenDegisiklikVarMi, ozettekiTakvim, type AktarimAyarlari } from '../aktarimOzeti';

const vakit = (aktif: boolean) => ({ aktif, sureDakika: 15, baslangicTipi: 'vakit_girisi', dakika: 5 });
const ayar = (degisik: Partial<AktarimAyarlari> = {}): AktarimAyarlari => ({
    takvimId: 'k1',
    kaciGunIlerisi: 7,
    vakitAyarlari: { imsak: vakit(true), ogle: vakit(false) },
    ...degisik,
});

describe('aktarimOzeti / bekleyenDegisiklikVarMi', () => {
    it('hiç aktarılmadıysa bant yok', () => {
        expect(bekleyenDegisiklikVarMi(null, ayar())).toBe(false);
    });

    it('aynı ayar → bekleyen yok; anahtar sırası özeti değiştirmez', () => {
        const ozet = aktarimOzeti(ayar());
        expect(bekleyenDegisiklikVarMi(ozet, ayar({ vakitAyarlari: { ogle: vakit(false), imsak: vakit(true) } }))).toBe(false);
    });

    it('konum değişince bekleyen var; ~1 km altı titreme bant çıkarmaz', () => {
        const ist = { lat: 41.0082, lng: 28.9784 };
        const ozet = aktarimOzeti(ayar(), ist);
        expect(bekleyenDegisiklikVarMi(ozet, ayar(), { lat: 41.0083, lng: 28.9786 })).toBe(false);
        expect(bekleyenDegisiklikVarMi(ozet, ayar(), { lat: 39.9334, lng: 32.8597 })).toBe(true);
    });

    it.each([
        ['yöntem', { profil: 'mwl' }],
        ['ikindi hesabı', { profil: 'diyanet', ikindi: 'sani' }],
        ['dakika düzeltmesi', { profil: 'diyanet', ofsetler: { ogle: 2 } }],
    ])('hesap ayarı (%s) değişince bekleyen var', (_ad, hesap) => {
        const ozet = aktarimOzeti(ayar());
        aktifHesapAyariniKur(hesap);
        expect(bekleyenDegisiklikVarMi(ozet, ayar())).toBe(true);
        aktifHesapSifirla();
    });

    it('dokunulmamış Diyanet ayarında özet eski biçimiyle aynıdır', () => {
        aktifHesapAyariniKur({ profil: 'diyanet', ikindi: 'evvel', ofsetler: { ogle: 0 }, secildi: true });
        expect(Object.keys(JSON.parse(aktarimOzeti(ayar())))).toEqual(['t', 'g', 'v', 'k']);
        aktifHesapSifirla();
    });

    it('ozettekiTakvim son aktarımın takvimini verir; özet yoksa ya da bozuksa null', () => {
        expect(ozettekiTakvim(aktarimOzeti(ayar()))).toBe('k1');
        expect(ozettekiTakvim(null)).toBeNull();
        expect(ozettekiTakvim('bozuk')).toBeNull();
    });

    it.each([
        ['takvim', { takvimId: 'k2' }],
        ['gün sayısı', { kaciGunIlerisi: 14 }],
        ['vakit açma', { vakitAyarlari: { imsak: vakit(true), ogle: vakit(true) } }],
        ['süre', { vakitAyarlari: { imsak: { ...vakit(true), sureDakika: 20 }, ogle: vakit(false) } }],
    ])('%s değişince bekleyen değişiklik var', (_ad, degisik) => {
        expect(bekleyenDegisiklikVarMi(aktarimOzeti(ayar()), ayar(degisik as Partial<AktarimAyarlari>))).toBe(true);
    });
});
