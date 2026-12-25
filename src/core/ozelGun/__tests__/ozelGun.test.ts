import { gunEkle } from '../../utils/TarihYardimcisi';
import { aktifHesapAyariniKur, aktifHesapSifirla } from '../../vakit/aktifHesap';
import { aktifDiliKur, aktifDilSifirla } from '../../dil/aktifDil';
import { bayramNamaziSaati } from '../bayramNamazi';
import { tesrikSirasi, tesrikVaktiMi } from '../tesrik';
import { diyanetTakvimiMi, gununBildirimi, gununKartlari, teravihGecesiMi } from '../gununKartlari';
import { vakitBildirimPlaniOlustur } from '../../bildirim/vakitBildirimPlani';

const ISTANBUL = { lat: 41.0082, lng: 28.9784 };
const HEPSI_KAPALI = { imsak: false, ogle: false, ikindi: false, aksam: false, yatsi: false };
const VAKITLER = ['imsak', 'ogle', 'ikindi', 'aksam', 'yatsi'];

afterEach(() => {
  aktifHesapSifirla();
  aktifDilSifirla();
});

describe('bayram namazı saati', () => {
  // Diyanet'in ilan ettiği saatler (kaynak belgesi: 2026-12-25-bayram-teravih-tesrik-kaynak.md).
  it.each([
    ['2026-03-20', 'İstanbul', 41.0082, 28.9784, '07:39'],
    ['2026-03-20', 'Adana', 37.0, 35.3213, '07:12'],
    ['2026-03-20', 'Iğdır', 39.9237, 44.045, '06:38'],
    ['2026-03-20', 'Edirne', 41.6771, 26.5557, '07:49'],
    ['2026-03-20', 'İzmir', 38.4237, 27.1428, '07:45'],
    ['2026-05-27', 'İstanbul', 41.0082, 28.9784, '06:12'],
    ['2026-05-27', 'Ankara', 39.9334, 32.8597, '05:59'],
    ['2026-05-27', 'Hakkari', 37.5744, 43.7408, '05:20'],
    ['2026-05-27', 'Muğla', 37.2153, 28.3636, '06:23'],
  ])('%s %s ilanla en çok 2 dakika ayrışır', (iso, _il, lat, lng, ilan) => {
    const [s, d] = ilan.split(':').map(Number);
    const [y, a, g] = iso.split('-').map(Number);
    // İlan Türkiye saatidir (UTC+3); makinenin saat diliminden bağımsız karşılaştır.
    const beklenen = Date.UTC(y, a - 1, g, s - 3, d);
    const hesap = bayramNamaziSaati({ lat, lng }, iso);
    expect(Math.abs((hesap?.getTime() ?? 0) - beklenen)).toBeLessThanOrEqual(2 * 60000);
  });
  it('güneşin 5 dereceye çıkmadığı yerde saat uydurulmaz', () => {
    expect(bayramNamaziSaati({ lat: 69.65, lng: 18.96 }, '2026-12-25')).toBeNull();
  });
});

describe('teşrik tekbiri', () => {
  it('arefe sabahından dördüncü gün ikindisine 23 vakit, sırasıyla', () => {
    const siralar: (number | null)[] = [];
    for (let g = -1; g < 6; g++) for (const v of VAKITLER) siralar.push(tesrikSirasi(gunEkle('2026-05-26', g), v));
    expect(siralar.filter((s) => s !== null)).toEqual(Array.from({ length: 23 }, (_, i) => i + 1));
    expect(tesrikSirasi('2026-05-26', 'imsak')).toBe(1);
    expect(tesrikSirasi('2026-05-30', 'ikindi')).toBe(23);
    expect(tesrikVaktiMi('2026-05-30', 'aksam')).toBe(false);
  });
  it('Ramazan Bayramı arefesinde ve güneş vaktinde yoktur', () => {
    expect(tesrikVaktiMi('2026-03-19', 'ogle')).toBe(false);
    expect(tesrikVaktiMi('2026-05-27', 'gunes')).toBe(false);
  });
});

describe('teravih geceleri', () => {
  it('ilk oruçtan önceki gece başlar, arefe gecesi yoktur', () => {
    expect(teravihGecesiMi('2027-02-06')).toBe(false);
    expect(teravihGecesiMi('2027-02-07')).toBe(true);
    expect(teravihGecesiMi('2027-03-07')).toBe(true);
    expect(teravihGecesiMi('2027-03-08')).toBe(false);
  });
});

describe('ana ekran kartları', () => {
  const kart = (gun: string, vakit: string, takvimGunu = gun, kilindi = false) => gununKartlari({ gun, takvimGunu, vakit, kilindi, konum: ISTANBUL });
  it('arefe ikindisinden sonra yarının bayram namazı; gece yarısını geçince "yarın" düşer', () => {
    expect(kart('2026-03-19', 'ogle')).toEqual([]);
    expect(kart('2026-03-19', 'ikindi')).toEqual([{ tur: 'bayram', saat: expect.any(String), yarin: true, one: false }]);
    expect(kart('2026-03-19', 'yatsi', '2026-03-20')).toEqual([{ tur: 'bayram', saat: expect.any(String), yarin: false, one: false }]);
  });
  it('bayram sabahı öğleye kadar; ikinci gün yoktur', () => {
    expect(kart('2026-03-20', 'imsak').map((k) => k.tur)).toEqual(['bayram']);
    expect(kart('2026-03-20', 'gunes').map((k) => k.tur)).toEqual(['bayram']);
    expect(kart('2026-03-20', 'ogle')).toEqual([]);
    expect(kart('2026-03-21', 'imsak')).toEqual([]);
  });
  it('Kurban Bayramı sabahında bayram namazı ve teşrik birlikte', () => {
    expect(kart('2026-05-27', 'imsak')).toEqual([
      { tur: 'bayram', saat: expect.any(String), yarin: false, one: false },
      { tur: 'tesrik', sira: 6, one: false },
    ]);
  });
  it('teravih yalnız yatsı vaktinde; sıradan günde kart yok', () => {
    expect(kart('2027-02-07', 'aksam')).toEqual([]);
    expect(kart('2027-02-07', 'yatsi')).toEqual([{ tur: 'teravih', one: false }]);
    expect(VAKITLER.flatMap((v) => kart('2026-07-01', v))).toEqual([]);
  });
  it('tam yapılacağı anda öne geçer: bayram güneş doğunca, tekbir ve teravih farz kılınınca', () => {
    expect(kart('2026-05-27', 'gunes').map((k) => k.one)).toEqual([true]);
    expect(kart('2026-05-27', 'imsak', undefined, true).map((k) => [k.tur, k.one])).toEqual([['bayram', false], ['tesrik', true]]);
    expect(kart('2027-02-07', 'yatsi', undefined, true).map((k) => k.one)).toEqual([true]);
  });
});

describe('vakit bildirimi', () => {
  const plan = (gun: string, ayar = HEPSI_KAPALI as Parameters<typeof vakitBildirimPlaniOlustur>[1], atla?: (g: string) => boolean) => {
    const [y, a, g] = gun.split('-').map(Number);
    return vakitBildirimPlaniOlustur(ISTANBUL, ayar, new Date(y, a - 1, g, 0, 0), atla).filter((k) => k.id.endsWith(gun));
  };
  it('vakit bildirimi kapalı olana yalnız arefe öğlesi ve bayramdan önceki yatsı gider (imsakta uyandırmaz)', () => {
    const gunler = [-1, 0, 1, 2, 3, 4].flatMap((g) => plan(gunEkle('2026-05-26', g)).map((k) => k.id));
    expect(gunler).toEqual(['vakit_bildirim_ogle_2026-05-26', 'vakit_bildirim_yatsi_2026-05-26']);
    expect(plan('2026-03-19').map((k) => k.vakit)).toEqual(['yatsi']);
    expect(plan('2026-03-20')).toEqual([]);
  });
  it('açık vakitlerde her bildirim o günün saatini ve sözlerini taşır', () => {
    const k = plan('2026-05-26', { imsak: true, ogle: true, ikindi: true, aksam: true, yatsi: true });
    expect(k.map((x) => x.vakit)).toEqual(VAKITLER);
    expect(k[1].govde).toMatch(/^Teşrik tekbiri: Allâhü ekber/);
    expect(k[4].govde).toMatch(/^Yarın: Bayram namazı \d\d:\d\d\nTeşrik tekbiri: /);
  });
  it('anahtar kapalıysa hiçbiri gelmez', () => {
    expect(plan('2026-05-26', { ...HEPSI_KAPALI, bayramTesrik: false })).toEqual([]);
    expect(plan('2026-05-26', { ...HEPSI_KAPALI, ogle: true, bayramTesrik: false })).toEqual([expect.not.objectContaining({ govde: expect.anything() })]);
  });
  it('teravih yalnız açık olan yatsı bildirimine eklenir', () => {
    expect(plan('2027-02-07')).toEqual([]);
    expect(plan('2027-02-07', { ...HEPSI_KAPALI, yatsi: true })[0].govde).toMatch(/^Teravih: /);
  });
  it('hatırlatmalara ara verilen günde gelmez', () => {
    expect(plan('2026-05-26', HEPSI_KAPALI, () => true)).toEqual([]);
  });
  it('Diyanet dışındaki takvimde bildirim yok (bayram bir gün oynayabilir)', () => {
    aktifHesapAyariniKur({ profil: 'mwl' });
    expect(diyanetTakvimiMi()).toBe(false);
    expect(gununBildirimi('2026-05-26', 'ogle', ISTANBUL)).toBeNull();
  });
  it('Arap harfli dilde okunuş değil Arapça yazılır', () => {
    aktifDiliKur('ar');
    expect(gununBildirimi('2026-05-26', 'ogle', ISTANBUL)?.govde).not.toMatch(/[A-Za-z]/);
  });
});
