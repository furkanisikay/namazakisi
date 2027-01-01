import { NamazAdi } from '../../constants/UygulamaSabitleri';
import type { KildimIzDefteri } from '../../kildim/kildimIzi';
import { ISOTarihiDateNesnesiNeCevir, bugunuAl, gunEkle } from '../../utils/TarihYardimcisi';
import { cumaMi } from '../../cami/vakitGirisleri';
import { aliskanligiBul, type VakitAraligi } from '../../koc/aliskanlik';
import { rekatAyarlariniNormalize, vakitAyariniDegistir, vakitFarki, VARSAYILAN_REKAT_AYARLARI } from '../rekatAyarlari';
import { rekatPencereleri, rekatPlaniOlustur, type RekatPlanGirdisi, type RekatVakti } from '../rekatPlani';

const DK = 60_000;
const bugun = bugunuAl();
const SAAT: Record<RekatVakti, [number, number]> = { imsak: [360, 450], ogle: [780, 930], ikindi: [930, 1080], aksam: [1080, 1170], yatsi: [1170, 1800] };
const an = (t: string, dk: number) => ISOTarihiDateNesnesiNeCevir(t).getTime() + dk * DK;
const aralik = (t: string, v: RekatVakti): VakitAraligi => ({ giris: an(t, SAAT[v][0]), cikis: an(t, SAAT[v][1]) });

/** Son [n] gün [dk] dakikasında başlanmış namaz. */
const izler = (ad: NamazAdi, dkler: number[], ek: object = {}): KildimIzDefteri =>
    Object.fromEntries(
        dkler.map((dk, i) => {
            const t = gunEkle(bugun, -1 - i);
            return [t, { [ad]: { an: an(t, dk) + 6 * DK, kaynak: 'uygulama', baslangic: an(t, dk), ...ek } }];
        })
    ) as unknown as KildimIzDefteri;

const girdi = (ek: Partial<RekatPlanGirdisi> = {}): RekatPlanGirdisi => ({
    ayarlar: { ...VARSAYILAN_REKAT_AYARLARI, oto: true },
    yolculukta: false,
    izler: izler(NamazAdi.Yatsi, [1350, 1352, 1348, 1355, 1351, 1349]),
    bugun,
    aralik,
    gunAtlanirMi: () => false,
    ...ek,
});

describe('alışkanlık', () => {
    const bul = (d: KildimIzDefteri, v: RekatVakti = 'yatsi', ad = NamazAdi.Yatsi) => aliskanligiBul(d, ad, bugun, (t) => aralik(t, v));

    test('düzenli saat bulunur, pencere dardır', () => {
        const a = bul(girdi().izler)!;
        expect(a.yariDk).toBeLessThanOrEqual(20);
    });
    test('az kayıt ya da dağınık saat: pencere yok', () => {
        expect(bul(izler(NamazAdi.Yatsi, [1350, 1350, 1350, 1350]))).toBeNull();
        expect(bul(izler(NamazAdi.Yatsi, [1200, 1300, 1400, 1500, 1600, 1250, 1450]))).toBeNull();
    });
    test('toplu, dün, kaza ve camideyim işaretleri öğretmez', () => {
        for (const kaynak of ['toplu', 'dun', 'kaza', 'camideyim']) {
            expect(bul(izler(NamazAdi.Yatsi, Array(8).fill(1350), { kaynak }))).toBeNull();
        }
    });
    test('vakit çıktıktan sonra basılan işaret öğretmez', () => {
        expect(bul(izler(NamazAdi.Ogle, Array(8).fill(940)), 'ogle', NamazAdi.Ogle)).toBeNull();
    });
    test('ezanı izleyen kişide girişe uzaklık seçilir', () => {
        // Vakit her gün 4 dk kayıyor, kişi hep girişten 15 dk sonra kılıyor.
        const kayan = (t: string): VakitAraligi => {
            const g = Math.round((an(bugun, 0) - an(t, 0)) / (1440 * DK));
            return { giris: an(t, 1080 + g * 4), cikis: an(t, 1200 + g * 4) };
        };
        const d = Object.fromEntries(
            Array.from({ length: 10 }, (_, i) => gunEkle(bugun, -1 - i)).map((t) => [
                t,
                { [NamazAdi.Aksam]: { an: kayan(t).giris + 21 * DK, kaynak: 'uygulama', baslangic: kayan(t).giris + 15 * DK } },
            ])
        ) as unknown as KildimIzDefteri;
        expect(aliskanligiBul(d, NamazAdi.Aksam, bugun, kayan)).toMatchObject({ tur: 'giris', ortancaDk: 15 });
    });
});

describe('rekât planı', () => {
    test('kapalıyken pencere yazılmaz', () => {
        expect(rekatPencereleri(girdi({ ayarlar: VARSAYILAN_REKAT_AYARLARI }))).toEqual([]);
    });
    test('pencereler vaktin içinde ve native sınırının (60 dk) altında', () => {
        const p = rekatPencereleri(girdi());
        expect(p).toHaveLength(8);
        for (const { t, v, b, s } of p) {
            expect(b).toBeGreaterThanOrEqual(aralik(t, v).giris);
            expect(s).toBeLessThanOrEqual(aralik(t, v).cikis);
            expect(s - b).toBeLessThanOrEqual(40 * DK);
        }
    });
    test('özel günde ve cuma öğlesinde pencere yok', () => {
        expect(rekatPencereleri(girdi({ gunAtlanirMi: () => true }))).toEqual([]);
        const p = rekatPencereleri(girdi({ izler: izler(NamazAdi.Ogle, Array(8).fill(800)) }));
        expect(p.length).toBeGreaterThan(0);
        expect(p.some((x) => cumaMi(x.t))).toBe(false);
    });
    test('kısaltma yalnız yolculukta', () => {
        const ayarlar = { ...VARSAYILAN_REKAT_AYARLARI, sunnet: true };
        const sira = (g: Partial<RekatPlanGirdisi>) => Object.values(rekatPlaniOlustur(girdi({ ayarlar, ...g })).v).map((v) => v.b);
        const tam = [[-2, 2], [-4, 4, -2], [-4, 4], [3, -2], [-4, 4, -2, -3]];
        expect(sira({})).toEqual(tam);
        // Yolcu sünnetleri saymaz; sabah ve akşam kısalmaz.
        expect(sira({ yolculukta: true })).toEqual([[2], [2], [2], [3], [2]]);
        expect(sira({ yolculukta: true, ayarlar: { ...ayarlar, seferi: false } })).toEqual(tam);
    });
    test('vakitte yalnız dokunulan seçim ayrılır, gerisi ilk ekranı izler', () => {
        const ayarlar = rekatAyarlariniNormalize({ sunnet: true, vakitler: { ikindi: { yanilinca: true }, yatsi: { ek: { vitir: false } } } });
        const { v } = rekatPlaniOlustur(girdi({ ayarlar }));
        expect(v.ikindi).toEqual({ b: [-4, 4], y: true });
        expect(v.yatsi).toEqual({ b: [-4, 4, -2] });
        expect(v.ogle).toEqual({ b: [-4, 4, -2], c: [-4, 2, -4] });
        expect(rekatPlaniOlustur(girdi({ ayarlar: { ...ayarlar, cuma: false } })).v.ogle.c).toBeUndefined();
    });
    test('saati öğrenilmemiş vakit de kişi açınca, seçtiği dakikada başlar', () => {
        const oku = (vakitler: object, oto = false) =>
            rekatPencereleri(girdi({ ayarlar: rekatAyarlariniNormalize({ oto, vakitler }) })).filter((p) => p.t === bugun);
        const [p, ...kalan] = oku({ ikindi: { oto: true, dk: 45 } });
        expect(kalan).toEqual([]);
        const g = aralik(bugun, 'ikindi').giris;
        expect([p.v, p.b <= g + 45 * DK, p.s > g + 45 * DK]).toEqual(['ikindi', true, true]);
        // Genel anahtar açıkken kapatılan vakit açılmaz.
        expect(oku({ yatsi: { oto: false } }, true)).toEqual([]);
    });
    test('camide: genel seçim, kapatılan vakit ve imama uyan yolcu plana yazılır', () => {
        const oku = (a: object, yolculukta = false) => rekatPlaniOlustur(girdi({ ayarlar: rekatAyarlariniNormalize(a), yolculukta }));
        expect(oku({ oto: true }).cami).toBeUndefined();
        expect(oku({ cami: true }).cami).toBeUndefined();
        const p = oku({ oto: true, cami: true, vakitler: { ikindi: { oto: false } } }, true);
        expect([p.cami, p.v.ikindi, p.v.aksam]).toEqual([true, { b: [2], k: true, i: 4 }, { b: [3] }]);
        expect(p.m.camiEksik).toBe('{n} rekât sayıldı, eksik olabilir');
        expect(p.m.camiFarz).toBe('{vakit} farzı: {n} rekât');
        expect(p.m.camiCuma).toContain('2 rekât');
        // Yalnız camide başlasın denirse alışılan saatte pencere açılmaz.
        expect(rekatPencereleri(girdi({ ayarlar: rekatAyarlariniNormalize({ oto: true, alisilan: false, cami: true }) }))).toEqual([]);
    });
    test('native metinlerin hepsi planda (Kotlin ve Swift bu adları okur)', () => {
        const { m, vakit } = rekatPlaniOlustur(girdi());
        for (const a of ['baslik', 'rekat', 'farz', 'sunnet', 'vitir', 'bekliyor', 'cebe', 'tekbir', 'say', 'durdur', 'soru', 'sor', 'sorTamam', 'kildim', 'kilitlendi', 'camiBekler', 'camiKapat', 'camiEksik', 'camiFarz', 'camiCuma', 'geriAl']) {
            expect(m[a]).toBeTruthy();
        }
        expect(m.sor + m.sorTamam).not.toContain('{kildim}');
        expect(Object.keys(vakit)).toEqual(['imsak', 'ogle', 'ikindi', 'aksam', 'yatsi']);
    });
    test('bozuk ayar varsayılana düşer', () => {
        expect(rekatAyarlariniNormalize('x')).toEqual(VARSAYILAN_REKAT_AYARLARI);
        expect(rekatAyarlariniNormalize({ vakitler: { ogle: { dk: 'x', ek: 3 }, gunes: { oto: true } }, guc: 'cok' })).toEqual(VARSAYILAN_REKAT_AYARLARI);
        expect(rekatAyarlariniNormalize({ oto: 1, cihaz: 'saat' })).toEqual({ ...VARSAYILAN_REKAT_AYARLARI, cihaz: 'saat' });
    });
    test('dokunulan seçim ilk ekranla eşitlenince silinir, ilk ekran değişince silinmez', () => {
        const a = rekatAyarlariniNormalize({ vakitler: { ogle: { yanilinca: true, ek: { ilk: true, son: false } } } });
        expect(vakitFarki(a, 'ogle')).toEqual({ yanilinca: true, ek: { ilk: true } });
        const degis = (d: Parameters<typeof vakitAyariniDegistir>[2]) => rekatAyarlariniNormalize({ ...a, vakitler: vakitAyariniDegistir(a, 'ogle', d) }).vakitler;
        expect(degis({ ek: { ilk: false, son: false } })).toEqual({ ogle: { yanilinca: true } });
        expect(degis({ yanilinca: false, oto: false })).toEqual({ ogle: { ek: { ilk: true, son: false } } });
        expect(degis(null)).toEqual({});
        const genel = rekatAyarlariniNormalize({ ...a, yanilinca: true });
        expect(vakitFarki(genel, 'ogle')).toEqual({ ek: { ilk: true } });
        expect(vakitFarki(rekatAyarlariniNormalize({ ...genel, yanilinca: false }), 'ogle')).toEqual(vakitFarki(a, 'ogle'));
        const kapali = rekatAyarlariniNormalize({ vakitler: { yatsi: { oto: false } } });
        expect(vakitFarki(kapali, 'yatsi')).toBeUndefined();
        expect(vakitFarki({ ...kapali, oto: true }, 'yatsi')).toEqual({ oto: false });
    });
});
