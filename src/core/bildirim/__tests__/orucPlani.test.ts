/** Sahur hatırlatma planı (issue #426). Tarihler Diyanet tablosuna bağlı olduğu için sabittir. */
import { Coordinates } from 'adhan';
import { aktifPrayerTimes } from '../../vakit/aktifHesap';
import { ekAdim } from '../../hatirlatma/adimDizisi';
import { ISOTarihiDateNesnesiNeCevir } from '../../utils/TarihYardimcisi';
import { orucPlaniOlustur, ORUC_ID_ONEKI, type OrucPlanAyarlari } from '../orucPlani';

const ISTANBUL = { lat: 41.0082, lng: 28.9784 };
const imsak = (iso: string) => aktifPrayerTimes(new Coordinates(ISTANBUL.lat, ISTANBUL.lng), ISOTarihiDateNesnesiNeCevir(iso)).fajr;
const ayar = (d: Partial<OrucPlanAyarlari> = {}): OrucPlanAyarlari => ({
    aktif: true,
    gunler: { ramazan: false, haftaGunleri: [1, 4], tarihler: [], haric: [] },
    adimlar: [ekAdim(45)],
    ...d,
});
/** Pazartesi 2027-04-05 öğlen. */
const SIMDI = new Date(2027, 3, 5, 12, 0);

describe('orucPlaniOlustur', () => {
    it('kapalıyken boş', () => {
        expect(orucPlaniOlustur(ISTANBUL, ayar({ aktif: false }), SIMDI)).toEqual([]);
    });

    it('yalnız oruç günlerine, imsaktan önceki dakikaya kurar; bugünün geçmiş imsağı atlanır', () => {
        const plan = orucPlaniOlustur(ISTANBUL, ayar(), SIMDI, undefined, { ufukGun: 7 });
        expect(plan.map((p) => p.tarih)).toEqual(['2027-04-08']); // perşembe; bugünün (pazartesi) sahuru geçti
        expect(plan[0].id).toBe(`${ORUC_ID_ONEKI}2027-04-08`);
        expect(plan[0].zaman.getTime()).toBe(imsak('2027-04-08').getTime() - 45 * 60000);
        expect(plan[0].baslik).toContain('Sahur');
    });

    it('çok adımlı planda kimlikler tekil ve kronolojik', () => {
        const plan = orucPlaniOlustur(ISTANBUL, ayar({ adimlar: [ekAdim(60), ekAdim(20)] }), SIMDI, undefined, { ufukGun: 8 });
        expect(plan.map((p) => p.id)).toEqual([
            `${ORUC_ID_ONEKI}2027-04-08`,
            `${ORUC_ID_ONEKI}2027-04-08_20`,
            `${ORUC_ID_ONEKI}2027-04-12`,
            `${ORUC_ID_ONEKI}2027-04-12_20`,
        ]);
        expect(plan.every((p, i) => i === 0 || p.zaman >= plan[i - 1].zaman)).toBe(true);
    });

    it('mazeret günü kapısı ve hariç gün plan dışı kalır', () => {
        const plan = orucPlaniOlustur(
            ISTANBUL,
            ayar({ gunler: { ramazan: false, haftaGunleri: [1, 4], tarihler: [], haric: ['2027-04-12'] } }),
            SIMDI,
            (iso) => iso === '2027-04-08',
            { ufukGun: 14 }
        );
        expect(plan.map((p) => p.tarih)).toEqual(['2027-04-15']);
    });

    it('bayram gününe (Kurban 2027-05-17, pazartesi) hatırlatma kurulmaz', () => {
        const plan = orucPlaniOlustur(ISTANBUL, ayar(), new Date(2027, 4, 14, 12), undefined, { ufukGun: 7 });
        expect(plan.map((p) => p.tarih)).toEqual(['2027-05-20']);
    });

    it('alarm payı aşılınca sonrası kesilir', () => {
        const alarm = ekAdim(45, 'birkez', { alarm: true });
        const plan = orucPlaniOlustur(ISTANBUL, ayar({ adimlar: [alarm] }), SIMDI, undefined, { ufukGun: 30, alarmButcesi: 2 });
        expect(plan).toHaveLength(2);
    });
});
