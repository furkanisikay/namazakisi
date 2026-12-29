import { aktifDiliKur, aktifDilSifirla } from '../../dil/aktifDil';
import { dunyaYukuOlustur } from '../dunyaYuku';

const GUN = new Date(2026, 11, 26);
const ISTANBUL = { lat: 41.0082, lng: 28.9784 };
const NEWYORK = { lat: 40.7128, lng: -74.006 };

afterEach(aktifDilSifirla);

it('akşam doğudan gelir, batıya gider; farklar tasarım tablosuyla uyuşur', () => {
  const y = dunyaYukuOlustur(ISTANBUL, GUN);
  expect([y.enlem, y.boylam, y.siz, y.dua]).toEqual([41, 29, 'Siz', 'Allah kabul etsin']);
  const aksam = (ad: string) => y.sehirler.find((s) => s.ad === ad)!.f[4];
  expect(Math.abs(aksam('Tahran’da') - -82)).toBeLessThanOrEqual(3);
  expect(Math.abs(aksam('Rabat’ta') - 156)).toBeLessThanOrEqual(6);
  expect(y.sehirler.some((s) => s.ad === 'İstanbul’da' || s.ad === 'New York’ta')).toBe(false);
  expect(y.sehirler.every((s) => s.f.length === 6 && s.f.every((d) => Math.abs(d) <= 720))).toBe(true);
});

it('Türkçe ekler doğru, öbür dilde hazır çeviriler birleşir', () => {
  expect(dunyaYukuOlustur(ISTANBUL, GUN).metin.ikindi).toEqual({
    ad: 'İkindi', icin: 'İkindi için kalan', kalan: 'İkindiye kalan', kildim: 'İkindiyi kıldım', kilindi: 'İkindi kılındı',
  });
  aktifDiliKur('en');
  const en = dunyaYukuOlustur(ISTANBUL, GUN);
  expect(en.metin.aksam.kalan).toBe('Maghrib · Starts in');
  expect(en.sehirler.some((s) => s.ad === '· \u2068Tehran\u2069')).toBe(true);
  expect(JSON.stringify(en)).not.toMatch(/[ğışİĞŞ]/);
});

it('her kıtada iki yanda da şehir var, kutup ve tarih çizgisi kırmaz', () => {
  for (const k of [ISTANBUL, NEWYORK, { lat: -6.2, lng: 106.8 }, { lat: -36.8, lng: 174.8 }, { lat: 34, lng: -118 }]) {
    const f = dunyaYukuOlustur(k, new Date(2027, 5, 21)).sehirler.map((s) => s.f[2]);
    expect(f.some((d) => d < 0)).toBe(true);
    expect(f.some((d) => d > 0)).toBe(true);
  }
  expect(dunyaYukuOlustur({ lat: 69.6, lng: 18.9 }, new Date(2027, 5, 21)).sehirler).toEqual([]);
});
