import type { PlanGunu } from '../canliSayacPlani';
import {
  IOS_CANLI_OGELERI,
  iosAyarlariniUyarla,
  iosBaslangicSecenekleri,
  iosCanliEtkinlikDurumu,
  iosCanliEtkinlikSec,
  iosEtkinBaslangic,
  iosGorunurBaslangic,
  IOS_CANLI_AZAMI_SURE_MS,
  iosSiradakiCanliBaslangic,
} from '../iosCanliEtkinlik';
import {
  NOW_BAR_OGELERI,
  VARSAYILAN_NOW_BAR_AYARLARI,
  nowBarAyariniBirlestir,
  type NowBarAyarlari,
  type NowBarOgesi,
} from '../nowBar';

const DK = 60_000;

const gun = (tarih: string, s: [string, string, string, string, string, string]): PlanGunu => {
  const [y, a, g] = tarih.split('-').map(Number);
  const an = (hhmm: string) => {
    const [h, m] = hhmm.split(':').map(Number);
    return new Date(y, a - 1, g, h, m);
  };
  return {
    tarih,
    vakitler: { imsak: an(s[0]), gunes: an(s[1]), ogle: an(s[2]), ikindi: an(s[3]), aksam: an(s[4]), yatsi: an(s[5]) },
  };
};
const SAATLER: [string, string, string, string, string, string] = ['05:30', '07:00', '12:30', '15:40', '18:20', '19:40'];
// 2026-10-16 CUMA
const GUNLER: PlanGunu[] = ['2026-10-15', '2026-10-16', '2026-10-17', '2026-10-18'].map((t) => gun(t, SAATLER));
const an = (tarih: string, hhmm: string) => {
  const [y, a, g] = tarih.split('-').map(Number);
  const [h, m] = hhmm.split(':').map(Number);
  return new Date(y, a - 1, g, h, m).getTime();
};
const ayarla = (d: Partial<Record<NowBarOgesi, Partial<NowBarAyarlari['ogeler'][NowBarOgesi]>>>) => {
  let a = VARSAYILAN_NOW_BAR_AYARLARI;
  for (const [oge, v] of Object.entries(d)) a = nowBarAyariniBirlestir(a, oge as NowBarOgesi, v);
  return a;
};
const sec = (ayarlar: NowBarAyarlari, simdiMs: number, ek: Partial<Parameters<typeof iosCanliEtkinlikSec>[0]> = {}) =>
  iosCanliEtkinlikSec({
    ayarlar,
    simdiMs,
    gunler: GUNLER,
    kilinmisMi: () => false,
    ozelGundeMi: () => false,
    ...ek,
  });

describe('iOS canlı etkinlik seçimi (Now Bar ikizi)', () => {
  it('varsayılan ayarda vakit "sayaçla" iOS\'ta son dakikalar (30 dk) olarak çalışır', () => {
    // Öğle 12:30–15:40; varsayılan sonDk 30 → 15:10'dan itibaren.
    expect(sec(VARSAYILAN_NOW_BAR_AYARLARI, an('2026-10-15', '15:00'))).toBeNull();
    const e = sec(VARSAYILAN_NOW_BAR_AYARLARI, an('2026-10-15', '15:20'));
    expect(e).toEqual({
      id: 'sayac_2026-10-15_ogle',
      baslik: '⏱️ Öğle Namazı',
      ad: 'Öğle',
      govde: 'Öğle vaktinin çıkmasına kalan süre',
      baslangicMs: an('2026-10-15', '15:10'),
      hedefMs: an('2026-10-15', '15:40'),
      tema: 'vakit',
      kildimTarih: '2026-10-15',
      kildimVakit: 'ogle',
    });
  });

  it('"Vakit girince" vaktin girişinden çıkışına kadar sürer; sabahın kayıt kodu imsak', () => {
    const ayarlar = ayarla({ imsak: { baslangic: 'girince' } });
    const e = sec(ayarlar, an('2026-10-16', '05:45'));
    expect(e?.id).toBe('sayac_2026-10-16_imsak');
    expect(e?.baslangicMs).toBe(an('2026-10-16', '05:30'));
    expect(e?.hedefMs).toBe(an('2026-10-16', '07:00'));
    expect(e?.kildimVakit).toBe('imsak');
  });

  it('kılınmış vakit ve özel gün etkinlik başlatmaz', () => {
    const simdi = an('2026-10-15', '15:20');
    expect(sec(VARSAYILAN_NOW_BAR_AYARLARI, simdi, { kilinmisMi: (t, v) => t === '2026-10-15' && v === 'ogle' })).toBeNull();
    expect(sec(VARSAYILAN_NOW_BAR_AYARLARI, simdi, { ozelGundeMi: () => true })).toBeNull();
  });

  it('kapalı öğe hiç görünmez', () => {
    expect(sec(ayarla({ ogle: { acik: false } }), an('2026-10-15', '15:20'))).toBeNull();
  });

  it('öncelik Android ile aynı: vakit cumayı ve nafileyi yener', () => {
    // Cuma (güneş 07:00 → öğle 12:30, "girince") + kuşluk (açık, girince) + sabah girince.
    const ayarlar = ayarla({
      cuma: { acik: true, baslangic: 'girince' },
      kusluk: { acik: true, baslangic: 'girince' },
      imsak: { baslangic: 'girince' },
    });
    // 09:00 cuma: sabah çıkmış, cuma ve kuşluk yarışır → cuma kazanır.
    expect(sec(ayarlar, an('2026-10-16', '09:00'))?.tema).toBe('cuma');
    expect(sec(ayarlar, an('2026-10-16', '09:00'))?.kildimTarih).toBeNull();
    // Cuma olmayan gün aynı saatte kuşluk.
    expect(sec(ayarlar, an('2026-10-15', '09:00'))?.tema).toBe('nafile');
  });

  it('iftar, sahur ve seri iOS\'ta açılabilir; vakitlerde "sayaçla" yok, onlarda var (#249)', () => {
    const ayarlar = ayarla({ iftar: { acik: true }, sahur: { acik: true }, seri: { acik: true } });
    const uyarlanmis = iosAyarlariniUyarla(ayarlar);
    expect(uyarlanmis.ogeler.iftar).toMatchObject({ acik: true, baslangic: 'sayacla' });
    expect(uyarlanmis.ogeler.sahur.acik).toBe(true);
    expect(uyarlanmis.ogeler.seri.acik).toBe(true);
    expect(IOS_CANLI_OGELERI).toEqual(expect.arrayContaining(['iftar', 'sahur', 'seri']));
    expect(iosBaslangicSecenekleri('ogle')).not.toContain('sayacla');
    expect(iosBaslangicSecenekleri('iftar')).toContain('sayacla');
    expect(iosEtkinBaslangic('ogle', { acik: true, baslangic: 'sayacla', sonDk: 30 })).toBe('sonDk');
    expect(iosEtkinBaslangic('ogle', { acik: true, baslangic: 'girince', sonDk: 30 })).toBe('girince');
    expect(iosEtkinBaslangic('sahur', { acik: true, baslangic: 'sayacla', sonDk: 30 })).toBe('sayacla');
    // Etkin başlangıç her iOS öğesinde seçilebilir bir seçenektir (ekranda seçili çip bulunur).
    for (const oge of IOS_CANLI_OGELERI) {
      const v = VARSAYILAN_NOW_BAR_AYARLARI.ogeler[oge];
      expect(iosBaslangicSecenekleri(oge)).toContain(iosEtkinBaslangic(oge, v));
    }
  });

  it('iftar penceresi sayaç servisinden gelir; 8 saat sınırıyla akşamdan 8 sa önce başlar', () => {
    const imsak = an('2026-10-15', '05:30');
    const aksam = an('2026-10-15', '18:20');
    const iftar = {
      oge: 'iftar' as const,
      kaynak: 'sayac' as const,
      id: 'iftar_sayac_2026-10-15',
      baslangicMs: imsak,
      hedefMs: aksam,
      baslik: 'İftar',
      govdeSablonu: 'İftara kalan süre\n⏱️ {time}',
      kanalId: 'iftar',
      tema: 'iftar' as const,
      hedefteKaybol: false,
      canli: { baslangicMs: imsak, bolumler: [] },
    };
    const ayarlar = ayarla({ iftar: { acik: true } });
    const g = { ayarlar, gunler: GUNLER, kilinmisMi: () => false, ozelGundeMi: () => false, sayacAdaylari: [iftar] };
    // 09:00: pencere henüz görünür değil (18:20 − 8 sa = 10:20) → iOS 26'da zamanlanır.
    const sabah = iosCanliEtkinlikDurumu({ ...g, simdiMs: an('2026-10-15', '09:00') });
    expect(sabah.istek).toBeNull();
    expect(sabah.siradaki).toMatchObject({ id: iftar.id, tema: 'iftar', baslangicMs: aksam - IOS_CANLI_AZAMI_SURE_MS, govde: 'İftara kalan süre' });
    // 12:00: etkinlik ŞİMDİ gösterilir, zamanlanacak bir şey kalmaz.
    const ogle = iosCanliEtkinlikDurumu({ ...g, simdiMs: an('2026-10-15', '12:00') });
    expect(ogle.istek).toMatchObject({ id: iftar.id, hedefMs: aksam, kildimVakit: null });
    expect(ogle.siradaki).toBeNull();
    // Öğe kapalıyken ne gösterilir ne zamanlanır.
    const kapali = iosCanliEtkinlikDurumu({ ...g, ayarlar: ayarla({ iftar: { acik: false } }), simdiMs: an('2026-10-15', '12:00') });
    expect(kapali.istek?.id).not.toBe(iftar.id);
    expect(kapali.siradaki).toBeNull();
  });

  it('vakit adayları zamanlanmaz (iPhone\'da vakit uyarısı zaten var)', () => {
    const d = iosCanliEtkinlikDurumu({
      ayarlar: VARSAYILAN_NOW_BAR_AYARLARI,
      simdiMs: an('2026-10-15', '13:00'),
      gunler: GUNLER,
      kilinmisMi: () => false,
      ozelGundeMi: () => false,
    });
    expect(d.siradaki).toBeNull();
  });

  it('sıradaki başlangıç: uygulama açılınca başlayacak ilk etkinlik', () => {
    const s = iosSiradakiCanliBaslangic({
      ayarlar: VARSAYILAN_NOW_BAR_AYARLARI,
      simdiMs: an('2026-10-15', '13:00'),
      gunler: GUNLER,
      kilinmisMi: () => false,
      ozelGundeMi: () => false,
    });
    expect(s).toEqual({ ad: 'Öğle', basMs: an('2026-10-15', '15:10') });
  });

  it('hedefe varmış etkinlik seçilmez', () => {
    expect(sec(VARSAYILAN_NOW_BAR_AYARLARI, an('2026-10-15', '15:40'))).toBeNull();
    expect(sec(VARSAYILAN_NOW_BAR_AYARLARI, an('2026-10-15', '15:40') - DK)?.id).toBe('sayac_2026-10-15_ogle');
  });
  it('8 saat sınırı: uzun pencere (kış yatsısı "girince") bitişten 8 saat önce GEÇ başlar, kesilmez', () => {
    // Yatsı 19:40 → ertesi imsak 05:30 = 9 sa 50 dk. ActivityKit 8 saatte bitirirdi.
    const ayarlar = ayarla({ yatsi: { baslangic: 'girince' } });
    const hedef = an('2026-10-16', '05:30');
    expect(sec(ayarlar, an('2026-10-15', '20:00'))).toBeNull();
    const e = sec(ayarlar, an('2026-10-15', '21:30'));
    expect(e?.id).toBe('sayac_2026-10-15_yatsi');
    expect(e?.baslangicMs).toBe(hedef - IOS_CANLI_AZAMI_SURE_MS);
    expect(e?.hedefMs).toBe(hedef);
    // Ekrandaki "sıradaki" bilgisi de kaydırılmış başlangıcı söyler.
    expect(
      iosSiradakiCanliBaslangic({
        ayarlar,
        simdiMs: an('2026-10-15', '20:00'),
        gunler: GUNLER,
        kilinmisMi: () => false,
        ozelGundeMi: () => false,
      })
    ).toEqual({ ad: 'Yatsı', basMs: hedef - IOS_CANLI_AZAMI_SURE_MS });
    // Kısa pencere kaymaz.
    expect(iosGorunurBaslangic(1_000, 2_000)).toBe(1_000);
  });

  it('geçerli kimlikler: penceresi süren TÜM adaylar (arka planda korunacaklar)', () => {
    const ayarlar = ayarla({
      cuma: { acik: true, baslangic: 'girince' },
      kusluk: { acik: true, baslangic: 'girince' },
    });
    const d = iosCanliEtkinlikDurumu({
      ayarlar,
      simdiMs: an('2026-10-16', '09:00'),
      gunler: GUNLER,
      kilinmisMi: () => false,
      ozelGundeMi: () => false,
    });
    expect(d.istek?.tema).toBe('cuma');
    expect(d.gecerliKimlikler).toContain(d.istek?.id);
    expect(d.gecerliKimlikler).toHaveLength(2);
    // Kılınmış vakit geçerli değildir (arka planda bile bitirilir).
    const k = iosCanliEtkinlikDurumu({
      ayarlar: VARSAYILAN_NOW_BAR_AYARLARI,
      simdiMs: an('2026-10-15', '15:20'),
      gunler: GUNLER,
      kilinmisMi: (t, v) => t === '2026-10-15' && v === 'ogle',
      ozelGundeMi: () => false,
    });
    expect(k).toEqual({ istek: null, gecerliKimlikler: [], siradaki: null });
  });
});
