/** Hutbe sayfası: boş, gelmedi, okunuyor ve özlü hâller; "Yerini görün" doğru söze gider. */
import React from 'react';
import { ScrollView } from 'react-native';
import { act, fireEvent, render } from '@testing-library/react-native';
import { hutbeOkunuyorMu, sonCuma, type Hutbe } from '../../../core/hutbe/hutbe';
import { hutbeSesiniBirak } from '../../../domain/services/HutbeSesServisi';
import { CumaHutbesiSayfasi } from '../CumaHutbesiSayfasi';
import { HutbeMetniSayfasi } from '../HutbeMetniSayfasi';

const mockNavigate = jest.fn();
const mockAyarla = jest.fn();
let mockHutbeler: Hutbe[] = [];
let mockParams: object | undefined;
jest.mock('@react-navigation/native', () => ({
  useNavigation: () => ({ navigate: mockNavigate, push: jest.fn(), goBack: jest.fn() }),
  useRoute: () => ({ params: mockParams }),
  useIsFocused: () => true,
}));
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }));
jest.mock('@expo/vector-icons/FontAwesome5', () => () => null);
jest.mock('expo-font', () => ({ useFonts: () => [true] }));
jest.mock('../../../data/local/LocalKoordinatOkuyucu', () => ({ hamKoordinatOku: async () => null }));
jest.mock('../../../domain/services/HutbeSesServisi', () => ({ hutbeSesiHazirMi: () => false, hutbeSesiniBirak: jest.fn(), hutbeSesiniCal: jest.fn(), hutbeSesiniDuraklat: jest.fn() }));
jest.mock('../../components/hutbe/HutbePaylasModali', () => ({ HutbePaylasModali: () => null }));
jest.mock('../../hooks/useHareketAzalt', () => ({ useHareketAzalt: () => true }));
jest.mock('../../hooks/useHutbe', () => ({
  useHutbe: () => ({
    veri: { durum: { acik: true, dil: 'tr', ayarlar: {} }, arsiv: { kapali: false, hutbeler: mockHutbeler, sonDeneme: 0 } },
    iniyor: false,
    indir: jest.fn(),
    ayarla: mockAyarla,
  }),
}));
jest.mock('../../../core/hutbe/hutbe', () => {
  const gercek = jest.requireActual('../../../core/hutbe/hutbe');
  return { ...gercek, hutbeOkunuyorMu: jest.fn(() => false) };
});

const hutbe = (tarih: string, ek: Partial<Hutbe> = {}): Hutbe => ({
  tarih, baslik: 'Hayatın muhasebesi', metin: ['Bir söz. İkinci söz.', 'Son söz.'], dipnot: [], belge: null, ses: null, oz: null, ...ek,
});
const oz = { sozler: ['Bir söz.', 'Son söz.'], ayet: null, hadis: null, soru: 'Bu hafta ne yaptın?' };

const ac = async () => {
  const e = render(<CumaHutbesiSayfasi />);
  await act(async () => {
    fireEvent(e.getByTestId('hutbe-sayfasi'), 'layout', { nativeEvent: { layout: { width: 390, height: 800 } } });
  });
  return e;
};

describe('CumaHutbesiSayfasi', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockParams = undefined;
    (hutbeOkunuyorMu as jest.Mock).mockReturnValue(false);
    mockHutbeler = [hutbe(sonCuma(new Date()), { oz })];
  });

  it('hiç hutbe yokken indirme düğmesi vardır', async () => {
    mockHutbeler = [];
    expect((await ac()).getByTestId('hutbe-indir')).toBeTruthy();
  });

  it('bu haftanınki gelmediyse öncekini gösterir ve yeniden denetir', async () => {
    mockHutbeler = [hutbe('2020-01-03')];
    const e = await ac();
    expect(e.getByText('Hayatın muhasebesi')).toBeTruthy();
    expect(e.getByTestId('hutbe-yenile')).toBeTruthy();
  });

  it('söz metindeki yerine götürür, soru hatırlatması istenince yazılır', async () => {
    const e = await ac();
    fireEvent.press(e.getAllByLabelText('Yerini görün')[1]);
    expect(mockNavigate).toHaveBeenCalledWith('HutbeMetni', { tarih: mockHutbeler[0].tarih, vurgu: 1 });
    fireEvent.press(e.getByTestId('hutbe-soru-hatirlat'));
    expect(mockAyarla).toHaveBeenCalledWith({ soru: true });
  });

  it('özü onaylanmamış hutbede metnin yalnız başı görünür', async () => {
    const uzun = 'Zaman bir su misali akıp gidiyor. '.repeat(12);
    mockHutbeler = [hutbe(sonCuma(new Date()), { metin: ['Muhterem Müslümanlar!', uzun] })];
    const e = await ac();
    expect(e.getByText(uzun).props.numberOfLines).toBe(5);
    expect(e.getByTestId('hutbe-tamami')).toBeTruthy();
  });

  it('eski hutbede "bu haftanın" denmez, altında yalnız ondan öncekiler durur', async () => {
    mockHutbeler = [hutbe('2020-01-17', { baslik: 'Yeni' }), hutbe('2020-01-10', { oz }), hutbe('2020-01-03', { baslik: 'Eski' })];
    mockParams = { tarih: '2020-01-10' };
    const e = await ac();
    expect(e.getByText('Bu hafta ne yaptın?')).toBeTruthy();
    expect(e.queryByText('Bu haftanın sorusu')).toBeNull();
    expect(e.getByText('Eski')).toBeTruthy();
    expect(e.queryByText('Yeni')).toBeNull();
  });

  it('itiraz sonrası (metin ve ses kalkmış) tam metin düğmesi çıkmaz', async () => {
    mockHutbeler = [hutbe(sonCuma(new Date()), { oz, metin: [] })];
    const e = await ac();
    expect(e.queryByTestId('hutbe-tamami')).toBeNull();
    expect(e.queryByLabelText('Yerini görün')).toBeNull();
  });

  it('hutbe okunurken metin yerine dinleme çağrısı gelir, isteyen geçer', async () => {
    (hutbeOkunuyorMu as jest.Mock).mockReturnValue(true);
    const e = await ac();
    expect(e.queryByTestId('hutbe-oz')).toBeNull();
    expect(hutbeSesiniBirak).toHaveBeenCalled();
    fireEvent.press(e.getByTestId('hutbe-yine-de'));
    expect(e.getByTestId('hutbe-oz')).toBeTruthy();
  });
});

describe('HutbeMetniSayfasi', () => {
  it('metnin tamamını yazar, öze giren sözü boyar', () => {
    mockHutbeler = [hutbe('2026-12-25', { oz })];
    mockParams = { tarih: '2026-12-25', vurgu: 1 };
    const e = render(<HutbeMetniSayfasi />);
    expect(e.getByText('Bir söz.').props.style.backgroundColor).toBeTruthy();
    expect(e.getByText(/İkinci söz\./)).toBeTruthy();
  });

  it('"Yerini görün" paragrafın başına değil sözün satırına gider', () => {
    mockHutbeler = [hutbe('2026-12-25', { oz: { ...oz, sozler: ['İkinci söz.'] } })];
    mockParams = { tarih: '2026-12-25', vurgu: 0 };
    const scrollTo = jest.spyOn(ScrollView.prototype, 'scrollTo').mockImplementation(() => undefined);
    const e = render(<HutbeMetniSayfasi />);
    const paragraf = e.getByText(/Bir söz\./);
    fireEvent(paragraf, 'textLayout', { nativeEvent: { lines: [{ text: 'Bir söz. ', y: 0 }, { text: 'İkinci söz.', y: 300 }] } });
    fireEvent(paragraf, 'layout', { nativeEvent: { layout: { y: 100 } } });
    expect(scrollTo).toHaveBeenCalledWith({ y: 320, animated: false });
  });
});
