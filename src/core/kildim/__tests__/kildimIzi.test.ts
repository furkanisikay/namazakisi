import { NamazAdi } from '../../constants/UygulamaSabitleri';
import { hatirlatmaIziIsle, IZ_AZAMI_GUN, kildimIziIsle, type HatirlatmaIzDefteri } from '../kildimIzi';

const iz = { an: 1000, kaynak: 'bildirim' };

describe('kildimIziIsle', () => {
    it('yazar, siler; boşalan günü ve bozuk kaydı bırakmaz', () => {
        const d = kildimIziIsle('bozuk', '2026-12-28', [NamazAdi.Ogle], iz);
        expect(d).toEqual({ '2026-12-28': { [NamazAdi.Ogle]: iz } });
        expect(kildimIziIsle(d, '2026-12-28', [NamazAdi.Ogle], null)).toEqual({});
    });

    it('en eski günler düşer', () => {
        let d = {};
        for (let i = 0; i <= IZ_AZAMI_GUN; i++) {
            const tarih = new Date(Date.UTC(2026, 0, 1 + i)).toISOString().slice(0, 10);
            d = kildimIziIsle(d, tarih, [NamazAdi.Ogle], iz);
        }
        expect(Object.keys(d)).toHaveLength(IZ_AZAMI_GUN);
        expect(d).not.toHaveProperty('2026-01-01');
    });
});

describe('hatirlatmaIziIsle', () => {
    const T = Date.UTC(2026, 11, 28, 10);
    const kimlik = (dk: number) => `muhafiz_2026-12-28_vakit_ogle_seviye_1_dk_${dk}`;

    it('ilk geliş korunur, son görülme ilerler; iOS saniyesi ms olur', () => {
        const ilk = hatirlatmaIziIsle(null, [{ id: kimlik(25), date: T / 1000 }], T + 60_000);
        expect(ilk).toEqual({ '2026-12-28': { ogle: { ilk: T, son: T + 60_000 } } });
        const sonra = hatirlatmaIziIsle(ilk, [{ id: kimlik(3), date: T + 900_000 }], T + 960_000) as HatirlatmaIzDefteri;
        expect(sonra['2026-12-28'].ogle).toEqual({ ilk: T, son: T + 960_000 });
    });

    it('muhafız planı dışındaki bildirimde yazma yok', () => {
        expect(hatirlatmaIziIsle({}, [{ id: 'gun_sonu_2026-12-28', date: T }], T)).toBeNull();
    });
});
