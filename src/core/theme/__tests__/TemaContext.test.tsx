import React from 'react';
import { Appearance, Platform } from 'react-native';
import { render, waitFor } from '@testing-library/react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { TemaProvider } from '../TemaContext';

const appJson = require('../../../../app.json');

describe('iPhone tema modu', () => {
  let setColorScheme: jest.SpyInstance;

  beforeEach(() => {
    jest.replaceProperty(Platform, 'OS', 'ios');
    setColorScheme = jest.spyOn(Appearance, 'setColorScheme').mockImplementation(() => {});
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('app.json iOS görünümünü kilitlemiyor ("Sistem" teması koyuya geçebilsin)', () => {
    // "light" Info.plist'e UIUserInterfaceStyle=Light yazar, useColorScheme iPhone'da hep "light" döner.
    expect(appJson.expo.userInterfaceStyle).toBe('automatic');
    expect(appJson.expo.ios?.userInterfaceStyle).toBeUndefined();
  });

  it.each([
    ['sistem', 'unspecified'],
    ['koyu', 'dark'],
    ['acik', 'light'],
  ])('%s modu sistem bileşenlerine %s olarak iletilir', async (mod, beklenen) => {
    (AsyncStorage.getItem as jest.Mock).mockResolvedValueOnce(JSON.stringify({ mod, paletId: 'zumrut' }));
    render(<TemaProvider><></></TemaProvider>);
    await waitFor(() => expect(setColorScheme).toHaveBeenLastCalledWith(beklenen));
  });

  it("Android'de tema geçersiz kılınmaz", async () => {
    jest.replaceProperty(Platform, 'OS', 'android');
    render(<TemaProvider><></></TemaProvider>);
    await waitFor(() => expect(AsyncStorage.getItem).toHaveBeenCalled());
    expect(setColorScheme).not.toHaveBeenCalled();
  });
});
