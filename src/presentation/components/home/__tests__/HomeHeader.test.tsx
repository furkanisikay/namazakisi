import React from 'react';
import { act } from 'react-test-renderer';
import renderer from 'react-test-renderer';
import { HomeHeader } from '../HomeHeader';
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
    durum: { uyari: '#FF6B35', hata: '#F44336', basarili: '#4CAF50' },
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
  bugunMu: true,
  onTarihTikla: jest.fn(),
  onKapilar: jest.fn(),
  kapiAdi: 'Fâtiha',
};

describe('HomeHeader — Erişilebilirlik ve metin', () => {
  it('kapı düğmesi sıradaki kapıyı adıyla söyler; sayı ve alev yok', () => {
    let tree: renderer.ReactTestRenderer;
    act(() => { tree = renderer.create(<HomeHeader {...temelProps} />); });
    expect(tree!.root.findAll((n) => n.props?.accessibilityLabel === 'Namazda söyledikleriniz: Fâtiha').length).toBeGreaterThan(0);
    expect(tree!.root.findAll((n) => n.props?.name === 'fire')).toHaveLength(0);
    const dugme = tree!.root.findAll((n) => n.props?.testID === 'baslik-kapi')[0];
    act(() => dugme.props.onPress());
    expect(temelProps.onKapilar).toHaveBeenCalledTimes(1);
  });

  it('bütün kapılar açıksa düğme adsız kalır', () => {
    let tree: renderer.ReactTestRenderer;
    act(() => { tree = renderer.create(<HomeHeader {...temelProps} kapiAdi={null} />); });
    expect(tree!.root.findAll((n) => n.props?.accessibilityLabel === 'Namazda söyledikleriniz').length).toBeGreaterThan(0);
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
