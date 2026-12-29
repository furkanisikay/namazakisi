import { davetSozu } from '../../icerik/davetSozu';
import { aktifDiliKur, aktifDilSifirla, metin } from '../../dil/aktifDil';
import { DILLER } from '../../dil/diller';
import { basligiOlustur } from '../../utils/muhafizMetinYardimcisi';
import {
  baslikParcalari,
  gunSonuKarti, konumKarti,
  iftarGirdiKarti,
  kartSatiri,
  sahurBittiKarti,
  uyariKarti,
  vakitGirdiKarti,
  type KartUyarisi,
} from '../bildirimKarti';

const t = (saat: number, dk = 0) => new Date(2026, 11, 25, saat, dk);
const uyari = (u: Partial<KartUyarisi>): KartUyarisi => ({
  baslik: '',
  mesaj: 'Kıl.',
  vakit: 'ikindi',
  zaman: t(17, 28),
  yon: 'cikisaDogru',
  uyari: { kalanDk: 19, olcuDk: 19 },
  giris: t(15, 27),
  cikis: t(17, 47),
  ...u,
});

afterEach(() => aktifDilSifirla());

describe('bildirimKarti', () => {
  it('vakit çıkarken: üstte vakit, büyük satırda kalan süre, geçen pay', () => {
    const k = uyariKarti(uyari({ baslik: basligiOlustur('ikindi', 4, 19) }));
    expect(k).toEqual({
      ust: 'İkindi',
      buyuk: '19 dakika kaldı',
      gok: 'ikindi',
      ilerleme: 0.86,
    });
  });

  it('vakit girdikten sonra "kaldı" DENMEZ; geçen süre yazar', () => {
    const k = uyariKarti(uyari({ vakit: 'ogle', yon: 'girisindenItibaren', baslik: basligiOlustur('ogle', 1, 20, 'girisindenItibaren'), uyari: { kalanDk: 120, olcuDk: 20 } }));
    expect(k).toMatchObject({ ust: 'Öğle · Vakit girdi', buyuk: '20 dk oldu', gok: 'ogle' });
  });

  it('yoklamada üst satır vaktin girişini de yazar, kalan süre gövdededir', () => {
    expect(uyariKarti(uyari({ baslik: 'İkindi seni bekliyor' }))).toMatchObject({ ust: 'İkindi · 15:27', buyuk: 'İkindi seni bekliyor' });
  });

  it('gece sessizliği çapasında vakit çıkmıyor: süre yazılmaz', () => {
    const k = uyariKarti(uyari({ vakit: 'yatsi', baslik: 'Yatsı · uyumadan önce kıl ⏰' }));
    expect(k).toMatchObject({ ust: 'Yatsı', buyuk: 'Uyumadan önce kıl' });
    expect(k.ilerleme).toBeUndefined();
  });

  it.each([
    ['cuma_hatirlatma', 'Cuma · 45 dk kaldı · namaz yaklaşıyor', { ust: 'Cuma', buyuk: '19 dakika kaldı', sekil: 'cami', gok: 'yesil' }],
    ['camiye_git', 'İkindi · ezana 12 dk · camiye yola çık', { ust: 'İkindi · Camiye yola çık', buyuk: 'Ezana 12 dk', sekil: 'yol' }],
    ['takvim_cakisma', 'İkindi · etkinlik 16:00 · namazını önce kıl', { ust: 'İkindi · Etkinlik 16:00', buyuk: 'Namazını önce kıl', sekil: 'takvim' }],
    ['takvim_cakisma', 'İkindi · namaza bir ara ayır', { ust: 'İkindi', buyuk: 'Namaza bir ara ayır', sekil: 'takvim' }],
    ['oruc_sahur', 'Sahur · imsaka 45 dk', { ust: 'Sahur', buyuk: 'İmsaka 45 dk', sekil: 'sahur', gok: 'yatsi' }],
    ['yatis', 'Yatsı · kıl, öyle uyu', { ust: 'Yatsı', buyuk: 'Kıl, öyle uyu' }],
    ['muhasebe', 'Bugün 3/5 · Akşam, Yatsı işaretlenmemiş', { ust: 'Gün sonu', buyuk: 'Bugün 3/5', cumle: 'Akşam, Yatsı işaretlenmemiş', kunye: 'Kıl.', sekil: 'bes', sayi: 3 }],
  ])('%s: %s', (tip, baslik, beklenen) => {
    expect(uyariKarti(uyari({ baslik, ozel: { veri: { tip } } }))).toMatchObject(beklenen);
  });

  it('nafile: pencerenin bitişine kalan süre, uzunsa kısa birimle', () => {
    const k = uyariKarti(uyari({ baslik: 'Gecenin son üçte biri', zaman: t(2), cikis: t(6, 48), ozel: { veri: { tip: 'nafile', tur: 'teheccud' } } }));
    expect(k).toMatchObject({ ust: 'Teheccüd', buyuk: '4 sa 48 dk kaldı', gok: 'yatsi' });
  });

  it('özel bilgi yüke girmez: etkinlik adı yalnız bildirim gövdesinde', () => {
    const k = uyariKarti(uyari({ baslik: 'İkindi · etkinlik 16:00 · önce kıl', mesaj: '“Bütçe toplantısı” sürüyor.', ozel: { veri: { tip: 'takvim_cakisma' } } }));
    expect(JSON.stringify(k)).not.toContain('Bütçe');
  });

  it('vakit girdi, iftar, sahur ve gün sonu', () => {
    expect(vakitGirdiKarti('ogle')).toEqual({ ust: 'Öğle', buyuk: 'Vakit girdi', gok: 'ogle' });
    expect(iftarGirdiKarti(t(17, 48).getTime())).toMatchObject({ ust: 'Akşam 17:48', buyuk: davetSozu('iftar', t(17, 48))!.baslik, omurDk: 10 });
    expect(sahurBittiKarti(t(6, 48).getTime())).toMatchObject({ ust: 'İmsak 06:48', buyuk: davetSozu('orucBasladi', t(6, 48))!.baslik, omurDk: 10 });
    expect(gunSonuKarti(metin().bildirim.gunSonu.baslik)).toMatchObject({ ust: 'Seri', buyuk: 'Günü yarım bırakma' });
    expect(gunSonuKarti('Perşembe: Yatsı işaretli değil', 25)).toMatchObject({ ust: '25 günlük seri', buyuk: 'Perşembe: Yatsı işaretli değil' });
    expect(konumKarti('Palandöken, Erzurum')).toMatchObject({ ust: 'Konumunuz güncellendi', buyuk: 'Palandöken, Erzurum' });
  });

  it('satır temizliği: emoji gider, Türkçe i büyür, Hint yazısındaki birleştirici kalır', () => {
    expect(kartSatiri('imsaka 45 dk 🌙')).toBe('İmsaka 45 dk');
    expect(kartSatiri('⏱️ İkindi ⚠️')).toBe('İkindi');
    expect(kartSatiri('ക\u200Dഖ')).toBe('ക\u200Dഖ');
  });

  // Kart yeni metin yazmaz: başlık kalıpları her dilde aynı sayıda parçaya bölünmezse
  // satırlar kayar (kalan süre yerine eylem büyük yazılır).
  it('her dilde başlık kalıpları aynı sayıda parça', () => {
    const kaliplar = () => {
      const s = metin();
      return [
        ...[s.muhafiz.baslik.giris1, s.muhafiz.baslik.giris2, s.muhafiz.baslik.giris3, s.muhafiz.baslik.giris4],
        s.bildirim.cuma.baslik,
        s.bildirim.camiye.hazirlanBaslik,
        s.bildirim.camiye.yolaCikBaslik,
        s.bildirim.takvim.onceBaslik,
        s.bildirim.takvim.kaplarBaslik,
        s.bildirim.yatis.yatsiBaslik,
        s.bildirim.yatis.ozet,
        s.bildirim.gunSonu.baslik,
        s.oruc.bildirimBaslik,
        s.muhafiz.geceCapasi.baslik,
      ];
    };
    const beklenen = [3, 3, 3, 3, 3, 3, 3, 3, 2, 2, 2, 2, 2, 2];
    const sapan = DILLER.filter((d) => {
      aktifDiliKur(d.kod);
      return JSON.stringify(kaliplar().map((k) => baslikParcalari(k).length)) !== JSON.stringify(beklenen);
    }).map((d) => d.kod);
    expect(sapan).toEqual([]);
  });

  it('her dilde vakit çıkışı kartında sayı büyük satırda durur', () => {
    for (const d of DILLER) {
      aktifDiliKur(d.kod);
      const k = uyariKarti(uyari({ baslik: basligiOlustur('ikindi', 2, 19) }));
      expect(`${d.kod}: ${k.buyuk}`).toMatch(/19/);
      expect(k.buyuk).not.toMatch(/[{}]/);
    }
  });
});
