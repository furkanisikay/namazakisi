import * as React from 'react';
import { fireEvent, render } from '@testing-library/react-native';

jest.mock('@expo/vector-icons/FontAwesome5', () => () => null);
jest.mock('@expo/vector-icons/MaterialIcons', () => () => null);
jest.mock('expo-linear-gradient', () => ({ LinearGradient: ({ children }: { children: React.ReactNode }) => children }));
jest.mock('../../../../core/theme', () => ({ useTema: () => ({ koyuMu: false }) }));
jest.mock('../../Sharing/PaylasimModal', () => ({ PaylasimModal: () => null }));
jest.mock('../../Sharing/PaylasilabilirSeri', () => ({ PaylasilabilirSeri: () => null }));

const mockEkle = jest.fn();
let mockEklenebilir = false;
jest.mock('../../../../domain/services/YasayanSeriServisi', () => ({
  seriWidgetiEklenebilirMi: () => Promise.resolve(mockEklenebilir),
  seriWidgetiniEkle: () => mockEkle(),
}));

import { SeriKartiModal } from '../SeriKartiModal';

const ciz = (mevcutSeri: number) =>
  render(<SeriKartiModal gorunur onKapat={() => undefined} mevcutSeri={mevcutSeri} enUzunSeri={12} />);

it('seri 0 iken "ateşiniz yanıyor" demez ve paylaşım sunmaz; seri varken ikisi de durur', () => {
  const sifir = ciz(0);
  expect(sifir.queryByText('Seri ateşiniz yanıyor')).toBeNull();
  expect(sifir.queryByText('BAŞARINIZI PAYLAŞIN')).toBeNull();
  expect(sifir.getByText('günlük seri')).toBeTruthy();

  const var5 = ciz(5);
  expect(var5.getByText('Seri ateşiniz yanıyor')).toBeTruthy();
  expect(var5.getByText('BAŞARINIZI PAYLAŞIN')).toBeTruthy();
});

it('kalan korumayı ve kuralı gösterir; buz tutunca eski sayı durur, paylaşım gizlenir', () => {
  const canli = render(<SeriKartiModal gorunur onKapat={() => undefined} mevcutSeri={9} enUzunSeri={12} koruma={1} />);
  expect(canli.getByText('Kalan koruma: 1')).toBeTruthy();

  const buzlu = render(
    <SeriKartiModal
      gorunur onKapat={() => undefined} mevcutSeri={0} enUzunSeri={25}
      toparlanma={{ tamamlananGun: 0, hedefGunSayisi: 2, oncekiSeri: 25, baslangicTarihi: '2026-12-25' }}
    />
  );
  expect(buzlu.getByText('Buzun altında')).toBeTruthy();
  expect(buzlu.getByText('25')).toBeTruthy();
  expect(buzlu.queryByText('BAŞARINIZI PAYLAŞIN')).toBeNull();
});

it('başlatıcı destekliyorsa widget tek dokunuşla eklenir', async () => {
  mockEklenebilir = true;
  const e = ciz(5);
  fireEvent.press(await e.findByTestId('seri-widget-ekle'));
  expect(mockEkle).toHaveBeenCalledTimes(1);
  mockEklenebilir = false;
});
