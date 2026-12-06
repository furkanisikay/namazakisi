import { anahtardanAy, anahtardanAyBasi, ayGezinmesiHesapla, tarihtenAyAnahtari } from '../ayGezinmesi';

describe('ayGezinmesi', () => {
  test('ay anahtarı yıl sınırında doğru döner', () => {
    const ocak = tarihtenAyAnahtari('2027-01-15');
    expect(anahtardanAy(ocak - 1)).toEqual({ yil: 2026, ay: 11 });
    expect(anahtardanAyBasi(ocak - 1)).toBe('2026-12-01');
  });

  test('ilk kaydın ayından eskiye ve bu aydan ileriye gidilmez', () => {
    const buAy = tarihtenAyAnahtari('2026-12-04');
    const enEski = tarihtenAyAnahtari('2026-10-20');
    expect(ayGezinmesiHesapla(buAy, { enEski, buAy })).toEqual({ onceki: buAy - 1, sonraki: null, buAydaMi: true });
    expect(ayGezinmesiHesapla(enEski, { enEski, buAy })).toEqual({ onceki: null, sonraki: enEski + 1, buAydaMi: false });
  });

  test('kayıt yokken (alt sınır bu ay) iki ok da kapalı', () => {
    const buAy = tarihtenAyAnahtari('2026-12-04');
    expect(ayGezinmesiHesapla(buAy, { enEski: buAy, buAy })).toEqual({ onceki: null, sonraki: null, buAydaMi: true });
  });
});
