import React from 'react';
import { Modal } from 'react-native';
import { act, fireEvent, render, waitFor } from '@testing-library/react-native';
import { IlIlceSecici } from '../IlIlceSecici';
import { TurkiyeKonumServisi } from '../../../domain/services/TurkiyeKonumServisi';
import { metin } from '../../../core/dil/aktifDil';

jest.mock('@expo/vector-icons/FontAwesome5', () => () => null);
jest.mock('../../../core/theme', () => ({
  useRenkler: () => ({
    kartArkaplan: '#FFFFFF', arkaplan: '#FAFAFA', sinir: '#E0E0E0', birincil: '#4CAF50', metin: '#212121', metinIkincil: '#757575',
    durum: { basarili: '#4CAF50', uyari: '#FFC107', hata: '#F44336', bilgi: '#2196F3' },
  }),
}));

const m = metin().konum.il;
const ILLER = [
  { id: 6, ad: 'Ankara', plakaKodu: '06', lat: 39.9, lng: 32.8 },
  { id: 34, ad: 'İstanbul', plakaKodu: '34', lat: 41, lng: 29 },
  { id: 35, ad: 'İzmir', plakaKodu: '35', lat: 38.4, lng: 27.1 },
];

const ac = async (onKonumSec = jest.fn()) => {
  const e = render(<IlIlceSecici seciliIlId={null} seciliIlceId={null} seciliIlAdi="" seciliIlceAdi="" onKonumSec={onKonumSec} />);
  await act(async () => undefined);
  fireEvent.press(e.getByText(m.konumSeciniz));
  await e.findByText('Ankara');
  return e;
};

beforeEach(() => {
  jest.restoreAllMocks();
  jest.spyOn(TurkiyeKonumServisi, 'illeriGetir').mockResolvedValue(ILLER as never);
});

it.each([['istanbul', 'İstanbul'], ['Istanbul', 'İstanbul'], ['izm', 'İzmir']])('"%s" yazınca %s bulunur', async (sorgu, il) => {
  const e = await ac();
  fireEvent.changeText(e.getByPlaceholderText(m.ilAra), sorgu);
  expect(e.getByText(il)).toBeTruthy();
  expect(e.queryByText('Ankara')).toBeNull();
});

it('pencere kapatılınca geç gelen ilçe listesi yok sayılır', async () => {
  let coz: (v: never) => void = () => undefined;
  jest.spyOn(TurkiyeKonumServisi, 'ilceleriGetir').mockReturnValue(new Promise((r) => (coz = r)));
  const onKonumSec = jest.fn();
  const e = await ac(onKonumSec);
  fireEvent.press(e.getByText('Ankara'));
  await waitFor(() => expect(TurkiyeKonumServisi.ilceleriGetir).toHaveBeenCalled());
  act(() => e.UNSAFE_getByType(Modal).props.onRequestClose());
  await act(async () => coz([] as never));
  expect(onKonumSec).not.toHaveBeenCalled();
});
