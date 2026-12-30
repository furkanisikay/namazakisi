/**
 * "Neler Yeni" çok dil: Türkçe katalog birebir; İngilizcede yalnız çevirisi olan öğe, metni
 * Türkçe harf taşımaz ve duyuru kurallarına uyar (sürüm/izin şartı yok, teknik terim yok).
 */
import { YENI_OZELLIKLER } from '../YeniOzellikler';
import { YENI_OZELLIK_CEVIRILERI } from '../yeniOzellikCevirileri';
import { yeniOzelliklerDilde } from '../yeniOzellikDili';
import { DILLER } from '../../dil/diller';

it('Türkçe katalog değişmeden döner', () => {
  expect(yeniOzelliklerDilde('tr')).toEqual(YENI_OZELLIKLER);
});

it('İngilizcede yalnız çevirisi olan öğeler, sıra ve kimlik korunur', () => {
  const en = yeniOzelliklerDilde('en');
  expect(en.length).toBeGreaterThanOrEqual(8);
  expect(en.map((o) => o.id)).toEqual(YENI_OZELLIKLER.filter((o) => YENI_OZELLIK_CEVIRILERI[o.id]?.en ?? o.sozlukten).map((o) => o.id));
  for (const o of en) {
    const metinler = [o.baslik, o.aciklama, o.detayAciklama ?? '', o.ctaEtiketi ?? '', ...(o.detaylar ?? [])];
    for (const m of metinler) {
      expect(m).not.toMatch(/[çğıöşüÇĞİÖŞÜ]/);
      expect(m).not.toMatch(/\b(TTS|channel|API|Android \d|iOS \d|permission)\b/i);
    }
    // CTA varsa hedef sayfa da olmalı (Türkçe öğeyle aynı kural).
    if (o.ctaEtiketi) expect(o.hedefSayfa).toBeTruthy();
  }
});

it('Türkiye\'ye özgü yol (7 haneli TV kodu) çeviride anlatılmaz', () => {
  // Kod maddesi yalnız Türkçede durur; çevirilerin hiçbirinde "7" geçmez.
  const tv = YENI_OZELLIKLER.find((o) => o.id === 'cihaz-agi-tv-esitleme')!;
  expect(tv.detaylar?.join(' ')).toContain('7 haneli');
  for (const c of Object.values(YENI_OZELLIK_CEVIRILERI[tv.id])) {
    expect([c.baslik, c.aciklama, c.detayAciklama ?? '', ...(c.detaylar ?? [])].join(' ')).not.toMatch(/7/);
  }
});

it('dil duyurusu seçilebilir dil sayısını söyler (dil eklenince metin bayatlamasın)', () => {
  const dil = YENI_OZELLIKLER.find((o) => o.id === 'uygulama-dili');
  const sayi = DILLER.filter((d) => d.secilebilir).length;
  expect(dil?.baslik).toContain(`${sayi} dil`);
  expect(dil?.aciklama).toContain(`${sayi} dil`);
});

it('her çeviri katalogdaki bir öğeye aittir', () => {
  const idler = YENI_OZELLIKLER.map((o) => o.id);
  expect(Object.keys(YENI_OZELLIK_CEVIRILERI).filter((id) => !idler.includes(id))).toEqual([]);
});

it('Türkçe açılışta çeviriler yüklenmez', () => {
  jest.isolateModules(() => {
    const yuklendi = jest.fn();
    jest.doMock('../yeniOzellikCevirileri', () => {
      yuklendi();
      return { YENI_OZELLIK_CEVIRILERI: {} };
    });
    const { yeniOzelliklerDilde: dilde } = require('../yeniOzellikDili') as typeof import('../yeniOzellikDili');
    dilde('tr');
    expect(yuklendi).not.toHaveBeenCalled();
    dilde('en');
    expect(yuklendi).toHaveBeenCalled();
  });
});
