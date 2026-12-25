import { NamazAdi } from '../../../core/constants/UygulamaSabitleri';
import { gunVakitleriniHesapla } from '../../../core/nafile/gunVakitleri';
import type { GunlukNamazlar } from '../../../core/types';
import { VARSAYILAN_SERI_AYARLARI, type OzelGunAyarlari } from '../../../core/types/SeriTipleri';
import { bosSeriDurumuOlustur } from '../SeriHesaplayiciServisi';
import { seriBildirimleriOlustur, seriCizelgesiOlustur, type CizelgeGirdisi } from '../yasayanSeriCizelgesi';

const ISTANBUL = { lat: 41.01, lng: 28.95 };
const DUN = '2026-06-10';
const BUGUN = '2026-06-11';
const NAMAZLAR = [NamazAdi.Sabah, NamazAdi.Ogle, NamazAdi.Ikindi, NamazAdi.Aksam, NamazAdi.Yatsi];
const gunluk = (tarih: string, n: number): GunlukNamazlar => ({
  tarih,
  namazlar: NAMAZLAR.map((namazAdi, i) => ({ namazAdi, tamamlandi: i < n, tarih })),
});
const ogle = (gun: string) => gunVakitleriniHesapla(ISTANBUL, gun).ogle.getTime();
const DK = 60_000;

/** Dün tam bitmiş `sayi` günlük seri; şu an bugünün öğlesinden bir saat önce. */
const girdi = (sayi: number, korumaSayisi: number, ek: Partial<CizelgeGirdisi> = {}): CizelgeGirdisi => ({
  simdi: new Date(ogle(BUGUN) - 60 * DK),
  bugun: BUGUN,
  koordinat: ISTANBUL,
  durum: { ...bosSeriDurumuOlustur(), mevcutSeri: sayi, enUzunSeri: sayi, sonTamGun: DUN, korumaSayisi, korumaBirikimi: 0 },
  ayarlar: { ...VARSAYILAN_SERI_AYARLARI, tamGunEsigi: 5 },
  ozelGun: { ozelGunModuAktif: false, aktifOzelGun: null, gecmisKayitlar: [] } as unknown as OzelGunAyarlari,
  kayitlar: {},
  ...ek,
});

describe('seri çizelgesi', () => {
  test('dokunulmazsa: canlı → akşam → korundu → buzlu; sayı hiç değişmez', () => {
    const c = seriCizelgesiOlustur(girdi(25, 1));
    expect(c[0]).toMatchObject({ hal: 'canli', sayi: 25, kilinan: 0, satir: 'günlük seri' });
    expect(c[1]).toMatchObject({
      an: gunVakitleriniHesapla(ISTANBUL, BUGUN).aksam.getTime(), hal: 'aksam', satir: 'Akşam seni bekliyor',
    });
    expect(c[2]).toMatchObject({ hal: 'aksam', satir: 'Yatsı seni bekliyor' });
    const korundu = c.find((x) => x.hal === 'korundu');
    expect(korundu).toMatchObject({ an: ogle('2026-06-12'), sayi: 25, satir: 'Seri korundu', altSatir: 'Kalan koruma: 0' });
    const buz = c.find((x) => x.hal === 'buzlu');
    expect(buz).toMatchObject({ an: ogle('2026-06-13'), sayi: 25, satir: 'Buzun altında' });
    expect(c[c.length - 1].hal).toBe('buzlu');
  });

  test('gün tamsa akşam rengi gelmez; akşam kılındıysa yatsıya kadar çağrı yazmaz', () => {
    const tam = seriCizelgesiOlustur(girdi(25, 0, { kayitlar: { [BUGUN]: gunluk(BUGUN, 5) } }));
    expect(tam[0]).toMatchObject({ hal: 'canli', sayi: 26, kilinan: 5 });
    expect(tam[1].an).toBeGreaterThan(gunVakitleriniHesapla(ISTANBUL, '2026-06-12').imsak.getTime() - 1);
    const dort = seriCizelgesiOlustur(girdi(25, 0, { kayitlar: { [BUGUN]: gunluk(BUGUN, 4) } }));
    expect(dort[1]).toMatchObject({ hal: 'aksam', satir: 'günlük seri' });
    expect(dort[2].satir).toBe('Yatsı seni bekliyor');
  });

  test('buzun ilk tam günü "çözülüyor"dur (donan sayıyla), yarım kalan çözülme yeniden buzdur', () => {
    const c = seriCizelgesiOlustur(
      girdi(25, 0, {
        durum: { ...girdi(25, 0).durum!, sonTamGun: '2026-06-08' },
        kayitlar: { [BUGUN]: gunluk(BUGUN, 5) },
      })
    );
    expect(c[0]).toMatchObject({ hal: 'cozuluyor', sayi: 25 });
    expect(c[c.length - 1]).toMatchObject({ hal: 'buzlu', sayi: 25 });
  });

  test('7 günden kısa seri buz tutmaz, 0 görünür; özel günde akşam çağrısı yoktur', () => {
    const c = seriCizelgesiOlustur(girdi(4, 0));
    expect(c.some((x) => x.hal === 'buzlu')).toBe(false);
    expect(c[c.length - 1].sayi).toBe(0);
    const ozelGun = {
      ozelGunModuAktif: true,
      aktifOzelGun: { baslangicTarihi: BUGUN, bitisTarihi: '2026-06-20' },
      gecmisKayitlar: [],
    } as unknown as OzelGunAyarlari;
    const ozel = seriCizelgesiOlustur(girdi(25, 0, { ozelGun }));
    expect(ozel.every((x) => x.hal === 'canli' && x.sayi === 25)).toBe(true);
    expect(seriBildirimleriOlustur(girdi(25, 1, { ozelGun }))).toEqual([]);
  });

  test('konum yokken de çizelge kurulur (akşam girişsiz)', () => {
    const c = seriCizelgesiOlustur(girdi(25, 0, { koordinat: null }));
    expect(c.map((x) => x.hal)).toEqual(['canli', 'buzlu']);
  });
});

describe('seri bildirimleri', () => {
  test('her koruma için bir, buz için bir; öğleden 20 dk sonra, sonrası sessiz', () => {
    const b = seriBildirimleriOlustur(girdi(25, 2));
    expect(b.map((x) => x.kimlik)).toEqual(['seri_koruma_2026-06-11', 'seri_koruma_2026-06-12', 'seri_koruma_2026-06-13']);
    expect(b[0]).toMatchObject({
      an: new Date(ogle('2026-06-12') + 20 * DK),
      baslik: '25 günlük seriniz duruyor',
      govde: 'Dün boş kalan vakit oldu, bir koruma seriyi tuttu. Kalan koruma: 1',
    });
    expect(b[1].govde).toContain('Bugünü tamamladığınızda');
    expect(b[2].baslik).toBe('Seriniz buz tuttu, silinmedi');
  });

  test('dün kapanana kadar eksikse bugün için; dün tamamlanınca bildirim ileri kayar', () => {
    const dunEksik = girdi(25, 1, { durum: { ...girdi(25, 1).durum!, sonTamGun: '2026-06-09' } });
    expect(seriBildirimleriOlustur(dunEksik)[0].kimlik).toBe(`seri_koruma_${DUN}`);
    const isaretlendi = { ...dunEksik, kayitlar: { [DUN]: gunluk(DUN, 5) } };
    expect(seriBildirimleriOlustur(isaretlendi)[0].kimlik).toBe(`seri_koruma_${BUGUN}`);
  });

  test('zaten buzdaki seri ve yarım kalan çözülme için yazılmaz', () => {
    const buzlu = girdi(25, 0, { durum: { ...girdi(25, 0).durum!, sonTamGun: '2026-06-08' } });
    expect(seriBildirimleriOlustur(buzlu)).toEqual([]);
    expect(seriBildirimleriOlustur({ ...buzlu, kayitlar: { [BUGUN]: gunluk(BUGUN, 5) } })).toEqual([]);
  });
});
