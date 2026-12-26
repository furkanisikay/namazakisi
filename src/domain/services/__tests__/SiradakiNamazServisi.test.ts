import { bugunuAl, gunEkle } from '../../../core/utils/TarihYardimcisi';

const mockSuan = jest.fn();
const mockKilinan = jest.fn();
jest.mock('../../../data/local/LocalNamazServisi', () => ({ kilinanVakitleriAl: (g: string) => mockKilinan(g) }));
jest.mock('../NamazVaktiHesaplayiciServisi', () => ({
  NamazVaktiHesaplayiciServisi: {
    getInstance: () => ({
      getSuankiVakitBilgisi: () => mockSuan(),
      getKonfig: () => ({ latitude: 41.0082, longitude: 28.9784 }),
      getGunlukVakitler: (t: Date) => {
        const saat = (h: number, d: number) => new Date(t.getFullYear(), t.getMonth(), t.getDate(), h, d);
        return { imsak: mockImsak(t), gunes: saat(8, 20), ogle: saat(13, 10), ikindi: saat(15, 27), aksam: saat(17, 49), yatsi: saat(19, 12) };
      },
    }),
  },
}));
const mockImsak = jest.fn();

import { siradakiNamaziBul } from '../SiradakiNamazServisi';

beforeEach(() => {
  mockKilinan.mockReset().mockResolvedValue([]);
  mockImsak.mockReset().mockImplementation((t: Date) => new Date(t.getFullYear(), t.getMonth(), t.getDate(), 0, 0));
});

describe('siradakiNamaziBul', () => {
  it('süren vaktin namazını giriş saatiyle verir', async () => {
    mockSuan.mockReturnValue({ vakit: 'ikindi' });
    await expect(siradakiNamaziBul(true)).resolves.toMatchObject({ id: 'ikindi', gun: bugunuAl(), saat: '15:27', saatler: { ogle: '13:10', ikindi: '15:27', aksam: '17:49', yatsi: '19:12' } });
  });
  it('gece yarısından sonra namaz günü dündür', async () => {
    mockImsak.mockImplementation((t: Date) => new Date(t.getFullYear(), t.getMonth(), t.getDate(), 23, 59, 59, 999));
    mockSuan.mockReturnValue({ vakit: 'yatsi' });
    const dun = gunEkle(bugunuAl(), -1);
    await expect(siradakiNamaziBul(true)).resolves.toMatchObject({ id: 'yatsi', gun: dun });
    expect(mockKilinan).toHaveBeenCalledWith(dun);
  });
  it('bayram sabahı bayram namazını kendi saatiyle verir', async () => {
    jest.useFakeTimers({ now: new Date(2026, 4, 27, 5, 0), doNotFake: ['nextTick', 'setImmediate'] });
    mockSuan.mockReturnValue({ vakit: 'gunes' });
    mockKilinan.mockResolvedValue(['Sabah', 'İmsak']);
    try {
      const s = await siradakiNamaziBul(false);
      expect(s).toMatchObject({ id: 'bayram', gun: '2026-05-27' });
      expect(s?.saat).toMatch(/^\d\d:\d\d$/);
    } finally {
      jest.useRealTimers();
    }
  });
  it.each([
    ['arefeden önceki gün, yatsı kılındı: sıradaki sabahta tekbir var', 25, ['yatsi'], ['sabah']],
    ['bayramın dördüncü günü ikindiden sonra tekbir biter', 30, [], ['sabah', 'ogle', 'cuma', 'ikindi']],
    ['bayramdan sonraki gün tekbir yok', 31, [], []],
  ])('teşrik: %s', async (_, gun, kilinan, tesrik) => {
    jest.useFakeTimers({ now: new Date(2026, 4, gun, 21, 0), doNotFake: ['nextTick', 'setImmediate'] });
    mockSuan.mockReturnValue({ vakit: 'yatsi' });
    mockKilinan.mockResolvedValue(kilinan);
    try {
      expect((await siradakiNamaziBul(false))?.tesrik).toEqual(tesrik);
    } finally {
      jest.useRealTimers();
    }
  });
  it('konum yoksa null', async () => {
    mockSuan.mockReturnValue(null);
    await expect(siradakiNamaziBul(false)).resolves.toBeNull();
  });
});
