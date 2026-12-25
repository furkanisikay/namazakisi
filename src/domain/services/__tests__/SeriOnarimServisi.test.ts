import { seriyiKayittanOnar } from '../SeriOnarimServisi';
import { gunEkle } from '../../../core/utils/TarihYardimcisi';
import { NAMAZ_ISIMLERI } from '../../../core/constants/UygulamaSabitleri';
import type { GunlukNamazlar } from '../../../core/types';
import { VARSAYILAN_SERI_AYARLARI, type OzelGunAyarlari, type SeriDurumu } from '../../../core/types/SeriTipleri';

const g = (i: number) => gunEkle('2026-03-01', i);
const tam = (ilk: number, son: number): GunlukNamazlar[] =>
  Array.from({ length: son - ilk + 1 }, (_, i) => ({
    tarih: g(ilk + i),
    namazlar: NAMAZ_ISIMLERI.map((namazAdi) => ({ namazAdi, tamamlandi: true, tarih: g(ilk + i) })),
  }));
const ozel = (ilk: number, son: number, aktif = false): OzelGunAyarlari => {
  const kayit = { id: 'a', baslangicTarihi: g(ilk), bitisTarihi: g(son), olusturulmaTarihi: '' };
  return { ozelGunModuAktif: true, aktifOzelGun: aktif ? kayit : null, gecmisKayitlar: aktif ? [] : [kayit] };
};
const OZEL_YOK: OzelGunAyarlari = { ozelGunModuAktif: false, aktifOzelGun: null, gecmisKayitlar: [] };
const onar = (d: SeriDurumu, kayitlar: GunlukNamazlar[], bugun: string, ozelGun = OZEL_YOK) =>
  seriyiKayittanOnar(d, kayitlar, bugun, VARSAYILAN_SERI_AYARLARI, ozelGun);

const durum = (over: Partial<SeriDurumu> = {}): SeriDurumu => ({
  mevcutSeri: 5,
  enUzunSeri: 5,
  sonTamGun: g(19),
  seriBaslangici: g(15),
  toparlanmaDurumu: null,
  dondurulduMu: false,
  dondurulmaTarihi: null,
  sonGuncelleme: '',
  ...over,
});

describe('seriyiKayittanOnar', () => {
  it('20 gün tam kılınmış ama 5 yazılmış seri ve rekoru 20ye yükseltir', () => {
    expect(onar(durum(), tam(0, 19), g(20))).toMatchObject({ mevcutSeri: 20, enUzunSeri: 20, seriBaslangici: g(0) });
  });

  it('geçmişte bitmiş daha uzun seri yalnız rekoru yükseltir', () => {
    const sonuc = onar(durum({ mevcutSeri: 3, enUzunSeri: 3 }), [...tam(0, 9), ...tam(11, 11), ...tam(17, 19)], g(20));
    expect(sonuc).toMatchObject({ mevcutSeri: 3, enUzunSeri: 10 });
  });

  it('kurtarılmış seri kaçan günün öncesini de sayar (22 gün, 1 eksik, 30 gün = 52)', () => {
    const d = durum({ sonTamGun: g(52) });
    expect(onar(d, [...tam(0, 21), ...tam(23, 52)], g(53))).toMatchObject({ mevcutSeri: 52, enUzunSeri: 52 });
  });

  it('yazılı sayı kayıttan büyükse düşürülmez', () => {
    const d = durum({ mevcutSeri: 24, enUzunSeri: 30 });
    expect(onar(d, tam(18, 19), g(20))).toEqual(d);
  });

  it('gerçekte kopmamış seri için başlatılmış toparlanma kalkar; gerçek toparlanma durur', () => {
    const toparlanmaDurumu = { tamamlananGun: 1, baslangicTarihi: g(19), hedefGunSayisi: 2, oncekiSeri: 18 };
    const d = durum({ mevcutSeri: 18, enUzunSeri: 18, toparlanmaDurumu });
    expect(onar(d, tam(0, 19), g(20))).toMatchObject({ mevcutSeri: 20, toparlanmaDurumu: null });
    expect(onar(d, [...tam(0, 17), ...tam(19, 19)], g(20))).toEqual(d);
  });

  it('özel gün seriyi koparmaz, uzunluğa da katılmaz', () => {
    const kayitlar = [...tam(0, 4), ...tam(9, 19)];
    expect(onar(durum(), kayitlar, g(20), ozel(5, 8))).toMatchObject({ mevcutSeri: 16, enUzunSeri: 16 });
  });

  it('erken bitirilmiş eski özel gün: kalan tam günler sayılır, sonra kaçan gün iki seriyi birleştirmez', () => {
    // Aralık 5-14 yazılı, 8. günde bitirilmiş.
    expect(onar(durum(), [...tam(0, 4), ...tam(8, 19)], g(20), ozel(5, 14))).toMatchObject({ mevcutSeri: 17 });
    expect(onar(durum(), [...tam(0, 2), ...tam(8, 9), ...tam(13, 19)], g(20), ozel(3, 14)).enUzunSeri).toBe(7);
  });

  it('özel gün yeni bitmişken (son tam gün özel güne çekilmiş) güncel seri de onarılır', () => {
    const d = durum({ sonTamGun: g(22) });
    expect(onar(d, tam(0, 19), g(23), ozel(20, 22))).toMatchObject({ mevcutSeri: 20, enUzunSeri: 20, sonTamGun: g(22) });
  });

  it('bugün geri alınırsa dönülecek görüntü de onarılır, bugünü saymaz', () => {
    const bugunOncesi = {
      tarih: g(19), mevcutSeri: 4, enUzunSeri: 4, sonTamGun: g(18), seriBaslangici: g(15),
      toparlanmaDurumu: null, dondurulduMu: false, dondurulmaTarihi: null,
    };
    const sonuc = onar(durum({ bugunOncesi }), tam(0, 19), g(19));
    expect(sonuc).toMatchObject({ mevcutSeri: 20, enUzunSeri: 20 });
    expect(sonuc.bugunOncesi).toMatchObject({ mevcutSeri: 19, enUzunSeri: 19 });
  });

  it('kaydı olmayan kullanıcıda değişiklik yok', () => {
    const d = durum({ mevcutSeri: 0, enUzunSeri: 0, sonTamGun: null });
    expect(onar(d, [], g(20))).toEqual(d);
  });
});
