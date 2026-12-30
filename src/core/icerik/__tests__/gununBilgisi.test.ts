/** Günlük bilgi: havuz, dört seçim ve native yük. */
import { DILLER, type DilKodu } from '../../dil/diller';
import { bilgiHavuzu } from '../gununBilgisi';
import { dilHavuzu, gununAyetiPlani, gunlukIcerikNormalize, siradakiBilgi, sonDilimler, suankiSira, dilimGorunumu } from '../gununAyeti';

const imsak6 = (t: Date) => new Date(t.getFullYear(), t.getMonth(), t.getDate(), 6, 0);
const simdi = new Date(2026, 11, 30, 12, 0);
const plan = (icerik: 'ayet' | 'bilgi' | 'ikisi' | 'sirayla', gun = 14, dil: DilKodu = 'tr') =>
  gununAyetiPlani(simdi, imsak6, gun, dil, 'gun', () => null, icerik);

it('her dilin havuzu tek boyludur, kimlikler benzersizdir ve kilit ekranına sığacak kadar kısadır', () => {
  for (const { kod } of DILLER) {
    const h = bilgiHavuzu(kod);
    expect([kod, h.length % 2]).toEqual([kod, 1]);
    expect(new Set(h.map((b) => b.id)).size).toBe(h.length);
    for (const b of h) {
      expect([kod, b.id, b.soru.length > 5 && b.kunye.length > 1 && b.cevap.length > 1]).toEqual([kod, b.id, true]);
      expect(b.soru).not.toContain('{');
    }
  }
  expect(Math.max(...bilgiHavuzu('tr').map((b) => b.cevap.length))).toBeLessThanOrEqual(150);
});

it('kaynaklı bilgiler yalnız Türkçededir', () => {
  expect(bilgiHavuzu('tr').some((b) => b.id === 'tevbe')).toBe(true);
  expect(bilgiHavuzu('en').every((b) => b.id.startsWith('soz-'))).toBe(true);
});

it('varsayılan ayettir; bilgi seçilince Arapça boş, soru dolu gelir', () => {
  expect(gunlukIcerikNormalize('x')).toBe('ayet');
  expect(plan('ayet')).toEqual(gununAyetiPlani(simdi, imsak6, 14, 'tr'));
  for (const k of plan('bilgi')) {
    expect(k.ref).toMatch(/^bilgi:/);
    expect(k.ar).toBe('');
    expect(k.soru && k.meal).toBeTruthy();
  }
});

it('ikisi: ayet aynı kalır, yanına bilgi eklenir', () => {
  plan('ikisi').forEach(({ ek, ...k }, i) => {
    expect(k).toEqual(plan('ayet')[i]);
    expect(ek?.cumle).toBeTruthy();
  });
});

it('sırayla: bir ayet bir bilgi gelir ve bir turda iki havuz da eksiksiz dolaşılır', () => {
  const bilgiMi = plan('sirayla').map((k) => !!k.soru);
  bilgiMi.slice(1).forEach((b, i) => expect(b).toBe(!bilgiMi[i]));
  const ayetler = dilHavuzu('en').length;
  const uzun = plan('sirayla', ayetler * 2, 'en');
  expect(new Set(uzun.filter((k) => !k.soru).map((k) => k.ref)).size).toBe(ayetler);
  expect(new Set(uzun.filter((k) => k.soru).map((k) => k.ref)).size).toBe(bilgiHavuzu('en').length);
});

it('ana sayfanın bilgisi, bilgi seçiliyken ekrandakiyle aynıdır', () => {
  const [d] = sonDilimler(simdi, imsak6, 'gun', () => null, 0, 'tr');
  expect(suankiSira(simdi, imsak6, 'gun', () => null)).toBe(d.sira);
  expect(dilimGorunumu(d, 'bilgi', 'tr').soru).toBe(siradakiBilgi(d.sira, 'tr').soru);
});

it("widget'ların içeriği seçime bakmaz: her seçimde aynı ayet, aynı soru", () => {
  const ayetler = plan('ayet');
  expect(ayetler.every((k) => !!k.kutuSoru && !k.kutuAyet)).toBe(true);
  for (const secim of ['bilgi', 'ikisi', 'sirayla'] as const) {
    plan(secim).forEach((k, i) => {
      const a = k.kutuAyet ?? k;
      expect([a.ref, a.ar, a.meal, a.kisaKunye, k.kutuSoru]).toEqual([ayetler[i].ref, ayetler[i].ar, ayetler[i].meal, ayetler[i].kisaKunye, ayetler[i].kutuSoru]);
    });
  }
});
