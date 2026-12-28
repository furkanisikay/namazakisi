import { NamazAdi } from '../../constants/UygulamaSabitleri';
import type { KildimIzDefteri } from '../../kildim/kildimIzi';
import { ISOTarihiDateNesnesiNeCevir, bugunuAl, gunEkle } from '../../utils/TarihYardimcisi';
import { cumaMi } from '../../cami/vakitGirisleri';
import { aliskanligiBul, type VakitAraligi } from '../aliskanlik';
import { rekatAyarlariniNormalize, VARSAYILAN_REKAT_AYARLARI } from '../rekatAyarlari';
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
        expect(rekatPlaniOlustur(girdi()).seferi).toBe(false);
        expect(rekatPlaniOlustur(girdi({ yolculukta: true })).seferi).toBe(true);
        expect(rekatPlaniOlustur(girdi({ yolculukta: true, ayarlar: { ...VARSAYILAN_REKAT_AYARLARI, seferi: false } })).seferi).toBe(false);
    });
    test('native metinlerin hepsi planda (Kotlin ve Swift bu adları okur)', () => {
        const { m, vakit } = rekatPlaniOlustur(girdi());
        for (const a of ['baslik', 'rekat', 'farz', 'sunnet', 'vitir', 'bekliyor', 'cebe', 'tekbir', 'say', 'durdur', 'fazla', 'yarim', 'sor', 'kildim', 'kilitlendi']) {
            expect(m[a]).toBeTruthy();
        }
        expect(m.sor).not.toContain('{kildim}');
        expect(Object.keys(vakit)).toEqual(['imsak', 'ogle', 'ikindi', 'aksam', 'yatsi']);
    });
    test('bozuk ayar varsayılana düşer', () => {
        expect(rekatAyarlariniNormalize('x')).toEqual(VARSAYILAN_REKAT_AYARLARI);
        expect(rekatAyarlariniNormalize({ oto: 1, cihaz: 'saat' })).toEqual({ ...VARSAYILAN_REKAT_AYARLARI, cihaz: 'saat' });
    });
});
