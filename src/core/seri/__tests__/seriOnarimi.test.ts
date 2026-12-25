import { seriyiKayittanOnar } from '../seriOnarimi';
import { gunEkle } from '../../utils/TarihYardimcisi';
import type { SeriDurumu } from '../../types/SeriTipleri';

const BAS = '2026-03-01';
const g = (i: number) => gunEkle(BAS, i);
const gunler = (ilk: number, son: number) => Array.from({ length: son - ilk + 1 }, (_, i) => g(ilk + i));
const YOK: ReadonlySet<string> = new Set();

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
    expect(seriyiKayittanOnar(durum(), gunler(0, 19), YOK, g(20))).toMatchObject({
      mevcutSeri: 20,
      enUzunSeri: 20,
      seriBaslangici: g(0),
    });
  });

  it('geçmişte bitmiş daha uzun zincir yalnız rekoru yükseltir', () => {
    const sonuc = seriyiKayittanOnar(durum(), [...gunler(0, 9), ...gunler(15, 19)], YOK, g(20));
    expect(sonuc).toMatchObject({ mevcutSeri: 5, enUzunSeri: 10 });
  });

  it('kurtarılmış seri kayıttaki zincirden uzunsa düşürülmez', () => {
    const d = durum({ mevcutSeri: 24, enUzunSeri: 30 });
    expect(seriyiKayittanOnar(d, gunler(18, 19), YOK, g(20))).toEqual(d);
  });

  it('gerçekte kopmamış seri için başlatılmış toparlanma kalkar; gerçek toparlanma durur', () => {
    const toparlanmaDurumu = { tamamlananGun: 1, baslangicTarihi: g(19), hedefGunSayisi: 2, oncekiSeri: 18 };
    const d = durum({ mevcutSeri: 18, enUzunSeri: 18, toparlanmaDurumu });
    expect(seriyiKayittanOnar(d, gunler(0, 19), YOK, g(20))).toMatchObject({ mevcutSeri: 20, toparlanmaDurumu: null });
    expect(seriyiKayittanOnar(d, [...gunler(0, 17), g(19)], YOK, g(20))).toEqual(d);
  });

  it('özel gün zinciri koparmaz, uzunluğa da katılmaz', () => {
    const ozel = new Set(gunler(5, 8));
    expect(seriyiKayittanOnar(durum(), [...gunler(0, 5), ...gunler(9, 19)], ozel, g(20))).toMatchObject({
      mevcutSeri: 16,
      enUzunSeri: 16,
    });
  });

  it('bugün geri alınırsa dönülecek görüntü de onarılır, bugünü saymaz', () => {
    const bugunOncesi = {
      tarih: g(19), mevcutSeri: 4, enUzunSeri: 4, sonTamGun: g(18), seriBaslangici: g(15),
      toparlanmaDurumu: null, dondurulduMu: false, dondurulmaTarihi: null,
    };
    const sonuc = seriyiKayittanOnar(durum({ bugunOncesi }), gunler(0, 19), YOK, g(19));
    expect(sonuc).toMatchObject({ mevcutSeri: 20, enUzunSeri: 20 });
    expect(sonuc.bugunOncesi).toMatchObject({ mevcutSeri: 19, enUzunSeri: 19 });
  });

  it('kaydı olmayan ya da hiç tam günü olmayan kullanıcıda değişiklik yok', () => {
    const d = durum({ mevcutSeri: 0, enUzunSeri: 0, sonTamGun: null });
    expect(seriyiKayittanOnar(d, [], YOK, g(20))).toEqual(d);
  });
});
