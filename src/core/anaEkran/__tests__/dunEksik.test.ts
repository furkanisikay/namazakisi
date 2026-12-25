import { dunEksikVakitler } from '../dunEksik';
import { NAMAZ_ISIMLERI, NamazAdi } from '../../constants/UygulamaSabitleri';

const kayit = (kilinan: NamazAdi[]) => ({
    tarih: '2026-12-24',
    namazlar: NAMAZ_ISIMLERI.map((namazAdi) => ({ namazAdi, tamamlandi: kilinan.includes(namazAdi), tarih: '2026-12-24' })),
});
const DORT = [NamazAdi.Sabah, NamazAdi.Ogle, NamazAdi.Ikindi, NamazAdi.Aksam];
const temel = { kapandi: false, ozelGun: false, kilmadim: [] };

describe('dunEksikVakitler', () => {
    it('yalnız işaretsiz vakitler sorulur', () => {
        expect(dunEksikVakitler({ ...temel, kayit: kayit(DORT) })).toEqual([NamazAdi.Yatsi]);
        expect(dunEksikVakitler({ ...temel, kayit: kayit([...DORT, NamazAdi.Yatsi]) })).toEqual([]);
    });

    it('gün kapandıysa, özel gündeyse, kayıt okunmadıysa ya da gün boşsa sorulmaz', () => {
        expect(dunEksikVakitler({ ...temel, kayit: kayit(DORT), kapandi: true })).toEqual([]);
        expect(dunEksikVakitler({ ...temel, kayit: kayit(DORT), ozelGun: true })).toEqual([]);
        expect(dunEksikVakitler({ ...temel, kayit: null })).toEqual([]);
        expect(dunEksikVakitler({ ...temel, kayit: kayit([]) })).toEqual([]);
    });

    it('"Kılmadım" denen vakit bir daha sorulmaz', () => {
        expect(dunEksikVakitler({ ...temel, kayit: kayit(DORT.slice(1)), kilmadim: [NamazAdi.Sabah] })).toEqual([NamazAdi.Yatsi]);
    });
});
