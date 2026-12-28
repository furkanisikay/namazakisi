import { presetMatrisiOlustur } from '../../muhafiz/matrisIslemleri';
import { muhafizVakitleriniHesapla } from '../../muhafiz/muhafizTeslimPlani';
import { HATIRLATMA_PRESETLERI } from '../../../presentation/store/muhafizSlice';
import { NamazAdi } from '../../constants/UygulamaSabitleri';
import type { KildimIzDefteri } from '../../kildim/kildimIzi';
import type { VakitAdi } from '../../types';
import { gunEkle, ISOTarihiDateNesnesiNeCevir } from '../../utils/TarihYardimcisi';
import { gosterimEkle, type KocOneriHafizasi } from '../oneriHafizasi';
import { ilkSesliOkuma, kocOnerisiSec, kutuOnerilirMi, sesliOkumayiAc, type KocOneriGirdisi } from '../oneriler';

const KOORDINAT = { lat: 41.0082, lng: 28.9784 };
const BUGUN = '2026-12-28'; // Pazartesi
const BOS: KocOneriHafizasi = { gosterimler: {}, kabuller: {} };
const HEPSI: VakitAdi[] = ['imsak', 'ogle', 'ikindi', 'aksam', 'yatsi'];
const matris = presetMatrisiOlustur(HATIRLATMA_PRESETLERI.normal.seviyeler, false);
const gunler = (bugun: string, eksik: (gun: string, i: number) => VakitAdi | null) =>
    Object.fromEntries(
        Array.from({ length: 28 }, (_, k) => k + 1).map((i) => {
            const gun = gunEkle(bugun, -i);
            return [gun, HEPSI.filter((v) => v !== eksik(gun, i))];
        })
    );
const TAM = gunler(BUGUN, () => null);
const sec = (ek: Partial<KocOneriGirdisi>) =>
    kocOnerisiSec({
        platform: 'android',
        koordinat: KOORDINAT,
        simdi: new Date(2026, 11, 28, 10, 0),
        muhafiz: { aktif: true, matris },
        alarmVar: true,
        kuslukAcik: false,
        kilinanlar: TAM,
        kildimIzleri: {},
        hatirlatmaIzleri: {},
        ozelGundeMi: () => false,
        hafiza: BOS,
        ...ek,
    });

const vakit = (gun: string, v: VakitAdi) =>
    muhafizVakitleriniHesapla(KOORDINAT, new Date(ISOTarihiDateNesnesiNeCevir(gun).setHours(12))).find((x) => x.vakit === v && x.tarih === gun)!;

describe('sesli okuma', () => {
    const kilinanlar = gunler(BUGUN, (_, i) => (i <= 5 ? 'ikindi' : null));
    const izler = (kalanDk: number) =>
        Object.fromEntries([1, 2, 3, 4, 5].map((i) => {
            const v = vakit(gunEkle(BUGUN, -i), 'ikindi');
            return [v.tarih, { ikindi: { ilk: v.cikis.getTime() - 45 * 60_000, son: v.cikis.getTime() - kalanDk * 60_000 } }];
        }));

    it('hatırlatma vaktin sonuna dek durduysa o vakit yeniden girince önerir', () => {
        const o = sec({ kilinanlar, hatirlatmaIzleri: izler(10) })!;
        expect(o).toMatchObject({ id: 'sesliOkuma', vakit: 'ikindi', gun: BUGUN });
        expect(o.an.getTime()).toBe(vakit(BUGUN, 'ikindi').giris.getTime() + 5 * 60_000);
    });
    it.each([
        ['hatırlatma kaldırılmış', { hatirlatmaIzleri: izler(33) }],
        ['iz yok', {}],
        ['sesli zaten açık', { hatirlatmaIzleri: izler(10), muhafiz: { aktif: true, matris: sesliOkumayiAc(matris, 'ikindi') } }],
        ['hatırlatmalar kapalı', { hatirlatmaIzleri: izler(10), muhafiz: { aktif: false, matris } }],
    ])('önermez: %s', (_, ek) => expect(sec({ kilinanlar, ...ek })?.id).not.toBe('sesliOkuma'));

    it('açılınca ilk ne zaman konuşacağı bulunur', () => {
        const ilk = ilkSesliOkuma(sesliOkumayiAc(matris, 'ikindi'), 'ikindi', KOORDINAT, new Date(2026, 11, 28, 10, 0))!;
        expect(ilk.gun).toBe(BUGUN);
        expect(ilk.an.getTime()).toBeLessThan(ilk.cikis.getTime());
        expect(ilkSesliOkuma(matris, 'ikindi', KOORDINAT, new Date(2026, 11, 28, 10, 0))).toBeNull();
    });
});

describe('erken hatırlatma', () => {
    const PAZAR = '2027-01-03';
    const haftaIci = (g: string) => { const d = ISOTarihiDateNesnesiNeCevir(g).getDay(); return d > 0 && d < 6; };
    const pazar = new Date(2027, 0, 3, 14, 0);
    it('öğle hafta içi kaçıyorsa pazar akşamı gelir', () => {
        const o = sec({ simdi: pazar, kilinanlar: gunler(PAZAR, (g) => (haftaIci(g) ? 'ogle' : null)) })!;
        expect(o).toMatchObject({ id: 'erkenHatirlatma', vakit: 'ogle', gun: PAZAR, an: new Date(2027, 0, 3, 20, 30) });
    });
    it('hafta sonu da kaçıyorsa ya da gün pazar değilse gelmez', () => {
        expect(sec({ simdi: pazar, kilinanlar: gunler(PAZAR, () => 'ogle') })).toBeNull();
        expect(sec({ kilinanlar: gunler(BUGUN, (g) => (haftaIci(g) ? 'ogle' : null)) })).toBeNull();
    });
});

describe('toplu işaretleyen', () => {
    const iz = (kaynak: string, aralikDk = 1): KildimIzDefteri =>
        Object.fromEntries([1, 2, 3, 4, 5, 6].map((i) => {
            const gece = ISOTarihiDateNesnesiNeCevir(gunEkle(BUGUN, -i)).setHours(23);
            return [gunEkle(BUGUN, -i), Object.fromEntries([NamazAdi.Ogle, NamazAdi.Ikindi, NamazAdi.Aksam].map((n, k) => [n, { an: gece + k * aralikDk * 60_000, kaynak }]))];
        }));
    const g = { kildimIzleri: iz('uygulama'), kuslukAcik: true };

    it('Kıldım düğmesi öğle girince öğretilir', () => expect(sec(g)).toMatchObject({ id: 'kildimDugmesi', vakit: 'ogle', gun: BUGUN }));
    it.each([
        ['iPhone', { platform: 'ios' as const }],
        ['düğmeyi zaten kullanıyor', { kildimIzleri: iz('bildirim') }],
        ['vaktinde işaretliyor', { kildimIzleri: iz('uygulama', 180) }],
    ])('önermez: %s', (_, ek) => expect(sec({ ...g, ...ek })).toBeNull());

    it('kutu Android\'de ancak düğme anlatıldıktan bir hafta sonra', () => {
        const k = { platform: 'android' as const, bugun: BUGUN, kilinanlar: TAM, ozelGundeMi: () => false, kildimIzleri: iz('uygulama') };
        expect(kutuOnerilirMi({ ...k, hafiza: BOS })).toBe(false);
        expect(kutuOnerilirMi({ ...k, hafiza: gosterimEkle(BOS, 'kildimDugmesi', '2026-12-24') })).toBe(false);
        expect(kutuOnerilirMi({ ...k, hafiza: gosterimEkle(BOS, 'kildimDugmesi', '2026-12-21') })).toBe(true);
        expect(kutuOnerilirMi({ ...k, platform: 'ios', hafiza: BOS })).toBe(true);
        expect(kutuOnerilirMi({ ...k, platform: 'ios', hafiza: BOS, kildimIzleri: iz('widget') })).toBe(false);
    });
});

describe('kuşluk', () => {
    const cuma = new Date(2027, 0, 1, 20, 0);
    const kilinanlar = gunler('2027-01-01', () => null);
    it('üç hafta tam olunca hafta sonu kuşluk vaktinde gelir', () => {
        const o = sec({ simdi: cuma, kilinanlar })!;
        expect(o).toMatchObject({ id: 'kusluk', gun: '2027-01-02' });
        expect(o.an.getDate()).toBe(2);
    });
    it.each([
        ['kuşluk açık', { kuslukAcik: true }],
        ['bir vakit eksik', { kilinanlar: gunler('2027-01-01', (_, i) => (i === 20 ? 'yatsi' : null)) }],
        ['cumartesi özel gün', { ozelGundeMi: (g: string) => g === '2027-01-02' }],
        ['bu hafta öneri geldi', { hafiza: gosterimEkle(BOS, 'sesliOkuma', '2026-12-29') }],
        ['hafta içi', { simdi: new Date(2026, 11, 30, 12, 0) }],
    ])('önermez: %s', (_, ek) => expect(sec({ simdi: cuma, kilinanlar, ...ek })).toBeNull());
});
