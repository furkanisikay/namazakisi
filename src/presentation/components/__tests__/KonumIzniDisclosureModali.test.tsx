import React from 'react';
import { Platform } from 'react-native';
import { render } from '@testing-library/react-native';
import { KonumIzniDisclosureModali } from '../KonumIzniDisclosureModali';
import { metin } from '../../../core/dil/aktifDil';

jest.mock('@expo/vector-icons/FontAwesome5', () => () => null);

const izin = metin().konum.izin;
const [, , cihazda, reklamYok] = izin.onPlan.maddeler;
const ciz = (os: 'ios' | 'android') => {
  jest.replaceProperty(Platform, 'OS', os);
  return render(<KonumIzniDisclosureModali gorunur tip="onPlan" onKabul={jest.fn()} onReddet={jest.fn()} />);
};
afterEach(() => jest.restoreAllMocks());

it('iPhone: saklama maddesi kendi yedeğini de söyler, reklam maddesi kendi açıklamasını taşır', () => {
  const e = ciz('ios');
  expect(e.getByText(`${cihazda.aciklama} ${izin.yedekIos}`)).toBeTruthy();
  expect(e.getByText(reklamYok.aciklama)).toBeTruthy();
  expect(e.queryByText(izin.kapatIos)).toBeNull();
});

it('Android: metin olduğu gibi kalır (telefon yedeği uygulamayı içermez)', () => {
  expect(ciz('android').getByText(cihazda.aciklama)).toBeTruthy();
});
