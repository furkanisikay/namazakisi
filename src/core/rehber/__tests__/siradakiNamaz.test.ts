import { OZEL_GUNLER, RAMAZAN_ARALIKLARI } from '../../samimiyet/ozelGunler';
import { gunEkle } from '../../utils/TarihYardimcisi';
import { siradakiNamaz } from '../siradakiNamaz';

// 2026-12-24 perşembe, 25 cuma
const sor = (vakit: Parameters<typeof siradakiNamaz>[0]['vakit'], kilinan: string[] = [], gun = '2026-12-24', kadin = false) =>
  siradakiNamaz({ gun, vakit, kilinan, kadin });

describe('rehberin açıldığı namaz', () => {
  it('süren vaktin namazıdır; kılındıysa sıradaki', () => {
    expect(sor('ikindi').id).toBe('ikindi');
    expect(sor('ikindi', ['ogle', 'ikindi']).id).toBe('aksam');
    expect(sor('gunes').id).toBe('ogle');
    expect(sor('gunes', ['ogle']).id).toBe('ogle');
  });
  it('yatsı kılındıysa ertesi günün sabahıdır', () => {
    expect(sor('yatsi')).toEqual({ id: 'yatsi', vakit: 'yatsi', ertesiGun: false });
    expect(sor('yatsi', ['yatsi'])).toEqual({ id: 'sabah', vakit: 'imsak', ertesiGun: true });
  });
  it('Ramazan gecelerinde yatsıdan sonra teravihtir: ilk oruçtan önceki akşam başlar, son oruç akşamı yoktur', () => {
    const { baslangic, bitis } = RAMAZAN_ARALIKLARI[RAMAZAN_ARALIKLARI.length - 1];
    const gece = (gun: string) => sor('yatsi', ['yatsi'], gun).id;
    expect([gunEkle(baslangic, -2), gunEkle(baslangic, -1), gunEkle(bitis, -1), bitis].map(gece)).toEqual(['sabah', 'teravih', 'teravih', 'sabah']);
    expect(sor('yatsi', [], baslangic).id).toBe('yatsi');
  });
  it('cuma günü öğlenin yerini cuma alır, kadın figürde öğle kalır', () => {
    expect(sor('gunes', [], '2026-12-25').id).toBe('cuma');
    expect(sor('ogle', [], '2026-12-25').id).toBe('cuma');
    expect(sor('ogle', [], '2026-12-25', true).id).toBe('ogle');
    expect(sor('ikindi', [], '2026-12-25').id).toBe('ikindi');
  });
  it('bayram sabahı güneşten sonra bayram namazıdır, yalnız ilk gün', () => {
    const bayram = OZEL_GUNLER.filter((g) => /Bayrami$/.test(g.tur)).map((g) => g.tarih);
    expect(bayram.length).toBeGreaterThan(3);
    const acilan = bayram.map((g) => sor('gunes', [], g).id);
    expect(acilan[0]).toBe('bayram');
    expect(acilan[1]).not.toBe('bayram');
    expect(sor('imsak', [], bayram[0]).id).toBe('sabah');
    expect(sor('imsak', ['imsak'], bayram[0]).id).toBe('bayram');
  });
});
