import { geceSorusuPlaniOlustur } from '../geceSorusuPlani';
import { muhafizVakitleriniHesapla, vakitTeslimAdaylari } from '../../muhafiz/muhafizTeslimPlani';
import { ISTANBUL, matrisKur } from '../../bildirim/__tests__/defterFikstur';

const AKSAM = new Date(2026, 9, 13, 20, 0, 0);
const GUN = '2026-10-13';
const DK = 60_000;
/** Geceyi sessiz tutan ayar: yatsı hatırlatmaları gece yarısından önce biter. */
const GECE = { aktif: true, baslangicSaat: 23, baslangicDakika: 0 };

const kur = (ust: Partial<Parameters<typeof geceSorusuPlaniOlustur>[0]> = {}) =>
    geceSorusuPlaniOlustur({
        koordinat: ISTANBUL,
        simdi: AKSAM,
        muhafiz: { aktif: true, matris: matrisKur() },
        geceSessizligi: GECE,
        yatsiKilindiMi: () => false,
        gunAtlanirMi: () => false,
        ...ust,
    });

describe('geceSorusuPlaniOlustur', () => {
    const yatsi = muhafizVakitleriniHesapla(ISTANBUL, AKSAM).find((v) => v.vakit === 'yatsi')!;

    it('gecede TEK soru: son yatsı hatırlatmasından 20 dk sonra, imsağa bir saatten çok kala', () => {
        const plan = kur();
        expect(plan).toHaveLength(1);
        expect(plan[0]).toMatchObject({ gun: GUN, kimlik: `gun_sonu_hatirlatici_gece_${GUN}` });
        expect(plan[0].an.getTime()).toBeGreaterThan(yatsi.giris.getTime() + 20 * DK);
        expect(plan[0].an.getTime()).toBeLessThanOrEqual(yatsi.cikis.getTime() - 60 * DK);
    });

    it('yatsı işaretliyse, özel gündeyse ya da muhafız kapalıysa soru yok', () => {
        expect(kur({ yatsiKilindiMi: () => true })).toEqual([]);
        expect(kur({ gunAtlanirMi: () => true })).toEqual([]);
        expect(kur({ muhafiz: { aktif: false, matris: matrisKur() } })).toEqual([]);
        expect(kur({ muhafiz: null })).toEqual([]);
    });

    it('zamanı geçen soru yeniden kurulmaz', () => {
        const an = kur()[0].an;
        expect(kur({ simdi: new Date(an.getTime() - DK) })).toHaveLength(1);
        expect(kur({ simdi: new Date(an.getTime() + DK) }).filter((s) => s.gun === GUN)).toEqual([]);
    });

    it('son hatırlatma imsağa yakınsa sorulmaz (o aralık gün sonu hatırlatmasınındır)', () => {
        const adaylar = vakitTeslimAdaylari(matrisKur(), yatsi, yatsi.giris).map((a) => a.zaman.getTime());
        const son = Math.max(...adaylar);
        const beklenen = son + 20 * DK <= yatsi.cikis.getTime() - 60 * DK ? 1 : 0;
        expect(kur({ geceSessizligi: undefined })).toHaveLength(beklenen);
    });
});
