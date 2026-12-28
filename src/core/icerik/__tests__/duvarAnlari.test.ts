import { sozluk } from '../../dil/aktifDil';
import { OZEL_GUNLER } from '../../samimiyet/ozelGunler';
import {
  anAyariNormalize,
  anBantlari,
  anIcerikleri,
  anResmi,
  anPencereleri,
  anSec,
  durumYeri,
  DUVAR_ANLARI,
  enGenisOrta,
  konuUstu,
  konuUstuBantlar,
  NATIVE_DURUM_YOK,
  saatiUstte,
  VARSAYILAN_AN,
  yerlesimAsamalari,
  type DuvarAni,
} from '../duvarAnlari';
import { izinliBantlar } from '../duvarTasarimi';
import { duvarAyariNormalize } from '../gununAyetiYuku';

const ISTANBUL = { lat: 41.01, lng: 28.97 };
const dk = (a: number, b: number) => (b - a) / 60000;

describe('duvar kâğıdı anları', () => {
  it('ayar: eksik ya da bozuk alan varsayılana döner', () => {
    expect(anAyariNormalize(undefined)).toEqual(VARSAYILAN_AN);
    expect(anAyariNormalize({ acik: false, durum: 0, kilitY: 3, anaY: NaN })).toEqual({ acik: false, durum: true, kilitY: 1, anaY: null });
  });

  it('eski kayıtta fotoğraf seçiliyse anlar kapalı gelir, kişinin kendi seçimi korunur', () => {
    expect(duvarAyariNormalize({ zemin: 'foto' }).an.acik).toBe(false);
    expect(duvarAyariNormalize({ zemin: 'gece' }).an.acik).toBe(true);
    expect(duvarAyariNormalize({ zemin: 'foto', an: { acik: true } }).an.acik).toBe(true);
  });

  it('her anın ayeti ve durum yazısı var; ayet meali ve künyesi boş kalmaz', () => {
    const icerik = anIcerikleri('tr');
    for (const an of DUVAR_ANLARI) {
      expect(icerik[an]).toMatchObject({ gun: an, baslangicMs: 0 });
      expect(icerik[an].ar.length).toBeGreaterThan(10);
      expect(icerik[an].meal).toBeTruthy();
      expect(icerik[an].kisaKunye).toBeTruthy();
      expect(icerik[an].mealKaynagi).toBeTruthy();
      expect(icerik[an].durum).toBeTruthy();
    }
    expect(icerik.namazda.durum).toBe(sozluk('tr').gununAyeti.an.namazda);
  });

  it('cuma penceresi öğleden 45 dk önce başlar, 40 dk sonra çıkış ayetine geçer', () => {
    // 2027-01-01 cuma.
    const p = anPencereleri(new Date(2027, 0, 1, 0, 1), ISTANBUL, 1);
    expect(p.map((x) => x.an)).toEqual(['cuma', 'cikis']);
    expect(dk(p[0].bas, p[0].bit)).toBe(85);
    expect(p[1].bas).toBe(p[0].bit);
    expect(dk(p[1].bas, p[1].bit)).toBe(60);
  });

  it('konum yoksa pencere yok; geçmiş pencere yazılmaz', () => {
    expect(anPencereleri(new Date(2027, 0, 1), null)).toEqual([]);
    expect(anPencereleri(new Date(2027, 0, 1), { lat: 0, lng: 0 })).toEqual([]);
    expect(anPencereleri(new Date(2027, 0, 1, 23, 59), ISTANBUL, 1)).toEqual([]);
  });

  it('bayram yalnız ilk gün, ramazanda her akşam iftar', () => {
    const ilk = OZEL_GUNLER.find((g) => g.tur === 'ramazanBayrami' && g.tarih > '2027');
    expect(ilk).toBeDefined();
    const [y, a, g] = (ilk?.tarih ?? '').split('-').map(Number);
    const p = anPencereleri(new Date(y, a - 1, g - 2, 0, 1), ISTANBUL, 6);
    expect(p.filter((x) => x.an === 'bayram')).toHaveLength(1);
    expect(p.filter((x) => x.an === 'iftar')).toHaveLength(2);
  });

  it('seçim: cami namazdan, namaz takvimden önce gelir; camide cuma saatinde cuma sahnesi', () => {
    const p = [{ an: 'bayram' as const, bas: 0, bit: 100 }, { an: 'cuma' as const, bas: 50, bit: 80 }];
    expect(anSec(10, p, NATIVE_DURUM_YOK)).toBe('bayram');
    expect(anSec(60, p, NATIVE_DURUM_YOK)).toBe('cuma');
    expect(anSec(60, p, { namazda: 70, camide: null, camideCuma: false })).toBe('cuma');
    expect(anSec(60, p, { namazda: 70, camide: 70, camideCuma: false })).toBe('cuma');
    expect(anSec(10, p, { namazda: 70, camide: null, camideCuma: false })).toBe('namazda');
    expect(anSec(10, p, { namazda: null, camide: 70, camideCuma: false })).toBe('camide');
    expect(anSec(100, p, { namazda: 70, camide: 70, camideCuma: false })).toBeNull();
  });

  it('yazı önce konunun üstüne, sığmazsa bütün bantlara denenir', () => {
    const bantlar = izinliBantlar('android', 'kilit', null);
    const konu = konuUstu(1080, 2400);
    expect(konu).toBeCloseTo(0.61, 6);
    const dar = konuUstuBantlar(bantlar, konu);
    expect(dar).toEqual([[0.08, 0.26]]);
    expect(enGenisOrta(dar)).toBeCloseTo(0.17, 6);
    const asama = yerlesimAsamalari({ arapca: true, mealVar: true, merkez: 0.73, bantlar, adimlar: [1], darBantlar: dar });
    expect(asama.map((a) => [a.arapca, a.bantlar === dar])).toEqual([[true, true], [false, true], [true, false], [false, false]]);
    // Tablette resim üstten kırpılır, konu yukarı kayar.
    expect(konuUstu(1600, 2560)).toBeLessThan(0.5);
  });

  it('taşınan durum yazısı ayetin üstüne binmez, yer yoksa bloğa döner', () => {
    const bantlar = [[0.08, 0.26]] as const;
    const ust = durumYeri(0.15, 0.03, bantlar, 0.14, 0.24);
    expect(ust).not.toBeNull();
    expect((ust ?? 1) + 0.03).toBeLessThanOrEqual(0.14);
    expect(durumYeri(0.15, 0.03, bantlar, 0.1, 0.24)).toBeNull();
  });
});

describe('sahnenin ışığı', () => {
  const v = [100, 110, 120, 130, 140] as const;
  it('pencereden görünen gök vakte uyar; öğle sahnesi ve iftar değişmez', () => {
    const adlar = (an: DuvarAni) => [100, 110, 120, 130, 140].map((t) => anResmi(an, t, v));
    expect(adlar('namazda')).toEqual(['namazda-imsak', 'namazda', 'namazda', 'namazda-aksam', 'namazda-yatsi']);
    expect(adlar('camide')).toEqual(['camide-gece', 'camide', 'camide', 'camide-gece', 'camide-gece']);
    expect(adlar('bayram')).toEqual(['bayram-imsak', 'bayram', 'bayram', 'bayram', 'bayram']);
    expect(new Set([...adlar('cuma'), ...adlar('cikis')])).toEqual(new Set(['cuma']));
    expect(new Set(adlar('iftar'))).toEqual(new Set(['iftar']));
  });

  it('vakit yoksa ya da plan eskiyse gündüz', () => {
    expect(anResmi('namazda', 150, null)).toBe('namazda');
    expect(anResmi('namazda', 100 + 25 * 3_600_000, v)).toBe('namazda');
  });
});

describe('anların kilit saati', () => {
  it('ölçülmemiş saat markaya göre tahmin edilir, ölçülen her markada geçerlidir', () => {
    expect(anBantlari('android', 'kilit', null, saatiUstte('google'))).toEqual([[0.135, 0.33], [0.65, 0.825]]);
    expect(anBantlari('android', 'kilit', null, saatiUstte('samsung'))).toEqual([[0.33, 0.825]]);
    expect(anBantlari('android', 'kilit', [0.26, 0.64], true)).toEqual(anBantlari('android', 'kilit', [0.26, 0.64], false));
  });

  it('hiçbir an yazısı tarih satırının üstüne çıkmaz; iPhone ve ana ekran değişmez', () => {
    for (const b of anBantlari('android', 'kilit', [0.4, 0.6], false)) expect(b[0]).toBeGreaterThanOrEqual(0.135);
    expect(anBantlari('ios', 'kilit', null, true)).toEqual(izinliBantlar('ios', 'kilit', null));
    expect(anBantlari('android', 'ana', null, true)).toEqual(izinliBantlar('android', 'ana', null));
  });
});
