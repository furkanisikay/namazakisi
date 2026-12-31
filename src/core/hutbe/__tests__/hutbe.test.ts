import { arsiveKat, BOS_ARSIV, hutbeAcikMi, hutbeIndirilsinMi, hutbeOkunuyorMu, hutbePaketiniCoz, ozKartlari, paragrafiBol, sonCuma, soruZamani, type Hutbe } from '../hutbe';

const hutbe = (tarih: string, ek: Partial<Hutbe> = {}): Hutbe => ({
  tarih, baslik: 'Muhasebe', metin: ['Bir. İki. Üç.'], dipnot: [], belge: null, ses: null, oz: null, ...ek,
});
const oz = { sozler: ['İki.'], ayet: null, hadis: null, soru: null };
// 2026-12-25 cuma
const an = (gun: number, saat = 12, dk = 0) => new Date(2026, 11, gun, saat, dk);

describe('paket', () => {
  it('bozuk paketi reddeder, bozuk hutbeyi atlar, yabancı adresi almaz', () => {
    expect(hutbePaketiniCoz(null)).toBeNull();
    expect(hutbePaketiniCoz({ surum: 2, hutbeler: [] })).toBeNull();
    const p = hutbePaketiniCoz({
      surum: 1,
      hutbeler: [
        { tarih: '25.12.2026', baslik: 'x' },
        { tarih: '2026-12-25', baslik: 'Muhasebe', metin: ['a', 3], ses: 'https://kotu.example/a.mp3', belge: 'https://dinhizmetleri.diyanet.gov.tr/a.pdf', oz: { sozler: ['a'], ayet: { metin: 'b' } } },
      ],
    });
    expect(p?.hutbeler).toEqual([
      hutbe('2026-12-25', { metin: ['a'], belge: 'https://dinhizmetleri.diyanet.gov.tr/a.pdf', oz: { sozler: ['a'], ayet: null, hadis: null, soru: null } }),
    ]);
  });

  it('sözü olmayan öz ayet ya da hadisle durur, yalnız sorusu olan öz sayılmaz', () => {
    const oku = (o: unknown) => hutbePaketiniCoz({ surum: 1, hutbeler: [{ tarih: '2026-12-25', baslik: 'x', metin: ['a'], oz: o }] })?.hutbeler[0].oz;
    const ayet = { metin: 'b', kunye: 'Haşr, 59/18' };
    expect(oku({ sozler: [], ayet })).toEqual({ sozler: [], ayet, hadis: null, soru: null });
    expect(oku({ sozler: [], soru: 'Ne yaptın?' })).toBeNull();
  });

  it('eski haftalar kalır, aynı hafta yenilenir', () => {
    const eski = { ...BOS_ARSIV, hutbeler: [hutbe('2026-12-18'), hutbe('2026-12-11')] };
    const y = arsiveKat(eski, { kapali: false, hutbeler: [hutbe('2026-12-18', { oz }), hutbe('2026-12-25')] }, an(25));
    expect(y.hutbeler.map((h) => [h.tarih, !!h.oz])).toEqual([['2026-12-25', false], ['2026-12-18', true], ['2026-12-11', false]]);
  });

  it('itiraz gelince telefondaki tam metinler de kalkar, konu ve öz kalır', () => {
    const y = arsiveKat({ ...BOS_ARSIV, hutbeler: [hutbe('2026-12-18', { oz, ses: 'x' })] }, { kapali: true, hutbeler: [] }, an(25));
    expect(y.hutbeler[0]).toMatchObject({ baslik: 'Muhasebe', metin: [], ses: null, oz });
  });
});

describe('ne zaman indirilir', () => {
  const dun = (g: number, s = 12) => an(g, s).getTime();
  it('hafta içinde ağa çıkılmaz, perşembe öğleden sonra yenisi aranır', () => {
    const a = { ...BOS_ARSIV, hutbeler: [hutbe('2026-12-25', { oz })], sonDeneme: dun(25) };
    expect(hutbeIndirilsinMi(a, an(30))).toBe(false);
    expect(hutbeIndirilsinMi(a, an(31, 13))).toBe(false);
    expect(hutbeIndirilsinMi(a, an(31, 14))).toBe(true);
  });
  it('beklenen hutbe yoksa saatte bir, yalnız özü yoksa 12 saatte bir denenir', () => {
    const yok = { ...BOS_ARSIV, sonDeneme: dun(25, 11) };
    expect(hutbeIndirilsinMi(yok, an(25, 11, 30))).toBe(false);
    expect(hutbeIndirilsinMi(yok, an(25, 12))).toBe(true);
    const ozsuz = { ...yok, hutbeler: [hutbe('2026-12-25')] };
    expect(hutbeIndirilsinMi(ozsuz, an(25, 22))).toBe(false);
    expect(hutbeIndirilsinMi(ozsuz, an(25, 23))).toBe(true);
  });
});

it('haftanın cuması, hutbe saati ve soru günü', () => {
  expect([24, 25, 26, 31].map((g) => sonCuma(an(g)))).toEqual(['2026-12-18', '2026-12-25', '2026-12-25', '2026-12-25']);
  const ogle = an(25, 13, 10);
  expect(hutbeOkunuyorMu(an(25, 13, 25), ogle)).toBe(true);
  expect(hutbeOkunuyorMu(an(25, 13, 45), ogle)).toBe(false);
  expect(hutbeOkunuyorMu(an(26, 13, 25), an(26, 13, 10))).toBe(false);
  expect(hutbeOkunuyorMu(an(25, 13, 25), null)).toBe(false);
  expect(soruZamani('2026-12-25')).toEqual(an(30, 20, 15));
});

it('öze giren söz dipnot rakamına rağmen yerinde bulunur, metin eksilmez', () => {
  const p = 'Giriş. “Sakının.”¹ Dedi ki² şöyle. Son.';
  const b = paragrafiBol(p, ['“Sakının.”', 'Dedi ki şöyle.', 'yok']);
  expect(b.map((x) => x.metin).join('')).toBe(p);
  expect(b.filter((x) => x.soz !== null)).toEqual([{ metin: '“Sakının.”', soz: 0 }, { metin: 'Dedi ki² şöyle.', soz: 1 }]);
  expect(paragrafiBol('Düz.', [])).toEqual([{ metin: 'Düz.', soz: null }]);
});

it('kart sırası ve ülkeye göre açılış', () => {
  expect(ozKartlari({ ...oz, hadis: { metin: 'h', kunye: 'k' } }).map((k) => k.tur)).toEqual(['soz', 'hadis']);
  expect([hutbeAcikMi({}, 'TR'), hutbeAcikMi({}, 'DE'), hutbeAcikMi({}, null), hutbeAcikMi({ acik: true }, 'DE'), hutbeAcikMi({ acik: false }, 'TR')]).toEqual([true, false, false, true, false]);
});
