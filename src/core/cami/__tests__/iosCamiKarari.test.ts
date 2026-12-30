import {
    IOS_CAMI_AZAMI,
    IOS_EN_AZ_KALMA_MS,
    IOS_EN_COK_KALMA_MS,
    iosCamiBolgeleri,
    iosCamiBolgesiMi,
    iosCamiKimligi,
    iosCamiVakti,
    iosCikisKarari,
    type IosCamideKaydi,
} from '../iosCamiKarari';
import type { WidgetVakitAni } from '../../widget/widgetYuku';

const DK = 60_000;
const T0 = Date.UTC(2026, 0, 5, 0, 0); // Pazartesi
const t = (saat: number, dk = 0) => T0 + (saat * 60 + dk) * DK;
const gun = (tarih: string, kaydir = 0): WidgetVakitAni[] => [
    { vakit: 'sabah', ms: t(6) + kaydir, tarih },
    { vakit: 'gunes', ms: t(7, 30) + kaydir, tarih },
    { vakit: 'ogle', ms: t(12, 30) + kaydir, tarih },
    { vakit: 'ikindi', ms: t(15) + kaydir, tarih },
    { vakit: 'aksam', ms: t(17, 30) + kaydir, tarih },
    { vakit: 'yatsi', ms: t(19) + kaydir, tarih },
];
const VAKITLER = [...gun('2026-01-05'), ...gun('2026-01-06', 24 * 60 * DK)];
const cumaDegil = () => false;

describe('iosCamiVakti', () => {
    it('ezandan 20 dk önce gelen yaklaşan vakte sayılır', () => {
        expect(iosCamiVakti(VAKITLER, t(12, 15), cumaDegil)?.vakit).toBe('ogle');
        expect(iosCamiVakti(VAKITLER, t(12, 5), cumaDegil)).toBeNull();
    });
    it('vakit girdikten sonra 60 dk içinde sayılır, sonrası sayılmaz', () => {
        expect(iosCamiVakti(VAKITLER, t(15, 59), cumaDegil)?.vakit).toBe('ikindi');
        expect(iosCamiVakti(VAKITLER, t(16, 10), cumaDegil)).toBeNull();
    });
    it('sabah namazı vaktin tamamında sayılır, güneşten sonra sayılmaz', () => {
        expect(iosCamiVakti(VAKITLER, t(7, 20), cumaDegil)?.vakit).toBe('sabah');
        expect(iosCamiVakti(VAKITLER, t(8), cumaDegil)).toBeNull();
    });
    it('cuma günü öğle 45 dk önceden, 90 dk sonrasına kadar', () => {
        const cuma = (tarih: string) => tarih === '2026-01-05';
        expect(iosCamiVakti(VAKITLER, t(11, 50), cuma)?.vakit).toBe('ogle');
        expect(iosCamiVakti(VAKITLER, t(13, 50), cuma)?.vakit).toBe('ogle');
        expect(iosCamiVakti(VAKITLER, t(11, 50), cumaDegil)).toBeNull();
    });
    it('gece yarısından sonra yatsı vaktin kendi gününe yazılır', () => {
        const v = iosCamiVakti(VAKITLER, t(19, 30), cumaDegil);
        expect(v).toMatchObject({ vakit: 'yatsi', tarih: '2026-01-05' });
    });
});

describe('iosCamiBolgeleri', () => {
    const cami = (i: number, mesafeM: number) => ({ id: `osm:n${i}`, ad: `Cami ${i}`, lat: 41, lng: 29, mesafeM });
    it('en çok 15 cami, uzaktakiler girmez, kimlik önekli', () => {
        const liste = [...Array.from({ length: 20 }, (_, i) => cami(i, i * 100)), cami(99, 9000)];
        const b = iosCamiBolgeleri(liste);
        expect(b).toHaveLength(IOS_CAMI_AZAMI);
        expect(b[0]).toMatchObject({ identifier: 'cami:osm:n0', notifyOnEnter: true, notifyOnExit: true });
        expect(iosCamiBolgeleri([cami(99, 9000)])).toHaveLength(0);
    });
    it('"Cami değil" denen yer izlenmez, yerine sıradaki girer', () => {
        const liste = Array.from({ length: 20 }, (_, i) => cami(i, i * 100));
        const b = iosCamiBolgeleri(liste, { 'osm:n0': { durum: 'haric' } });
        expect(b).toHaveLength(IOS_CAMI_AZAMI);
        expect(b.map((x) => x.identifier)).not.toContain('cami:osm:n0');
        expect(b[0].identifier).toBe('cami:osm:n1');
    });
    it('kendi eklenen ve favori yerler önce gelir, büyütülen daire korunur, uzaktaki favori girmez', () => {
        const liste = Array.from({ length: 20 }, (_, i) => cami(i, i * 100));
        const b = iosCamiBolgeleri(
            liste,
            {
                'kendi:1': { durum: 'normal', kendi: true, ad: 'İş yerinin mescidi', lat: 41.001, lng: 29, alanM: 150 },
                'osm:n7': { durum: 'favori', lat: 41, lng: 29.001 },
                'osm:uzak': { durum: 'favori', lat: 42, lng: 29 },
            },
            { lat: 41, lng: 29 },
        );
        expect(b.slice(0, 2).map((x) => x.identifier)).toEqual(['cami:osm:n7', 'cami:kendi:1']);
        expect(b[1].radius).toBe(150);
        expect(b.map((x) => x.identifier)).not.toContain('cami:osm:uzak');
        expect(b.filter((x) => x.identifier === 'cami:osm:n7')).toHaveLength(1);
        expect(b).toHaveLength(IOS_CAMI_AZAMI);
    });
    it('kimlik ayrıştırma', () => {
        expect(iosCamiBolgesiMi('cami:osm:n5')).toBe(true);
        expect(iosCamiBolgesiMi('aktif_konum_bolgesi')).toBe(false);
        expect(iosCamiBolgesiMi(undefined)).toBe(false);
        expect(iosCamiKimligi('cami:osm:n5')).toBe('osm:n5');
    });
});

describe('iosCikisKarari', () => {
    const kayit: IosCamideKaydi = { yer: 'a', ad: 'A', vakit: 'ogle', tarih: '2026-01-05', cuma: false, girisMs: 1_000_000 };
    it('başka yer ya da kayıt yoksa yok', () => {
        expect(iosCikisKarari(null, 'a', 2_000_000)).toBe('yok');
        expect(iosCikisKarari(kayit, 'b', 2_000_000)).toBe('yok');
    });
    it('önünden geçen (3 dk altı) ve çıkışı hiç gelmeyen sorulmaz', () => {
        expect(iosCikisKarari(kayit, 'a', kayit.girisMs + IOS_EN_AZ_KALMA_MS - 1)).toBe('sorma');
        expect(iosCikisKarari(kayit, 'a', kayit.girisMs + IOS_EN_AZ_KALMA_MS)).toBe('sor');
        expect(iosCikisKarari(kayit, 'a', kayit.girisMs + IOS_EN_COK_KALMA_MS + 1)).toBe('sorma');
    });
});
