import * as plan from '../../muhafiz/muhafizTeslimPlani';
import { aktifHesapAyariniKur, aktifHesapSifirla } from '../../vakit/aktifHesap';
import { vakitAraligi } from '../vakitAraligi';

const IST = { lat: 41.0082, lng: 28.9784 };

afterEach(() => {
    aktifHesapSifirla();
    jest.restoreAllMocks();
});

it('bir günün vakitleri bir kez hesaplanır; sonuç aynıdır', () => {
    const casus = jest.spyOn(plan, 'muhafizVakitleriniHesapla');
    const ogle = vakitAraligi(IST, '2026-03-10', 'ogle')!;
    const ikindi = vakitAraligi(IST, '2026-03-10', 'ikindi')!;
    expect(vakitAraligi(IST, '2026-03-10', 'ogle')).toEqual(ogle);
    expect(ogle.cikis).toBe(ikindi.giris);
    expect(casus).toHaveBeenCalledTimes(1);
});

it('gün, konum ya da hesap ayarı değişince eski saat dönmez', () => {
    const once = vakitAraligi(IST, '2026-03-10', 'ikindi')!;
    expect(vakitAraligi(IST, '2026-03-11', 'ikindi')!.giris).not.toBe(once.giris);
    expect(vakitAraligi({ lat: 39.93, lng: 32.86 }, '2026-03-10', 'ikindi')!.giris).not.toBe(once.giris);
    aktifHesapAyariniKur({ profil: 'diyanet', ikindi: 'sani' });
    expect(vakitAraligi(IST, '2026-03-10', 'ikindi')!.giris).toBeGreaterThan(once.giris);
});
