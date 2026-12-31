import * as React from 'react';
import { act, fireEvent, render, waitFor } from '@testing-library/react-native';
import { Linking } from 'react-native';

jest.mock('@expo/vector-icons/FontAwesome5', () => () => null);
const mockCagir = jest.fn();
jest.mock('@expo/dom-webview', () => {
  const R = jest.requireActual('react');
  const { View } = jest.requireActual('react-native');
  return {
    WebView: R.forwardRef((props: object, ref: unknown) => {
      R.useImperativeHandle(ref, () => ({ injectJavaScript: mockCagir }));
      return R.createElement(View, props);
    }),
  };
});
const mockKeepAwake = jest.fn();
jest.mock('expo-keep-awake', () => ({ useKeepAwake: () => mockKeepAwake() }));
const mockVarlik = jest.fn();
jest.mock('../../../data/local/rehberVarliklari', () => ({ rehberVarliklariniAl: () => mockVarlik() }));
const mockAnlat = jest.fn();
const mockSus = jest.fn();
const mockKulaklik = jest.fn();
jest.mock('../../../domain/services/RehberAnlatimServisi', () => ({
  rehberAnlat: (...a: unknown[]) => mockAnlat(...a),
  rehberSus: () => mockSus(),
  kulaklikVarMi: () => mockKulaklik(),
}));
const mockCami = jest.fn();
jest.mock('../../../../modules/expo-cami-geofence/src', () => ({ durumAl: () => mockCami() }));

const mockCal = jest.fn();
const mockHazirla = jest.fn();
const mockKayitSus = jest.fn();
jest.mock('../../../domain/services/RehberSesServisi', () => ({
  rehberKaydiCal: (...a: unknown[]) => mockCal(...a),
  rehberKaydiHazirla: (...a: unknown[]) => mockHazirla(...a),
  rehberKaydiSus: () => mockKayitSus(),
}));
jest.mock('@expo/vector-icons/FontAwesome5', () => 'Ikon');
const mockTvVar = jest.fn();
const mockKomut = jest.fn();
jest.mock('../../../domain/services/TvSenkronServisi', () => ({
  TvSenkronServisi: { getInstance: () => ({ tvVarMi: () => mockTvVar(), komutGonder: (...a: unknown[]) => mockKomut(...a) }) },
}));
jest.mock('../../components/common/KisaBildirim', () => ({ kisaBildirimGoster: jest.fn() }));
const mockSiradaki = jest.fn();
jest.mock('../../../domain/services/SiradakiNamazServisi', () => ({ siradakiNamaziBul: (...a: unknown[]) => mockSiradaki(...a) }));

import { NamazRehberiSayfasi } from '../NamazRehberiSayfasi';
import { Depolama } from '../../../data/local/Depolama';
import { DEPOLAMA_ANAHTARLARI } from '../../../core/constants/UygulamaSabitleri';

const ANAHTAR = DEPOLAMA_ANAHTARLARI.NAMAZ_REHBERI_TERCIHI;
const VERI = { oda: 'file:///o', erkek: 'file:///e', kadin: 'file:///k' };

beforeEach(async () => {
  jest.clearAllMocks();
  mockVarlik.mockResolvedValue({ sayfa: 'file:///s.html', yazi: [], veri: VERI });
  mockAnlat.mockResolvedValue('bitti');
  mockSus.mockResolvedValue(undefined);
  mockCal.mockResolvedValue('bitti');
  mockKulaklik.mockResolvedValue(true);
  mockCami.mockResolvedValue(null);
  mockTvVar.mockResolvedValue(false);
  mockKomut.mockResolvedValue({ sonuc: 'tamam', tv: { aliciKimlik: 'tv1', aliciAdi: 'Salon TV' } });
  mockSiradaki.mockResolvedValue({ id: 'ikindi', gun: '2026-12-24', saat: '15:27', saatler: { sabah: '06:48' } });
  await Depolama.sil(ANAHTAR);
});

async function ac() {
  const ekran = await render(<NamazRehberiSayfasi />);
  const web = await waitFor(() => ekran.getByTestId('rehber-web'));
  const mesaj = (m: object) =>
    act(async () => {
      ekran.getByTestId('rehber-web').props.onMessage({ nativeEvent: { data: JSON.stringify(m) } });
    });
  return { ekran, web, mesaj };
}

describe('NamazRehberiSayfasi', () => {
  it('sayfayı uygulamanın içindeki dosyalarla ve saklanan tercihle açar', async () => {
    await Depolama.yaz(ANAHTAR, { cins: 'kadin' });
    const { web } = await ac();
    expect(web.props.source).toEqual({ uri: 'file:///s.html' });
    expect(web.props.injectedJavaScriptObject).toMatchObject({
      veri: VERI,
      saklanan: { cins: 'kadin' },
      dil: 'tr',
      rtl: false,
      metin: { dugme: { erkek: 'Erkek' } },
      simdi: { id: 'ikindi', saat: '15:27', saatler: { sabah: '06:48' } },
      rakamlar: '0123456789',
      adlar: { ikindi: 'İkindi', kusluk: 'Kuşluk' },
      kucuk: { ikindi: 'ikindi' },
      kabul: 'Kabul olsun',
    });
    expect(mockSiradaki).toHaveBeenCalledWith(true);
  });

  it('sıradaki namaz bulunamazsa rehber yine açılır', async () => {
    mockSiradaki.mockRejectedValue(new Error('yok'));
    const { web } = await ac();
    expect(web.props.injectedJavaScriptObject.simdi).toBeNull();
  });

  it('âyeti kayıttan çalar, sırası geleni önceden indirir, susunca ikisini de susturur', async () => {
    const { mesaj } = await ac();
    await mesaj({ tur: 'hazirla', ayetler: ['1:1'] });
    await mesaj({ tur: 'cal', no: 3, ses: '1:1' });
    expect(mockHazirla).toHaveBeenCalledWith(['1:1']);
    expect(mockCal).toHaveBeenCalledWith('1:1', expect.any(Function));
    await act(async () => mockCal.mock.calls[0][1]());
    expect(mockCagir).toHaveBeenCalledWith(expect.stringContaining('sozBasladi(3)'));
    expect(mockCagir).toHaveBeenCalledWith(expect.stringContaining("sozBitti(3,'bitti')"));
    await mesaj({ tur: 'sus' });
    expect(mockKayitSus).toHaveBeenCalled();
    expect(mockSus).toHaveBeenCalled();
  });

  it('"yalnız kulaklıktan" açıkken kulaklık yoksa hiç ses vermez, sayfaya söyler; takılıysa çalar', async () => {
    const { mesaj } = await ac();
    mockKulaklik.mockResolvedValueOnce(false).mockRejectedValueOnce(new Error('eski sürüm'));
    await mesaj({ tur: 'cal', no: 1, ses: '1:1', kulaklik: true });
    await mesaj({ tur: 'soyle', no: 2, metin: 'Rükû.', yavas: false, kulaklik: true });
    expect(mockCal).not.toHaveBeenCalled();
    expect(mockAnlat).not.toHaveBeenCalled();
    for (const no of [1, 2]) expect(mockCagir).toHaveBeenCalledWith(expect.stringContaining(`sozBitti(${no},'kulaklik-yok')`));
    await mesaj({ tur: 'cal', no: 3, ses: '1:1', kulaklik: true });
    expect(mockCagir).toHaveBeenCalledWith(expect.stringContaining("sozBitti(3,'bitti')"));
  });

  it('istenen namaz ya da konuyla açılır; açıkken başka hedef gelirse yeniden kurulur', async () => {
    const ekran = await render(<NamazRehberiSayfasi route={{ params: { namaz: 'tesbihat' } }} />);
    const ayar = () => ekran.getByTestId('rehber-web').props.injectedJavaScriptObject;
    await waitFor(() => expect(ayar()).toMatchObject({ namaz: 'tesbihat', camide: false }));
    mockCami.mockResolvedValue({ camide: { id: 'c1' } });
    await ekran.rerender(<NamazRehberiSayfasi route={{ params: { konu: 'yanilma' } }} />);
    await waitFor(() => expect(ayar()).toMatchObject({ konu: 'yanilma', camide: true }));
  });

  it('ana ekrandan açıldıysa geri dönüş ana ekrana gider, Ayarlar\'dan açıldıysa gitmez', async () => {
    for (const [anaEkrandan, eylem, sayi] of [[true, 'POP', 1], [true, 'POP_TO_TOP', 0], [undefined, 'POP', 0]] as const) {
      const git = jest.fn();
      let kaldir: (e: { data: { action: { type: string } } }) => void = () => undefined;
      const navigation = { addListener: (_: string, c: typeof kaldir) => ((kaldir = c), jest.fn()), getParent: () => ({ navigate: git }) };
      const ekran = await render(<NamazRehberiSayfasi route={{ params: { anaEkrandan } }} navigation={navigation} />);
      kaldir({ data: { action: { type: eylem } } });
      await new Promise((r) => setTimeout(r, 5));
      expect(git).toHaveBeenCalledTimes(sayi);
      await ekran.unmount();
    }
  });

  it('kısa sürede dönen kaldığı adımdan sürdürür; başka namaz, konu ya da geçen süre baştan açar', async () => {
    const yer = { namaz: 'ogle', sira: 1, no: 4, tur: 1, imam: true, yetisme: 0 };
    const { ekran, mesaj } = await ac();
    await mesaj({ tur: 'yer', yer });
    await ekran.unmount();
    const acilan = async (params?: object) => {
      const e = await render(<NamazRehberiSayfasi route={{ params: params as never }} />);
      const web = await waitFor(() => e.getByTestId('rehber-web'));
      const sonuc = web.props.injectedJavaScriptObject.yer;
      await e.unmount();
      return sonuc;
    };
    expect(await acilan()).toEqual(yer);
    expect(await acilan({ namaz: 'ogle' })).toEqual(yer);
    expect(await acilan({ namaz: 'tesbihat' })).toBeUndefined();
    expect(await acilan({ konu: 'yanilma' })).toBeUndefined();
    const simdi = jest.spyOn(Date, 'now').mockReturnValue(Date.now() + 16 * 60_000);
    expect(await acilan()).toBeUndefined();
    simdi.mockRestore();
  });

  it('televizyon varsa başlıktan açılır; duruş değişince televizyon da değişir, çıkınca kapanır', async () => {
    mockTvVar.mockResolvedValue(true);
    let sag: (() => React.ReactElement<{ onPress: () => void; accessibilityState: object }>) | undefined;
    const navigation = { addListener: () => jest.fn(), getParent: () => undefined, setOptions: (o: { headerRight?: () => unknown }) => (sag = o.headerRight as never) };
    const ekran = await render(<NamazRehberiSayfasi navigation={navigation} />);
    const web = await waitFor(() => ekran.getByTestId('rehber-web'));
    const yer = (durus: string) =>
      act(async () => web.props.onMessage({ nativeEvent: { data: JSON.stringify({ tur: 'yer', durus, yer: { namaz: 'ogle', sira: 0, no: 0, tur: 1 } }) } }));
    await yer('kiyam');
    expect(mockKomut).not.toHaveBeenCalled();
    await waitFor(() => expect(sag).toBeDefined());
    await act(async () => sag!().props.onPress());
    expect(mockKomut).toHaveBeenLastCalledWith({ tur: 'rehber', durus: 2, kadin: false });
    expect(sag!().props.accessibilityState).toEqual({ checked: true });
    await yer('ruku');
    expect(mockKomut).toHaveBeenLastCalledWith({ tur: 'rehber', durus: 3, kadin: false }, 'tv1');
    await yer('ruku');
    expect(mockKomut).toHaveBeenCalledTimes(2);
    await ekran.unmount();
    expect(mockKomut).toHaveBeenLastCalledWith({ tur: 'rehberKapat' }, 'tv1');
  });

  it('televizyon yoksa başlıkta düğme yok', async () => {
    const setOptions = jest.fn();
    const ekran = await render(<NamazRehberiSayfasi navigation={{ addListener: () => jest.fn(), getParent: () => undefined, setOptions }} />);
    await waitFor(() => ekran.getByTestId('rehber-web'));
    expect(setOptions).not.toHaveBeenCalled();
  });

  it('tercihleri birleştirerek saklar', async () => {
    const { mesaj } = await ac();
    await mesaj({ tur: 'sakla', anahtar: 'cins', deger: 'kadin' });
    await mesaj({ tur: 'sakla', anahtar: 'ipucu', deger: true });
    await waitFor(async () => expect(await Depolama.oku(ANAHTAR)).toEqual({ cins: 'kadin', ipucu: true }));
  });

  it('sözü okur, bitince aynı numarayla sayfaya bildirir; ekrandan çıkınca susar', async () => {
    const { ekran, mesaj } = await ac();
    await mesaj({ tur: 'soyle', no: 7, metin: 'Rükû.', yavas: true });
    expect(mockAnlat).toHaveBeenCalledWith('Rükû.', true);
    expect(mockCagir).toHaveBeenCalledWith(expect.stringContaining("sozBitti(7,'bitti')"));
    mockSus.mockClear();
    await ekran.unmount();
    expect(mockSus).toHaveBeenCalled();
  });

  it('ekranı yalnız oynarken açık tutar', async () => {
    const { mesaj } = await ac();
    expect(mockKeepAwake).not.toHaveBeenCalled();
    await mesaj({ tur: 'oyna', acik: true });
    expect(mockKeepAwake).toHaveBeenCalled();
  });

  it('kaynak bağlantısı sabit adrese gider, sayfadan gelen adres kullanılmaz', async () => {
    const url = jest.spyOn(Linking, 'openURL').mockResolvedValue(true as never);
    const { mesaj } = await ac();
    await mesaj({ tur: 'kaynak', adres: 'https://kotu.example' });
    expect(url).toHaveBeenCalledWith('https://doi.org/10.48623/APERTA.252060');
  });

  it('dosyalar açılamazsa hata gösterir, "Tekrar deneyin" yeniden açar', async () => {
    mockVarlik.mockRejectedValueOnce(new Error('yok'));
    const ekran = await render(<NamazRehberiSayfasi />);
    const dugme = await waitFor(() => ekran.getByText('Tekrar deneyin'));
    await fireEvent.press(dugme);
    await waitFor(() => ekran.getByTestId('rehber-web'));
  });

  it('sistem sayfayı kapatırsa yeniden kurar, üçüncüde durup hata gösterir', async () => {
    const { ekran } = await ac();
    for (let i = 0; i < 3; i++) {
      const web = await waitFor(() => ekran.getByTestId('rehber-web'));
      await act(async () => web.props.onRenderProcessGone());
    }
    await waitFor(() => ekran.getByText('Tekrar deneyin'));
    expect(mockVarlik).toHaveBeenCalledTimes(3);
  });
});
