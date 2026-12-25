import * as React from 'react';
import { render } from '@testing-library/react-native';

jest.mock('@expo/vector-icons/FontAwesome5', () => () => null);
jest.mock('@expo/vector-icons/MaterialIcons', () => () => null);
jest.mock('expo-linear-gradient', () => ({ LinearGradient: ({ children }: { children: React.ReactNode }) => children }));
jest.mock('../../../../core/theme', () => ({ useTema: () => ({ koyuMu: false }) }));
jest.mock('../../Sharing/PaylasimModal', () => ({ PaylasimModal: () => null }));
jest.mock('../../Sharing/PaylasilabilirSeri', () => ({ PaylasilabilirSeri: () => null }));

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
