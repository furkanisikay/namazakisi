import { presetMatrisiOlustur } from '../../muhafiz/matrisIslemleri';
import { muhafizVakitleriniHesapla, vakitTeslimAdaylari } from '../../muhafiz/muhafizTeslimPlani';
import { HATIRLATMA_PRESETLERI } from '../../../presentation/store/muhafizSlice';
import { NamazAdi } from '../../constants/UygulamaSabitleri';
import type { KildimIzDefteri } from '../../kildim/kildimIzi';
import type { VakitAdi } from '../../types';
import { gunEkle, ISOTarihiDateNesnesiNeCevir } from '../../utils/TarihYardimcisi';
import { KOD_NAMAZ } from '../../sade/sadeGorunum';
import { bitenRamazan, RAMAZAN_ARALIKLARI } from '../../samimiyet/ozelGunler';
import { kocMetni, yoklamaMetni } from '../oneriMetni';
import { yoklamaBul } from '../yoklama';
import { gosterimEkle, type KocOneriHafizasi } from '../oneriHafizasi';
import { hatirlatmayiOneAl, ilkSesliOkuma, kocOnerisiSec, kutuOnerilirMi, sesliOkumayiAc, siradakiPlan, type KocOneriGirdisi } from '../oneriler';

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
        yatisAcik: false,
        kilinanlar: TAM,
        kildimIzleri: {},
        hatirlatmaIzleri: {},
        ozelGundeMi: () => false,
        hafiza: BOS,
        ...ek,
    });

const vakit = (gun: string, v: VakitAdi) =>
    muhafizVakitleriniHesapla(KOORDINAT, new Date(ISOTarihiDateNesnesiNeCevir(gun).setHours(12))).find((x) => x.vakit === v && x.tarih === gun)!;

describe('daha az hatırlatma', () => {
    const iz = (i: number) => ({ [gunEkle(BUGUN, -i)]: { ogle: { ilk: 1, son: 2 } } });
    const g = { muhafiz: { aktif: true, yogunluk: 'normal', matris }, kilinanlar: {}, hatirlatmaIzleri: iz(3), alarmVar: false };
    it('hatırlatmalar geldiği hâlde üç gün hiç işaret yoksa sıradaki öğlede önerir', () => {
        expect(sec(g)).toMatchObject({ id: 'hafifDuzey', vakit: 'ogle', gun: BUGUN });
    });
    it('tek işaret, yeni kurulum, kendi düzeni, zaten Hafif ya da ara verilen gün: önermez', () => {
        expect(sec({ ...g, kilinanlar: { [gunEkle(BUGUN, -2)]: ['ikindi'] } })?.id).not.toBe('hafifDuzey');
        expect(sec({ ...g, kilinanlar: { [BUGUN]: ['imsak'] } })?.id).not.toBe('hafifDuzey');
        expect(sec({ ...g, hatirlatmaIzleri: iz(2) })?.id).not.toBe('hafifDuzey');
        for (const yogunluk of ['ozel', 'hafif', undefined]) expect(sec({ ...g, muhafiz: { aktif: true, yogunluk, matris } })?.id).not.toBe('hafifDuzey');
        expect(sec({ ...g, ozelGundeMi: (gun) => gun === gunEkle(BUGUN, -1) })?.id).not.toBe('hafifDuzey');
    });
});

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

describe('hatırlatmayı öne almak', () => {
    const simdi = new Date(2026, 11, 28, 10, 0);
    const ikindi = vakit(BUGUN, 'ikindi');
    it.each(['hafif', 'normal', 'yogun'] as const)('%s: ilki girişin hemen ardından, sonuncusu eskisi gibi son saatte', (yogunluk) => {
        const m = presetMatrisiOlustur(HATIRLATMA_PRESETLERI[yogunluk].seviyeler, false);
        const p = siradakiPlan(hatirlatmayiOneAl(m, 'ikindi', yogunluk), 'ikindi', KOORDINAT, simdi)!;
        expect(p.ilk.getTime() - ikindi.giris.getTime()).toBeLessThanOrEqual(15 * 60_000);
        expect(ikindi.cikis.getTime() - p.son.getTime()).toBeLessThanOrEqual(60 * 60_000);
    });
    it('kişinin eskiden kurduğu giriş saatleri ezilmez', () => {
        const eski = [30, 60, 90].map((esikDk) => ({ esikDk, siklik: 'birkez' as const }));
        const m = { ...matris, ikindi: { ...matris.ikindi, yonYedegi: { girisindenItibaren: eski } } };
        expect(hatirlatmayiOneAl(m, 'ikindi', 'normal').ikindi.seviyeler.map((s) => s.esikDk)).toEqual([30, 60, 90]);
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

/** `bugun`den geriye her gün, verilen saatte (dk) işaretlenmiş vakit. */
const hepSaatinde = (bugun: string, gunSayisi: number, v: VakitAdi, dk: (i: number) => number): KildimIzDefteri =>
    Object.fromEntries(
        Array.from({ length: gunSayisi }, (_, k) => k + 1).map((i) => {
            const gun = gunEkle(bugun, -i);
            const an = ISOTarihiDateNesnesiNeCevir(gun).getTime() + dk(i) * 60_000;
            return [gun, { [KOD_NAMAZ[v as keyof typeof KOD_NAMAZ]]: { an, baslangic: an, kaynak: 'ana-ekran' } }];
        })
    ) as unknown as KildimIzDefteri;
const uzun = (bugun: string, gunSayisi: number, isaretli: (gun: string, i: number) => VakitAdi[]) =>
    Object.fromEntries(Array.from({ length: gunSayisi }, (_, k) => k + 1).map((i) => [gunEkle(bugun, -i), isaretli(gunEkle(bugun, -i), i)]));

describe('günler kısalınca', () => {
    const PAZAR = '2026-10-25';
    const simdi = new Date(2026, 9, 25, 14, 0);
    const cikis = (i: number) => vakit(gunEkle(PAZAR, i), 'ikindi').cikis.getTime();
    // Alışılan saat, perşembenin çıkışından az sonra: vakit ilk kez perşembe dışarıda kalır.
    const dk = Math.ceil((cikis(4) - ISOTarihiDateNesnesiNeCevir(gunEkle(PAZAR, 4)).getTime()) / 60_000);
    const g = { simdi, kilinanlar: gunler(PAZAR, () => null), kildimIzleri: hepSaatinde(PAZAR, 14, 'ikindi', () => dk) };

    it('alışılan saat vaktin dışına düşmeden önceki pazar söyler, günü ve saati taşır', () => {
        const o = sec(g)!;
        expect(o).toMatchObject({ id: 'gunKisaliyor', vakit: 'ikindi', gun: PAZAR, ek: { cikis: cikis(4) } });
        expect(o.vakitAni).toBeUndefined();
        expect([o.an.getDay(), o.an.getHours(), o.an.getMinutes()]).toEqual([0, 20, 30]);
        expect(kocMetni(o.id, 'ikindi', o.ek).govde).toMatch(/^Perşembe vaktin sonu 1\d:\d\d\. Genelde 1\d:\d[05] gibi kılıyorsun\.$/);
    });
    it.each([
        ['başka gün', { simdi: new Date(2026, 9, 24, 14, 0) }],
        ['saat haftalar sonra dışarıda kalacak', { kildimIzleri: hepSaatinde(PAZAR, 14, 'ikindi', () => dk - 30) }],
        ['hatırlatmalar kapalı', { muhafiz: { aktif: false, matris } }],
        ['alışılmış saat yok', { kildimIzleri: hepSaatinde(PAZAR, 14, 'ikindi', (i) => dk - (i % 2) * 90) }],
    ])('susar: %s', (_, ek) => expect(sec({ ...g, ...ek })?.id).not.toBe('gunKisaliyor'));
});

describe('erken yatsı', () => {
    const erken = (i: number) => i % 2 === 0;
    const izler = hepSaatinde(BUGUN, 34, 'yatsi', (i) => (erken(i) ? 21 * 60 : 23 * 60));
    // i gün önceki yatsının sabahı i - 1'dir.
    const kilinanlar = uzun(BUGUN, 34, (_, i) => (erken(i + 1) ? HEPSI : HEPSI.filter((v) => v !== 'imsak')));
    // Sabahı çok kaçtığı için alarm önerisi önce gelirdi; o yol kapalı.
    const g = { kilinanlar, kildimIzleri: izler, alarmVar: false };

    it('erken kılınan gecelerin sabahı belirgin doluysa yatsı girince söyler', () => {
        const o = sec(g)!;
        expect(o).toMatchObject({ id: 'erkenYatsi', vakit: 'yatsi' });
        expect(o.ek!.esikDk! % 30).toBe(0);
        expect(o.ek!.sabah).toBe(o.ek!.gece);
        expect(o.ek!.gece).toBeGreaterThanOrEqual(5);
        expect(o.ek!.gecSabah).toBe(0);
        expect(o.ek!.gecGece).toBeGreaterThanOrEqual(5);
    });
    it.each([
        ['hatırlatma zaten açık', { yatisAcik: true }],
        ['sabahlar aynı dolulukta', { kilinanlar: uzun(BUGUN, 34, () => HEPSI) }],
        ['kayıt az', { kildimIzleri: hepSaatinde(BUGUN, 8, 'yatsi', (i) => (erken(i) ? 21 * 60 : 23 * 60)) }],
        ['sabahı boş günde başka işaret de yok', { kilinanlar: uzun(BUGUN, 34, (_, i) => (erken(i + 1) ? HEPSI : ['yatsi'])) }],
    ])('susar: %s', (_, ek) => expect(sec({ ...g, ...ek })?.id).not.toBe('erkenYatsi'));
});

describe('bayramın son akşamı', () => {
    const r = RAMAZAN_ARALIKLARI.find((x) => x.bitis.startsWith('2027'))!;
    const sonAksam = Array.from({ length: 6 }, (_, i) => gunEkle(r.bitis, i + 1)).find((g) => bitenRamazan(g))!;
    const kayit = (ramazan: boolean, once: boolean) =>
        uzun(sonAksam, 55, (gun) => ((gun < r.baslangic ? once : ramazan) ? HEPSI : HEPSI.filter((v) => v !== 'imsak')));
    const simdi = new Date(ISOTarihiDateNesnesiNeCevir(sonAksam).setHours(12));

    it('Ramazan’da oturan sabahı alarmla sürdürmeyi önerir', () => {
        expect(sec({ simdi, kilinanlar: kayit(true, false) })).toMatchObject({ id: 'bayramSonrasi', vakit: 'imsak', gun: sonAksam });
    });
    it.each([
        ['önceden de kalkıyordu', { kilinanlar: kayit(true, true) }],
        ['Ramazan’da oturmadı', { kilinanlar: kayit(false, false) }],
        ['bayram bitmedi', { simdi: new Date(ISOTarihiDateNesnesiNeCevir(gunEkle(sonAksam, -1)).setHours(12)), kilinanlar: kayit(true, false) }],
        ['alarm kurulamıyor', { kilinanlar: kayit(true, false), alarmVar: false }],
    ])('susar: %s', (_, ek) => expect(sec({ simdi, ...ek })?.id).not.toBe('bayramSonrasi'));
});

describe('yoklama', () => {
    const v = vakit(BUGUN, 'ogle');
    const alisilanDk = Math.ceil((v.giris.getTime() - ISOTarihiDateNesnesiNeCevir(BUGUN).getTime()) / 300_000) * 5 + 35;
    const izler = hepSaatinde(BUGUN, 14, 'ogle', () => alisilanDk);

    it('alışılan saatten sonra sorar ve o günün hatırlatmasının yerine geçer', () => {
        const y = yoklamaBul(izler, v, KOORDINAT)!;
        expect(yoklamaMetni(v, new Date(y.an), new Date(y.alisilan))).toEqual({ baslik: 'Öğle seni bekliyor', govde: expect.stringMatching(/^Çıkmasına .+ var\. Genelde \d\d:\d[05] gibi kılıyorsun\.$/) });
        const [once, sonra] = [undefined, y].map((x) => vakitTeslimAdaylari(matris, v, v.giris, undefined, undefined, null, x));
        expect(sonra).toHaveLength(once.length);
        expect(sonra[0]).toMatchObject({ zaman: new Date(y.an), alisilan: new Date(y.alisilan) });
        expect(sonra.slice(1)).toEqual(once.slice(1));
    });
    it('düzenli saati olmayana sormaz', () => {
        expect(yoklamaBul(hepSaatinde(BUGUN, 14, 'ogle', (i) => alisilanDk - 25 + (i % 3) * 45), v, KOORDINAT)).toBeNull();
    });
    it('ses ya da alarm isteyen ilk hatırlatmanın yerine geçmez', () => {
        const y = yoklamaBul(izler, v, KOORDINAT)!;
        const sesli = sesliOkumayiAc(matris, 'ogle');
        sesli.ogle.seviyeler.forEach((s) => (s.kanallar = { ...s.kanallar, sesli: true }));
        expect(vakitTeslimAdaylari(sesli, v, v.giris, undefined, undefined, null, y)).toEqual(vakitTeslimAdaylari(sesli, v, v.giris));
    });
});
