/**
 * Oruç günleri (issue #426). Tarihler Diyanet tablosuna (`ozelGunler.ts`) bağlı olduğu için sabittir:
 * 1448 Ramazanı 2027-02-08 – 2027-03-08, Ramazan Bayramı 2027-03-09, Kurban Bayramı 2027-05-16…19.
 */
import {
    orucAyarlariniBirlestir,
    orucAyarlariniNormalize,
    ORUC_AZAMI_TARIH,
    varsayilanOrucAyarlari,
    type OrucGunleri,
} from '../orucAyarlari';
import { orucGunuNedeni, orucYasakGunuMu, siradakiOrucGunleri, yalnizCumaMi } from '../orucGunleri';
import { orucGunuDokun, orucGunuEkleniyorMu, orucTakvimHucreleri } from '../orucTakvimi';
import { ramazanHazirlikKarti } from '../ramazanHazirlik';

const gunler = (d: Partial<OrucGunleri> = {}): OrucGunleri => ({ ramazan: false, haftaGunleri: [], tarihler: [], haric: [], ...d });

describe('yasak günler (bayram)', () => {
    it('Ramazan Bayramı yalnız 1. gün, Kurban Bayramı dört gün yasaktır', () => {
        expect(orucYasakGunuMu('2027-03-09')).toBe(true);
        expect(orucYasakGunuMu('2027-03-10')).toBe(false);
        for (const g of ['2027-05-16', '2027-05-17', '2027-05-18', '2027-05-19']) expect(orucYasakGunuMu(g)).toBe(true);
        expect(orucYasakGunuMu('2027-05-15')).toBe(false); // arefe
    });

    it('bayram günü seçilmiş olsa da oruç günü sayılmaz', () => {
        expect(orucGunuNedeni('2027-05-17', gunler({ tarihler: ['2027-05-17'], haftaGunleri: [1] }))).toBeNull();
    });
});

describe('oruç günü nedeni', () => {
    it('öncelik: hariç > tarih > hafta > Ramazan', () => {
        const g = gunler({ ramazan: true, haftaGunleri: [1], tarihler: ['2027-02-15'], haric: ['2027-02-22'] });
        expect(orucGunuNedeni('2027-02-15', g)).toBe('tarih'); // pazartesi + Ramazan + seçili
        expect(orucGunuNedeni('2027-02-22', g)).toBeNull(); // hariç
        expect(orucGunuNedeni('2027-02-16', g)).toBe('ramazan');
        expect(orucGunuNedeni('2027-04-05', g)).toBe('hafta'); // pazartesi
        expect(orucGunuNedeni('2027-04-06', g)).toBeNull();
    });

    it('Ramazan kapalıyken Ramazan günü kendiliğinden oruç günü olmaz', () => {
        expect(orucGunuNedeni('2027-02-16', gunler())).toBeNull();
    });

    it('sıradaki günler bugünü de sayar', () => {
        expect(siradakiOrucGunleri('2027-04-05', gunler({ haftaGunleri: [1, 4] }), 3)).toEqual(['2027-04-05', '2027-04-08', '2027-04-12']);
    });
});

describe('yalnız cuma', () => {
    it('yalnız cuma tutuluyorsa uyarır, perşembe ya da cumartesiyle birlikteyse uyarmaz', () => {
        expect(yalnizCumaMi('2027-04-09', gunler({ tarihler: ['2027-04-09'] }))).toBe(true);
        expect(yalnizCumaMi('2027-04-09', gunler({ tarihler: ['2027-04-09'], haftaGunleri: [4] }))).toBe(false);
        expect(yalnizCumaMi('2027-04-09', gunler({ tarihler: ['2027-04-09', '2027-04-10'] }))).toBe(false);
    });

    it('Ramazan içindeki cuma uyarılmaz', () => {
        expect(yalnizCumaMi('2027-02-12', gunler({ ramazan: true }))).toBe(false);
    });
});

describe('ayar normalize', () => {
    it('varsayılan kapalı, Ramazan seçili, tek adım 45 dk', () => {
        const v = varsayilanOrucAyarlari();
        expect(v.aktif).toBe(false);
        expect(v.gunler.ramazan).toBe(true);
        expect(v.adimlar.map((a) => a.esikDk)).toEqual([45]);
    });

    it('bozuk kayıt fırlatmaz, geçersiz gün ve tarihleri atar', () => {
        expect(orucAyarlariniNormalize('çöp')).toEqual(varsayilanOrucAyarlari());
        const n = orucAyarlariniNormalize({ aktif: true, gunler: { haftaGunleri: [4, 1, 1, 9, 'x'], tarihler: ['2027-01-02', 'dün', '2027-01-01', '2027-01-02'] } });
        expect(n.gunler.haftaGunleri).toEqual([1, 4]);
        expect(n.gunler.tarihler).toEqual(['2027-01-01', '2027-01-02']);
        expect(n.gunler.ramazan).toBe(true);
    });

    it('tarih sınırı aşılınca en eski tarihler düşer', () => {
        const tarihler = Array.from({ length: ORUC_AZAMI_TARIH + 5 }, (_, i) => `2027-${String(1 + Math.floor(i / 28)).padStart(2, '0')}-${String(1 + (i % 28)).padStart(2, '0')}`);
        const n = orucAyarlariniNormalize({ gunler: { tarihler } });
        expect(n.gunler.tarihler).toHaveLength(ORUC_AZAMI_TARIH);
        expect(n.gunler.tarihler[0]).toBe(tarihler[5]);
    });

    it('birleştirme günleri alan alan korur', () => {
        const b = orucAyarlariniBirlestir(varsayilanOrucAyarlari(), { gunler: { ...varsayilanOrucAyarlari().gunler, haftaGunleri: [1] } });
        expect(b.gunler).toMatchObject({ ramazan: true, haftaGunleri: [1] });
    });
});

describe('takvim', () => {
    it('ızgara bu haftanın pazartesisinden başlar, geçmiş ve bayram dokunulmaz', () => {
        const h = orucTakvimHucreleri('2027-05-13', gunler()); // perşembe
        expect(h[0].iso).toBe('2027-05-10');
        expect(h).toHaveLength(56);
        expect(h[0].durum).toBe('gecmis');
        expect(h.find((x) => x.iso === '2027-05-16')?.durum).toBe('bayram');
        expect(h.find((x) => x.iso === '2027-05-13')?.bugunMu).toBe(true);
        expect(orucGunuDokun('2027-05-12', gunler(), '2027-05-13')).toBeNull();
        expect(orucGunuDokun('2027-05-16', gunler(), '2027-05-13')).toBeNull();
    });

    it('dokunma döngüsü: boş → seçili → boş; otomatik → hariç → otomatik', () => {
        const bugun = '2027-04-01';
        let g = gunler({ haftaGunleri: [1] });
        g = orucGunuDokun('2027-04-02', g, bugun)!;
        expect(g.tarihler).toEqual(['2027-04-02']);
        g = orucGunuDokun('2027-04-02', g, bugun)!;
        expect(g.tarihler).toEqual([]);
        g = orucGunuDokun('2027-04-05', g, bugun)!; // pazartesi
        expect(g.haric).toEqual(['2027-04-05']);
        expect(orucTakvimHucreleri(bugun, g).find((x) => x.iso === '2027-04-05')?.durum).toBe('haric');
        g = orucGunuDokun('2027-04-05', g, bugun)!;
        expect(g.haric).toEqual([]);
    });

    it('dokunuş geçmiş tarihleri temizler', () => {
        const g = orucGunuDokun('2027-04-02', gunler({ tarihler: ['2027-03-20'], haric: ['2027-03-22'] }), '2027-04-01')!;
        expect(g.tarihler).toEqual(['2027-04-02']);
        expect(g.haric).toEqual([]);
    });

    it('yalnız eklenen gün bildirim sınırı denetimine girer', () => {
        const once = gunler({ haftaGunleri: [1] });
        expect(orucGunuEkleniyorMu(once, gunler({ haftaGunleri: [1], tarihler: ['2027-04-02'] }), '2027-04-02')).toBe(true);
        expect(orucGunuEkleniyorMu(once, gunler({ haftaGunleri: [1], haric: ['2027-04-05'] }), '2027-04-05')).toBe(false);
    });
});

describe('Ramazan hazırlık kartı', () => {
    const kart = (bugun: string, d: Partial<Parameters<typeof ramazanHazirlikKarti>[0]> = {}) =>
        ramazanHazirlikKarti({ bugun, orucAktif: false, ramazanSecili: true, goruldu: null, ...d });

    it('başlangıçtan 7 gün önce açılır, 3. güne kadar durur', () => {
        expect(kart('2027-01-31')).toBeNull();
        expect(kart('2027-02-01')?.baslangic).toBe('2027-02-08');
        expect(kart('2027-02-10')?.baslangic).toBe('2027-02-08');
        expect(kart('2027-02-11')).toBeNull();
    });

    it('sahura kaldırma Ramazan için açıksa ya da kart kapatıldıysa görünmez', () => {
        expect(kart('2027-02-05', { orucAktif: true })).toBeNull();
        expect(kart('2027-02-05', { orucAktif: true, ramazanSecili: false })?.baslangic).toBe('2027-02-08');
        expect(kart('2027-02-05', { goruldu: '2027-02-08' })).toBeNull();
        expect(kart('2027-02-05', { goruldu: '2026-02-19' })?.baslangic).toBe('2027-02-08');
    });
});
