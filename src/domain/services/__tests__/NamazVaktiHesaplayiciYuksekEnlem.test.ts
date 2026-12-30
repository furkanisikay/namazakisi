/**
 * Yüksek enlem: gerçek adhan hesabıyla (mock yok). Kutup dairesinin ötesinde vakit
 * hesaplanamayabilir, yaz gecelerinde yatsı takvim gününü aşabilir.
 */
import { Coordinates } from 'adhan';
import { aktifPrayerTimes } from '../../../core/vakit/aktifHesap';
import { muhafizTeslimPlaniOlustur, muhafizVakitleriniHesapla } from '../../../core/muhafiz/muhafizTeslimPlani';
import { vakitBildirimPlaniOlustur } from '../../../core/bildirim/vakitBildirimPlani';
import { matrisKur } from '../../../core/bildirim/__tests__/defterFikstur';
import { widgetVerisiOlustur } from '../../../core/widget/widgetYuku';
import { NamazVaktiHesaplayiciServisi } from '../NamazVaktiHesaplayiciServisi';

const MURMANSK = { lat: 68.97, lng: 33.08 };

const bilgiAl = (yer: { lat: number; lng: number }, an: Date) => {
    jest.setSystemTime(an);
    const servis = NamazVaktiHesaplayiciServisi.getInstance();
    servis.yapilandir({ latitude: yer.lat, longitude: yer.lng });
    return servis.getSuankiVakitBilgisi();
};
const vakitler = (yer: { lat: number; lng: number }, gun: Date) => aktifPrayerTimes(new Coordinates(yer.lat, yer.lng), gun);

beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());

it.each([
    ['yaz', 5],
    ['kış', 11],
])('kutup dairesinin ötesinde günün hiçbir saatinde fırlatmaz (%s)', (_ad, ay) => {
    for (let saat = 0; saat < 24; saat++) {
        const bilgi = bilgiAl(MURMANSK, new Date(2026, ay, 20, saat, 30));
        if (bilgi) {
            expect(Number.isFinite(bilgi.saat.getTime())).toBe(true);
            expect(Number.isFinite(bilgi.giris.getTime())).toBe(true);
            expect(Number.isFinite(bilgi.kalanSureMs)).toBe(true);
        }
    }
});

it.each([
    ['yaz', '2026-06-20', 5],
    ['kış', '2026-12-20', 11],
])('kutup dairesinin ötesinde planlar geçersiz ana bildirim kurmaz (%s)', (_ad, gun, ay) => {
    for (let saat = 0; saat < 24; saat += 3) {
        const simdi = new Date(2026, ay, 20, saat, 30);
        const muhafiz = muhafizTeslimPlaniOlustur({ matris: matrisKur(), vakitler: muhafizVakitleriniHesapla(MURMANSK, simdi, { yarininImsagi: true }), simdi });
        const vakit = vakitBildirimPlaniOlustur(MURMANSK, { imsak: true, ogle: true, ikindi: true, aksam: true, yatsi: true }, simdi);
        expect([...muhafiz, ...vakit].filter((a) => !Number.isFinite(a.zaman.getTime()))).toEqual([]);
    }
    expect(() => widgetVerisiOlustur(MURMANSK, gun)).not.toThrow();
});

describe('yatsı gece yarısından sonra giriyorsa', () => {
    // Yatsının yerel gece yarısını aştığı gün, makinenin saat diliminden bağımsız bulunur:
    // boylam kaydırılınca güneş aynı enlemde aynı yolu başka saatte çizer.
    const yerelBoylam = -(new Date(2026, 5, 20).getTimezoneOffset() / 4) - 25;
    const yer = { lat: 48, lng: yerelBoylam };
    const dunGun = new Date(2026, 5, 20, 12);
    const dun = vakitler(yer, dunGun);
    const bugun = vakitler(yer, new Date(2026, 5, 21, 12));

    it('yatsı girene dek vakit dünün akşamıdır', () => {
        expect(dun.isha.getDate()).toBe(21);
        const gecis = new Date(dun.isha.getTime() - 60_000);
        const bilgi = bilgiAl(yer, gecis);
        expect(bilgi).toMatchObject({ vakit: 'aksam', sonrakiVakitAdi: 'yatsi' });
        expect(bilgi!.giris).toEqual(dun.maghrib);
        expect(bilgi!.saat).toEqual(dun.isha);
    });

    it('yatsı girince vakit yatsıdır', () => {
        const bilgi = bilgiAl(yer, new Date(dun.isha.getTime() + 60_000));
        expect(bilgi).toMatchObject({ vakit: 'yatsi', sonrakiVakitAdi: 'imsak' });
        expect(bilgi!.saat).toEqual(bugun.fajr);
    });

    it('muhafız planında süren akşam dünün tarihiyle başta durur', () => {
        const plan = muhafizVakitleriniHesapla(yer, new Date(dun.isha.getTime() - 60_000));
        expect(plan.slice(0, 2)).toEqual([
            { vakit: 'aksam', giris: dun.maghrib, cikis: dun.isha, tarih: '2026-06-20' },
            { vakit: 'yatsi', giris: dun.isha, cikis: bugun.fajr, tarih: '2026-06-20' },
        ]);
    });
});
