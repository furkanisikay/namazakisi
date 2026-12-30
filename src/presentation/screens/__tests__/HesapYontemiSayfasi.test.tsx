/**
 * Ayarlar > Namaz vakitleri > Hesap yöntemi: ülkeye göre önerilen takvim, ikindi seçimi,
 * kalıcı dakika düzeltmesi. Kaydetme diske yazar ve etkin hesabı değiştirir; Türkiye'de
 * varsayılan Diyanet'tir ve hiçbir şey kendiliğinden değişmez.
 */
import React from 'react';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import { fireEvent, render, waitFor } from '@testing-library/react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

jest.mock('@expo/vector-icons/FontAwesome5', () => {
  const { Text } = require('react-native');
  return (props: { name: string }) => <Text>{props.name}</Text>;
});
jest.mock('../../../core/theme', () => ({
  useRenkler: () => ({
    kartArkaplan: '#FFFFFF', arkaplan: '#FAFAFA', sinir: '#E0E0E0', birincil: '#4CAF50',
    birincilMetin: '#FFFFFF', metin: '#212121', metinIkincil: '#757575',
    durum: { basarili: '#4CAF50', uyari: '#FFC107', hata: '#F44336', bilgi: '#2196F3', dikkat: '#E65100' },
  }),
}));
jest.mock('../../../core/feedback', () => ({ useFeedback: () => ({ butonTiklandiFeedback: jest.fn() }) }));
jest.mock('../../components/common/KisaBildirim', () => ({ kisaBildirimGoster: jest.fn() }));
const mockYay = jest.fn(async () => undefined);
jest.mock('../../../domain/services/KonumDegisikligiServisi', () => ({ konumDegistiUygula: mockYay }));

import hesapReducer from '../../store/hesapSlice';
import { HesapYontemiSayfasi } from '../HesapYontemiSayfasi';
import { DEPOLAMA_ANAHTARLARI } from '../../../core/constants/UygulamaSabitleri';
import { HesapAyariServisi } from '../../../domain/services/HesapAyariServisi';
import { aktifHesapAyari, aktifHesapSifirla } from '../../../core/vakit/aktifHesap';
import { ingilizceyeGec, turkceKalanlar } from '../../../__tests__/yardimci/ingilizceDenetimi';

const kur = (konum: Record<string, unknown>) => {
  const store = configureStore({ reducer: { hesap: hesapReducer, konum: (s = konum) => s } });
  const sonuc = render(
    <Provider store={store}>
      <HesapYontemiSayfasi />
    </Provider>,
  );
  return { store, ...sonuc };
};

const KUALA_LUMPUR = {
  konumModu: 'manuel', seciliIlId: null, seciliIlAdi: 'Kuala Lumpur', seciliIlceAdi: '',
  koordinatlar: { lat: 3.141, lng: 101.687 }, ulkeKodu: 'MY',
  dunyaSehri: { ad: 'Kuala Lumpur', ulke: 'MY', bolge: 'Kuala Lumpur', saatDilimi: 'Asia/Kuala_Lumpur' },
};

beforeEach(async () => {
  jest.clearAllMocks();
  await AsyncStorage.clear();
  aktifHesapSifirla();
  HesapAyariServisi._sifirla();
});

describe('HesapYontemiSayfasi', () => {
  it("Türkiye'de Diyanet seçili ve ölçülmüş görünür", async () => {
    const { getByText, getAllByText, getByLabelText, store } = kur({ konumModu: 'manuel', seciliIlId: 26, seciliIlAdi: 'Eskişehir', koordinatlar: { lat: 39.77, lng: 30.52 } });
    await waitFor(() => expect(store.getState().hesap.yuklendi).toBe(true));
    expect(getAllByText('Diyanet (Türkiye)').length).toBeGreaterThan(0);
    expect(getByLabelText(/^Diyanet \(Türkiye\)\./).props.accessibilityState).toMatchObject({ selected: true });
    expect(getByText('Resmî takvimle ölçüldü')).toBeTruthy();
    expect(getByText('İkindi: Asr-ı evvel')).toBeTruthy();
  });

  it("Malezya'da JAKIM önerilir; seçince diske yazılır, etkin olur ve yayılır", async () => {
    const { getByLabelText, getByText, store } = kur(KUALA_LUMPUR);
    await waitFor(() => expect(store.getState().hesap.yuklendi).toBe(true));
    expect(getByText(/Malezya için önerilen/)).toBeTruthy();
    fireEvent.press(getByLabelText(/^JAKIM \(Malezya\)\./));
    await waitFor(async () =>
      expect(JSON.parse((await AsyncStorage.getItem(DEPOLAMA_ANAHTARLARI.HESAP_AYARI)) ?? '{}').profil).toBe('jakim'),
    );
    expect(aktifHesapAyari().profil).toBe('jakim');
    await waitFor(() => expect(mockYay).toHaveBeenCalledWith({ lat: 3.141, lng: 101.687 }));
  });

  it('ikindi ve dakika düzeltmesi kalıcı yazılır', async () => {
    const { getByLabelText, store } = kur(KUALA_LUMPUR);
    await waitFor(() => expect(store.getState().hesap.yuklendi).toBe(true));
    fireEvent.press(getByLabelText(/^Asr-ı sânî\./));
    await waitFor(() => expect(store.getState().hesap.ayar.ikindi).toBe('sani'));
    fireEvent.press(getByLabelText('Akşam vaktini bir dakika geciktirin'));
    await waitFor(() => expect(store.getState().hesap.ayar.ofsetler).toEqual({ aksam: 1 }));
    const disk = JSON.parse((await AsyncStorage.getItem(DEPOLAMA_ANAHTARLARI.HESAP_AYARI)) ?? '{}');
    expect(disk).toMatchObject({ ikindi: 'sani', ofsetler: { aksam: 1 }, secildi: true });
  });
});

describe('art arda değişiklik', () => {
  const ARTIR = 'Akşam vaktini bir dakika geciktirin';
  const diskteki = async () => JSON.parse((await AsyncStorage.getItem(DEPOLAMA_ANAHTARLARI.HESAP_AYARI)) ?? '{}');

  it('NÖBETÇİ: yayma sürerken gelen değişiklikler birbirini ezmez, tek turla yayılır', async () => {
    let bitir: () => void = () => {};
    mockYay.mockImplementationOnce(() => new Promise<undefined>((c) => { bitir = () => c(undefined); }));
    const { getByLabelText, store } = kur(KUALA_LUMPUR);
    await waitFor(() => expect(store.getState().hesap.yuklendi).toBe(true));

    fireEvent.press(getByLabelText(ARTIR));
    fireEvent.press(getByLabelText(ARTIR));
    fireEvent.press(getByLabelText(ARTIR));
    await waitFor(() => expect(mockYay).toHaveBeenCalledTimes(1));
    fireEvent.press(getByLabelText(/^Asr-ı sânî\./));

    const beklenen = { ofsetler: { aksam: 3 }, ikindi: 'sani' };
    expect(store.getState().hesap.ayar).toMatchObject(beklenen);
    await waitFor(async () => expect(await diskteki()).toMatchObject(beklenen));
    expect(mockYay).toHaveBeenCalledTimes(1);
    bitir();
    await waitFor(() => expect(mockYay).toHaveBeenCalledTimes(2));
    await waitFor(() => expect(store.getState().hesap.ayar).toMatchObject(beklenen));
  });

  it('kayıt başarısızsa ekran diskteki değere döner', async () => {
    const { getByLabelText, store } = kur(KUALA_LUMPUR);
    await waitFor(() => expect(store.getState().hesap.yuklendi).toBe(true));
    const casus = jest.spyOn(HesapAyariServisi, 'kaydet').mockRejectedValueOnce(new Error('disk dolu'));
    fireEvent.press(getByLabelText(ARTIR));
    expect(store.getState().hesap.ayar.ofsetler).toEqual({ aksam: 1 });
    await waitFor(() => expect(store.getState().hesap.ayar.ofsetler).toBeUndefined());
    casus.mockRestore();
  });
});

describe('HesapYontemiSayfasi — İngilizce', () => {
  let geriAl: () => void;
  beforeEach(() => {
    geriAl = ingilizceyeGec();
  });
  afterEach(() => geriAl());

  it('sayfada Türkçe metin kalmaz; ülke adı İngilizce tablodan gelir', async () => {
    const { toJSON, getByText, store } = kur(KUALA_LUMPUR);
    await waitFor(() => expect(store.getState().hesap.yuklendi).toBe(true));
    // "Diyanet (Türkiye)" kurumun adıdır (ülkenin resmî İngilizce adı izinli).
    const kalan = turkceKalanlar(toJSON() as never, ['Takvim', 'Sabah', 'Vakit', 'dk\\b', 'Kaynak']);
    expect(kalan.filter((m) => !m.startsWith('Diyanet (Türkiye)'))).toEqual([]);
    expect(getByText(/Recommended for Malaysia/)).toBeTruthy();
    expect(getByText('Asr: Earlier Asr')).toBeTruthy();
    expect(getByText('Fajr')).toBeTruthy();
  });
});
