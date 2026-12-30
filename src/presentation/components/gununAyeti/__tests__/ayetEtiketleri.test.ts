import { tr } from '../../../../core/dil/sozluk/tr';
import type { GosterilenAyet } from '../duvar/useBugununAyeti';
import { ayetZamani } from '../ekran/ayetEtiketleri';

const ayet = (gun: string, baslangic: Date): GosterilenAyet => ({ gun, baslangic, ayet: {} as GosterilenAyet['ayet'] });

it('saati yazılan ayetin günü takvim günüdür: bu sabahki ayete imsaktan sonra "Dün" denmez', () => {
  const simdi = new Date(2026, 11, 30, 7, 1);
  const suanki = ayet('2026-12-30', new Date(2026, 11, 30, 7, 0));
  const zaman = (x: GosterilenAyet, siklik: 1 | 'gun') => ayetZamani(x, suanki, siklik, tr, simdi);
  expect(zaman(ayet('2026-12-29', new Date(2026, 11, 30, 6, 0)), 1)).toBe('06:00');
  expect(zaman(ayet('2026-12-29', new Date(2026, 11, 29, 23, 0)), 1)).toBe('Dün 23:00');
  expect(zaman(ayet('2026-12-29', new Date(2026, 11, 29, 6, 50)), 'gun')).toBe('Dün');
});
