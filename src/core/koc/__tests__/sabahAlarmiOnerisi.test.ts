import { presetMatrisiOlustur, sabahAlarminiAc } from '../../muhafiz/matrisIslemleri';
import { HATIRLATMA_PRESETLERI } from '../../../presentation/store/muhafizSlice';
import type { VakitAdi } from '../../types';
import { gunEkle } from '../../utils/TarihYardimcisi';
import { gosterimEkle, hafizayiCoz, onerilebilirMi, type KocOneriHafizasi } from '../oneriHafizasi';
import { isaretsizGunler, type KilinanGunler } from '../gecmis';
import { sabahAlarmiOnerisi } from '../sabahAlarmiOnerisi';

const KOORDINAT = { lat: 41.0082, lng: 28.9784 };
const BUGUN = '2026-12-28';
const SIMDI = new Date(2026, 11, 28, 12, 0);
const BOS: KocOneriHafizasi = { gosterimler: {}, kabuller: {} };
const HEPSI: VakitAdi[] = ['imsak', 'ogle', 'ikindi', 'aksam', 'yatsi'];
const matris = presetMatrisiOlustur(HATIRLATMA_PRESETLERI.normal.seviyeler, false);

/** Son 20 gün; ilk harf bugün. `x` sabahı işaretsiz, `-` hiç işaretsiz, `o` tam. */
const gunler = (iz: string): KilinanGunler =>
    Object.fromEntries([...iz].map((c, i) => [gunEkle(BUGUN, -i), c === 'o' ? HEPSI : c === 'x' ? HEPSI.slice(1) : []]));
const KACIRAN = gunler('xxoxoxxooxoooooooooo');
const oneri = (ek: Partial<Parameters<typeof sabahAlarmiOnerisi>[0]> = {}) =>
    sabahAlarmiOnerisi({ koordinat: KOORDINAT, simdi: SIMDI, muhafiz: { aktif: true, matris }, kilinanlar: KACIRAN, ozelGundeMi: () => false, hafiza: BOS, ...ek });

describe('sabah alarmı önerisi', () => {
    it('yatsıdan sonra önerir; alarm yarın sabah, güneşten önce', () => {
        const o = oneri();
        expect(o).toMatchObject({ aksam: BUGUN, gun: '2026-12-29' });
        expect(o!.an.getTime()).toBeLessThan(new Date(2026, 11, 29).getTime());
        expect(o!.alarm.getTime()).toBeGreaterThan(o!.imsak.getTime());
        expect(o!.alarm.getTime()).toBeLessThan(o!.gunes.getTime());
    });

    it('gece sessizliğinden önce gelir, yazın yatsı geç girse de', () => {
        const yaz = new Date(2026, 5, 21, 12, 0);
        const kilinanlar = Object.fromEntries(Array.from({ length: 20 }, (_, i) => [gunEkle('2026-06-21', -i), HEPSI.slice(1)]));
        const o = oneri({ simdi: yaz, kilinanlar, geceSessizligi: { aktif: true, baslangicSaat: 23, baslangicDakika: 0 } });
        expect(o!.an.getTime()).toBeLessThan(new Date(2026, 5, 21, 23, 0).getTime());
    });

    it.each([
        ['alarm zaten açık', { muhafiz: { aktif: true, matris: sabahAlarminiAc(matris) } }],
        ['hatırlatmalar kapalı', { muhafiz: { aktif: false, matris } }],
        ['bu akşam özel gün', { ozelGundeMi: (g: string) => g === BUGUN }],
        ['yarın özel gün', { ozelGundeMi: (g: string) => g === '2026-12-29' }],
        ['akşam geçti', { simdi: new Date(2026, 11, 28, 23, 58) }],
        ['dört sabah eksik', { kilinanlar: gunler('xxoxoxoooooooooooooo') }],
        ['hiç işaretlemiyor', { kilinanlar: gunler('---------------ooooo') }],
        ['yeni kullanıcı', { kilinanlar: gunler('xxxxxxxxxx') }],
        ['öneri 10 gün önce geldi', { hafiza: gosterimEkle(BOS, 'sabahAlarmi', '2026-12-18') }],
    ])('susar: %s', (_, ek) => {
        expect(oneri(ek)).toBeNull();
    });

    it('özel gündeki sabah sayılmaz', () => {
        expect(isaretsizGunler({ vakit: 'imsak', sonGun: BUGUN, kilinanlar: KACIRAN, ozelGundeMi: () => false })).toHaveLength(6);
        expect(isaretsizGunler({ vakit: 'imsak', sonGun: BUGUN, kilinanlar: KACIRAN, ozelGundeMi: (g) => g >= '2026-12-27' })).toHaveLength(4);
    });
});

describe('öneri hafızası', () => {
    it('30 gün susar, ikinci ret kalıcıdır, kabul edilen dönmez', () => {
        const bir = gosterimEkle(BOS, 'sabahAlarmi', '2026-11-01');
        expect(onerilebilirMi(bir, 'sabahAlarmi', '2026-11-30')).toBe(false);
        expect(onerilebilirMi(bir, 'sabahAlarmi', '2026-12-01')).toBe(true);
        expect(onerilebilirMi(gosterimEkle(bir, 'sabahAlarmi', '2026-12-01'), 'sabahAlarmi', '2027-06-01')).toBe(false);
        expect(onerilebilirMi({ ...BOS, kabuller: { sabahAlarmi: '2026-01-01' } }, 'sabahAlarmi', BUGUN)).toBe(false);
    });

    it('anı geçen plan gösterim sayılır, gelmeyen plan durur, bozuk kayıt boş okunur', () => {
        const ham = { planli: { id: 'sabahAlarmi', gun: BUGUN, anMs: 100 } };
        expect(hafizayiCoz(ham, 200)).toEqual({ gosterimler: { sabahAlarmi: [BUGUN] }, kabuller: {} });
        expect(hafizayiCoz(ham, 50).planli).toEqual(ham.planli);
        expect(hafizayiCoz('bozuk', 0)).toEqual(BOS);
    });
});
