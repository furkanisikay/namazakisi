import { Coordinates } from 'adhan';
import { aktifPrayerTimes } from '../../vakit/aktifHesap';
import { sehirAni } from '../sehirAni';

const ISTANBUL = { lat: 41.0082, lng: 28.9784 };
const ERZURUM = { lat: 39.9043, lng: 41.2679 };
const ogleSonrasi = (() => {
  const gun = new Date(2027, 1, 9);
  return new Date(aktifPrayerTimes(new Coordinates(ERZURUM.lat, ERZURUM.lng), gun).dhuhr.getTime() + 60000);
})();

describe('sehirAni', () => {
  it('sıradaki vaktin evdeki saatle farkını söyler', () => {
    const an = sehirAni(ERZURUM, { ilce: 'Palandöken', il: 'Erzurum' }, ISTANBUL, ogleSonrasi);
    expect(an?.baslik).toMatch(/^İkindi burada \d+ dk erken$/);
    expect(an?.govde).toMatch(/^Erzurum \d\d:\d\d, evde \d\d:\d\d$/);
    expect(an?.farkDk).toBeLessThan(-30);
  });

  it('eve yakın yerde (fark 5 dk altı) susar', () => {
    expect(sehirAni({ lat: 40.99, lng: 29.03 }, { ilce: 'Kadıköy', il: 'İstanbul' }, ISTANBUL, ogleSonrasi)).toBeNull();
  });

  it('yatsı girdikten sonra ertesi sabaha bakar', () => {
    const gece = new Date(2027, 1, 9, 23, 0);
    expect(sehirAni(ERZURUM, { ilce: '', il: 'Erzurum' }, ISTANBUL, gece)?.baslik).toMatch(/^Sabah burada/);
  });
});
