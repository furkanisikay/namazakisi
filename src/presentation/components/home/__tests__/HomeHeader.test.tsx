import React from 'react';
import { act } from 'react-test-renderer';
import renderer from 'react-test-renderer';
import { HomeHeader } from '../HomeHeader';
import { SERI_RENKLERI } from '../../../../core/constants/UygulamaSabitleri';
import { aktifDiliKur, aktifDilSifirla } from '../../../../core/dil/aktifDil';

jest.mock('@expo/vector-icons', () => ({ FontAwesome5: 'FontAwesome5' }));
// Kaynak alt yol import'u kullanır (denetim D-20) → kök mock'u alt yola da yansıt.
jest.mock('@expo/vector-icons/FontAwesome5', () => ({ __esModule: true, default: jest.requireMock('@expo/vector-icons').FontAwesome5 }));
jest.mock('@expo/vector-icons/MaterialIcons', () => ({ __esModule: true, default: jest.requireMock('@expo/vector-icons').MaterialIcons }));
jest.mock('../../../../core/theme', () => ({
  useRenkler: () => ({
    kartArkaplan: '#FFF',
    arkaplan: '#F5F5F5',
    sinir: '#E0E0E0',
    birincil: '#4CAF50',
    metin: '#212121',
    metinIkincil: '#757575',
    durum: { uyari: '#FF6B35', hata: '#F44336', basarili: '#4CAF50', bilgi: '#2196F3' },
  }),
  useTema: () => ({ koyuMu: false }),
}));
jest.mock('../../../../core/utils/TarihYardimcisi', () => ({
  ...jest.requireActual('../../../../core/utils/TarihYardimcisi'),
  tarihiGorunumFormatinaCevir: () => '21 Mart 2026',
  gunAdiniAl: () => 'Cumartesi',
}));

jest.useFakeTimers();

const temelProps = {
  tarih: '2026-03-21',
  streakGun: 10,
  bugunMu: true,
  onTarihTikla: jest.fn(),
  onSeriTikla: jest.fn(),
};

/**
 * Ağaçtan "fire" (alev) ikonu node'unu bulup gerçek `color` prop'unu döndürür.
 * Arka plan (SERI_RENKLERI.ATES + '20') veya alttaki etiket (satır 153'te
 * hardcoded '#f59e0b') gibi sızıntı kaynaklarını DEVRE DIŞI bırakır:
 * yalnızca ikona uygulanan `atesRenk` hesaplaması test edilir.
 */
function atesIkonRenginiAl(tree: renderer.ReactTestRenderer): string {
  // name === 'fire' yalnızca tek FontAwesome5 alev ikonuna uyar (kıble ikonu name="compass").
  const ikonlar = tree.root.findAll((node) => node.props?.name === 'fire');
  expect(ikonlar).toHaveLength(1);
  return ikonlar[0].props.color;
}

describe('HomeHeader — Seri ikonu', () => {
  it('normal modda ateş ikonu SERI_RENKLERI.ATES renginde (#FF6B35)', () => {
    let tree: renderer.ReactTestRenderer;
    act(() => { tree = renderer.create(<HomeHeader {...temelProps} />); });
    // İkonun gerçek color prop'u üretim sabitiyle (string literal değil) doğrulanır.
    expect(atesIkonRenginiAl(tree!)).toBe(SERI_RENKLERI.ATES);
    expect(SERI_RENKLERI.ATES).toBe('#FF6B35');
  });

  it('buz tutan seride alev yerine kar tanesi ve yalnız çözülme ilerlemesi görünür', () => {
    let tree: renderer.ReactTestRenderer;
    act(() => {
      tree = renderer.create(
        <HomeHeader {...temelProps} streakGun={0} toparlanmaModu={true} toparlanmaIlerleme={{ tamamlanan: 0, hedef: 2 }} />
      );
    });
    expect(tree!.root.findAll((n) => n.props?.name === 'fire')).toHaveLength(0);
    expect(tree!.root.findAll((n) => n.props?.name === 'snowflake')[0].props.color).toBe('#2196F3');
    const json = JSON.stringify(tree!.toJSON());
    expect(json).toContain('0/2');
    expect(json).not.toContain('0 Gün');
  });
});

describe('HomeHeader — Erişilebilirlik ve metin', () => {
  /**
   * Ağaçta verilen accessibilityLabel'a sahip en az bir node bulunduğunu doğrular.
   * Hem seri butonu hem ateş ikonu aynı etiketi taşıdığından >=1 beklenir.
   */
  function etiketliDugumSayisi(tree: renderer.ReactTestRenderer, etiket: string): number {
    return tree.root.findAll((n) => n.props?.accessibilityLabel === etiket).length;
  }

  // Görme engelli kullanıcı için kritik: normal seride buton 'Seri: N gün'
  // etiketini taşımalı (toparlanma etiketi DEĞİL). Etiket metni üretim
  // şablonundan (`Seri: ${streakGun} gün`) bozulursa bu test FAIL eder.
  it('normal modda accessibilityLabel "Seri: 10 gün"', () => {
    let tree: renderer.ReactTestRenderer;
    act(() => { tree = renderer.create(<HomeHeader {...temelProps} streakGun={10} />); });
    expect(etiketliDugumSayisi(tree!, 'Seri: 10 gün')).toBeGreaterThan(0);
    // Normal modda toparlanma etiketi SIZMAMALI.
    expect(etiketliDugumSayisi(tree!, 'Toparlanma modu: 0/3 gün tamamlandı')).toBe(0);
  });

  // Toparlanma modunda etiket ilerleme metnini taşımalı; normal seri etiketi
  // (örn. 'Seri: 10 gün') artık görünmemeli — ekran okuyucu yanlış bağlam vermez.
  it('toparlanma modunda accessibilityLabel "Toparlanma modu: 1/3 gün tamamlandı"', () => {
    let tree: renderer.ReactTestRenderer;
    act(() => {
      tree = renderer.create(
        <HomeHeader {...temelProps} streakGun={10} toparlanmaModu={true} toparlanmaIlerleme={{ tamamlanan: 1, hedef: 3 }} />
      );
    });
    expect(etiketliDugumSayisi(tree!, 'Toparlanma modu: 1/3 gün tamamlandı')).toBeGreaterThan(0);
    expect(etiketliDugumSayisi(tree!, 'Seri: 10 gün')).toBe(0);
  });

  // streakGun ekrana '<N> Gün' olarak yansımalı (satır 148). Sayı yanlış
  // prop'tan okunursa veya metin formatı bozulursa bu test FAIL eder.
  it('dünün eksiği beklenirken alev yerine kum saati çizilir; sayı durur, nedeni etikette okunur', () => {
    let tree: renderer.ReactTestRenderer;
    act(() => {
      tree = renderer.create(<HomeHeader {...temelProps} seriBekliyor="Son: öğlenin girişi, 13:09." />);
    });
    expect(tree!.root.findAll((n) => n.props?.name === 'fire')).toHaveLength(0);
    expect(tree!.root.findAll((n) => n.props?.name === 'hourglass-half').length).toBeGreaterThan(0);
    expect(tree!.root.findAll((n) => n.props?.accessibilityLabel === 'Seri: 10 gün. Son: öğlenin girişi, 13:09.').length).toBeGreaterThan(0);
  });

  it('streakGun ekrana "<N> Gün" olarak yazılır', () => {
    let tree: renderer.ReactTestRenderer;
    act(() => { tree = renderer.create(<HomeHeader {...temelProps} streakGun={42} />); });
    const json = JSON.stringify(tree!.toJSON());
    expect(json).toContain('42');
    expect(json).toContain('Gün');
  });

  // Tarih bağlam metni mantığı (satır 93): aktifGunMu en yüksek öncelik.
  it('aktifGunMu=true → "Aktif Gün" gösterir (bugünden bağımsız)', () => {
    let tree: renderer.ReactTestRenderer;
    act(() => {
      tree = renderer.create(<HomeHeader {...temelProps} aktifGunMu={true} bugunMu={false} />);
    });
    const json = JSON.stringify(tree!.toJSON());
    expect(json).toContain('Aktif Gün');
    expect(json).not.toContain('Seçili Tarih');
  });

  it('aktifGunMu yok + bugunMu=true → "Bugün" gösterir', () => {
    let tree: renderer.ReactTestRenderer;
    act(() => {
      tree = renderer.create(<HomeHeader {...temelProps} bugunMu={true} />);
    });
    const json = JSON.stringify(tree!.toJSON());
    expect(json).toContain('Bugün');
    expect(json).not.toContain('Aktif Gün');
    expect(json).not.toContain('Seçili Tarih');
  });

  it('aktifGunMu yok + bugunMu=false → "Seçili Tarih" gösterir', () => {
    let tree: renderer.ReactTestRenderer;
    act(() => {
      tree = renderer.create(<HomeHeader {...temelProps} bugunMu={false} />);
    });
    const json = JSON.stringify(tree!.toJSON());
    expect(json).toContain('Seçili Tarih');
    expect(json).not.toContain('Aktif Gün');
  });
});

describe('HomeHeader — gün adı ve yıl satırı', () => {
  afterEach(() => act(() => aktifDilSifirla()));

  const satir = (tree: renderer.ReactTestRenderer) =>
    tree.root.find((node) => node.props?.testID === 'baslik-gun-yil' && typeof node.type === 'string').props.children;

  it('Türkçede "Cumartesi, 2026"', () => {
    let tree: renderer.ReactTestRenderer;
    act(() => {
      tree = renderer.create(<HomeHeader {...temelProps} />);
    });
    expect(satir(tree!)).toBe('Cumartesi, 2026');
  });

  it('sıra ve ayraç sözlükten: Korecede yıl önce, virgülsüz ("2026년 …")', () => {
    act(() => {
      aktifDiliKur('ko');
    });
    let tree: renderer.ReactTestRenderer;
    act(() => {
      tree = renderer.create(<HomeHeader {...temelProps} />);
    });
    expect(satir(tree!)).toBe('2026년 Cumartesi');
  });
});
