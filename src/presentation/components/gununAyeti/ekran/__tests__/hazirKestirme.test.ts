/** Kestirme imzalı gider ve "Ayet" adıyla paylaşılır: otomasyon ve ilk çalıştırma adrese bu adı yazar. */
import { readFileSync } from 'fs';
import { join } from 'path';
import { hazirKestirmeyiPaylas } from '../hazirKestirme';

const mockPaylas = jest.fn(() => Promise.resolve());
const mockVar = jest.fn(() => Promise.resolve(true));
const mockKopya = jest.fn();
jest.mock('expo-sharing', () => ({ isAvailableAsync: () => mockVar(), shareAsync: (...a: unknown[]) => (mockPaylas as jest.Mock)(...a) }));
jest.mock('expo-asset', () => ({ Asset: { fromModule: () => ({ localUri: 'file:///paket/ayet.bin', downloadAsync: () => Promise.resolve() }) } }));
jest.mock('expo-file-system', () => ({
  Paths: { cache: 'file:///onbellek' },
  File: class {
    uri: string;
    exists = false;
    constructor(...parcalar: string[]) {
      this.uri = parcalar.join('/');
    }
    delete() {}
    copySync(hedef: { uri: string }) {
      mockKopya(this.uri, hedef.uri);
    }
  },
}));

describe('hazır kestirme', () => {
  it('paketteki dosyayı Ayet.shortcut adıyla paylaşır', async () => {
    await expect(hazirKestirmeyiPaylas()).resolves.toBe(true);
    expect(mockKopya).toHaveBeenCalledWith('file:///paket/ayet.bin', 'file:///onbellek/Ayet.shortcut');
    expect(mockPaylas).toHaveBeenCalledWith('file:///onbellek/Ayet.shortcut');
  });

  it('paylaşım yoksa false döner', async () => {
    mockVar.mockResolvedValueOnce(false);
    await expect(hazirKestirmeyiPaylas()).resolves.toBe(false);
  });

  it('paketteki dosya imzalıdır (iOS imzasızı almaz)', () => {
    expect(readFileSync(join(__dirname, '../../../../../../assets/kestirme/ayet.bin')).subarray(0, 4).toString()).toBe('AEA1');
  });
});
