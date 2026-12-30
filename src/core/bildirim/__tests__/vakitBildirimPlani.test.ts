/** "Vakit girdi" planı: gerçek adhan, `simdi` enjekte. */
import { Coordinates } from 'adhan';
import { aktifPrayerTimes } from '../../vakit/aktifHesap';
import { vakitBildirimPlaniOlustur } from '../vakitBildirimPlani';

const HEPSI = { imsak: true, ogle: true, ikindi: true, aksam: true, yatsi: true };
/** Yatsısı yazın yerel gece yarısını aşan yer: koşulan saat dilimi ne olursa olsun 21 Haziran yatsısı 22 Haziran'a düşer. */
const geceYarisiniAsanYer = () => {
    const gun = new Date(2026, 5, 21);
    for (let lng = -180; lng < 180; lng += 5) {
        const pt = aktifPrayerTimes(new Coordinates(52.5, lng), gun);
        const gece = new Date(2026, 5, 22, 0, 0).getTime();
        const imsak = aktifPrayerTimes(new Coordinates(52.5, lng), new Date(2026, 5, 22)).fajr.getTime();
        if (pt.isha.getTime() > gece + 20 * 60_000 && pt.isha.getTime() < imsak && pt.maghrib.getTime() < gece) {
            return { yer: { lat: 52.5, lng }, yatsi: pt.isha };
        }
    }
    throw new Error('uygun boylam yok');
};

it('gece yarısından sonra giren yatsı, plan gece yarısından sonra kurulunca da kalır', () => {
    const { yer, yatsi } = geceYarisiniAsanYer();
    const plan = vakitBildirimPlaniOlustur(yer, HEPSI, new Date(2026, 5, 22, 0, 5));
    expect(plan[0]).toMatchObject({ id: 'vakit_bildirim_yatsi_2026-06-21', vakit: 'yatsi', zaman: yatsi });
});

it('dün özel günse o yatsı kurulmaz; gündüz kurulan planda düne ait kayıt yoktur', () => {
    const { yer } = geceYarisiniAsanYer();
    const atla = vakitBildirimPlaniOlustur(yer, HEPSI, new Date(2026, 5, 22, 0, 5), (iso) => iso === '2026-06-21');
    expect(atla.some((k) => k.id.endsWith('2026-06-21'))).toBe(false);
    const gunduz = vakitBildirimPlaniOlustur({ lat: 41, lng: 29 }, HEPSI, new Date(2026, 9, 13, 9, 0));
    expect(gunduz.some((k) => k.id.endsWith('2026-10-12'))).toBe(false);
});
