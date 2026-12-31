import React from 'react';
import { fireEvent, render } from '@testing-library/react-native';
import { IlIlceSecici } from '../IlIlceSecici';
import { metin } from '../../../core/dil/aktifDil';

jest.mock('@expo/vector-icons/FontAwesome5', () => () => null);
jest.mock('../../../core/theme', () => ({
  useRenkler: () => ({
    kartArkaplan: '#FFFFFF', arkaplan: '#FAFAFA', sinir: '#E0E0E0', birincil: '#4CAF50', metin: '#212121', metinIkincil: '#757575',
    durum: { basarili: '#4CAF50', uyari: '#FFC107', hata: '#F44336', bilgi: '#2196F3' },
  }),
}));

const m = metin().konum.il;

const ac = async (onKonumSec = jest.fn()) => {
  const e = render(<IlIlceSecici seciliIlId={null} seciliIlceId={null} seciliIlAdi="" seciliIlceAdi="" onKonumSec={onKonumSec} />);
  fireEvent.press(e.getByText(m.konumSeciniz));
  await e.findByText('Ankara');
  return e;
};

it.each([['istanbul', 'İstanbul'], ['Istanbul', 'İstanbul'], ['izm', 'İzmir']])('"%s" yazınca %s bulunur', async (sorgu, il) => {
  const e = await ac();
  fireEvent.changeText(e.getByPlaceholderText(m.ilAra), sorgu);
  expect(e.getByText(il)).toBeTruthy();
  expect(e.queryByText('Ankara')).toBeNull();
});

it('il ve ilçe seçimi ağ kullanmadan çalışır, ilçe merkezinin koordinatını verir', async () => {
  const ag = jest.spyOn(global, 'fetch');
  const onKonumSec = jest.fn();
  const e = await ac(onKonumSec);
  fireEvent.changeText(e.getByPlaceholderText(m.ilAra), 'istanbul');
  fireEvent.press(e.getByText('İstanbul'));
  fireEvent.changeText(e.getByPlaceholderText(m.ilceAra), 'silivri');
  fireEvent.press(e.getByText('Silivri'));
  expect(onKonumSec).toHaveBeenCalledWith(
    expect.objectContaining({ id: 34, ad: 'İstanbul' }),
    expect.objectContaining({ ilId: 34, ad: 'Silivri', lng: expect.closeTo(28.25, 1) }),
  );
  expect(ag).not.toHaveBeenCalled();
});
