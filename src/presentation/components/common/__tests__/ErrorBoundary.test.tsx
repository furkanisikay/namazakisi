/**
 * ErrorBoundary — yedek ekran renkleri tema token'larından gelir.
 * Sınıf bileşeni hook kullanamadığı için TemaContext.Consumer ile okunur;
 * Provider yoksa varsayılan context (açık tema) devreye girmelidir.
 */
import React from 'react';
import { StyleSheet } from 'react-native';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import ErrorBoundary from '../ErrorBoundary';
import { TemaContext } from '../../../../core/theme/TemaContext';
import { ACIK_TEMA, KOYU_TEMA, RENK_PALETLERI, Tema } from '../../../../core/theme/temalar';

jest.mock('../../../../core/utils/Logger', () => ({
  Logger: { error: jest.fn(), warn: jest.fn(), info: jest.fn(), debug: jest.fn() },
}));

jest.mock('@expo/vector-icons/FontAwesome5', () => ({ __esModule: true, default: 'FontAwesome5' }));
const mockGonder = jest.fn();
const mockPaylas = jest.fn();
jest.mock('../../../../domain/services/TaniGonderServisi', () => ({
  mektubuGonder: (...a: unknown[]) => mockGonder(...a),
  mektubuPaylas: (...a: unknown[]) => mockPaylas(...a),
}));
jest.mock('../../../../domain/services/TaniRaporuServisi', () => ({ teknikKayitMetni: async () => 'KAYIT', telefonSatiri: () => 'Pixel 8, Android 16' }));

const Firlatan: React.FC = () => {
  throw new Error('Deneme hatası');
};

const baglamDegeri = (tema: Tema) => ({
  tema,
  palet: RENK_PALETLERI[0],
  mod: tema.mod === 'koyu' ? ('koyu' as const) : ('acik' as const),
  koyuMu: tema.mod === 'koyu',
  tumPaletler: RENK_PALETLERI,
  moduDegistir: jest.fn(),
  paletiDegistir: jest.fn(),
  yukleniyor: false,
});

const stilAl = (eleman: { props: { style?: unknown } }) =>
  StyleSheet.flatten(eleman.props.style as never) as Record<string, unknown>;

describe('ErrorBoundary yedek ekranı', () => {
  let konsolHatasi: jest.SpyInstance;

  beforeEach(() => {
    // React yakalanan hatayı konsola da yazar; test çıktısını kirletmesin.
    konsolHatasi = jest.spyOn(console, 'error').mockImplementation(() => {});
  });

  afterEach(() => {
    konsolHatasi.mockRestore();
  });

  it.each([
    ['açık', ACIK_TEMA],
    ['koyu', KOYU_TEMA],
  ])('%s temada renkler tema token\'larından gelir', (_ad, tema) => {
    render(
      <TemaContext.Provider value={baglamDegeri(tema)}>
        <ErrorBoundary>
          <Firlatan />
        </ErrorBoundary>
      </TemaContext.Provider>,
    );

    expect(stilAl(screen.getByText('Bu ekran açılamadı')).color).toBe(tema.renkler.metin);
    expect(stilAl(screen.getByRole('button', { name: 'Tekrar deneyin' })).backgroundColor).toBe(RENK_PALETLERI[0].birincil);
  });

  it('hata metni ve kod yığını ekranda durmaz', () => {
    render(<ErrorBoundary><Firlatan /></ErrorBoundary>);
    expect(screen.queryByText(/Deneme hatası|Component Stack/)).toBeNull();
  });

  it('yeniden denemede hemen dönen hata "Bize yazın"ı öne alır, düğme çağıranın sayfasını açar', () => {
    const onBizeYazin = jest.fn();
    render(<ErrorBoundary onBizeYazin={onBizeYazin}><Firlatan /></ErrorBoundary>);
    expect(screen.getAllByRole('button')[0].props.accessibilityLabel).toBe('Tekrar deneyin');
    fireEvent.press(screen.getByText('Tekrar deneyin'));
    expect(screen.getByText('Yine açılamadı')).toBeTruthy();
    expect(screen.getAllByRole('button')[0].props.accessibilityLabel).toBe('Bize yazın');
    fireEvent.press(screen.getByText('Bize yazın'));
    expect(onBizeYazin).toHaveBeenCalledTimes(1);
  });

  it('gezinme yoksa mektup kaydıyla doğrudan e-postada açılır, e-posta yoksa paylaşılır', async () => {
    mockGonder.mockResolvedValue('postaYok');
    render(<ErrorBoundary><Firlatan /></ErrorBoundary>);
    fireEvent.press(screen.getByText('Bize yazın'));
    await waitFor(() => expect(mockPaylas).toHaveBeenCalledWith(expect.objectContaining({ baslik: 'Ekran takıldı', ekler: [expect.any(String), 'Pixel 8, Android 16'] }), 'KAYIT'));
  });

  it('Provider olmadan da yedek ekran varsayılan (açık) temayla çizilir', () => {
    render(
      <ErrorBoundary>
        <Firlatan />
      </ErrorBoundary>,
    );

    expect(stilAl(screen.getByText('Bu ekran açılamadı')).color).toBe(ACIK_TEMA.renkler.metin);
    expect(screen.getByRole('button', { name: 'Tekrar deneyin' })).toBeTruthy();
  });
});
