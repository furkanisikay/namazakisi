const mockDosya = { icerik: null as string | null };
jest.mock('expo-file-system', () => ({
  Paths: { document: 'belge' },
  File: class {
    get exists() { return mockDosya.icerik !== null; }
    writeSync(m: string) { mockDosya.icerik = m; }
    textSync() { return mockDosya.icerik; }
    delete() { mockDosya.icerik = null; }
  },
}));
const mockDepo = new Map<string, unknown>();
jest.mock('../../../data/local/Depolama', () => ({
  Depolama: {
    oku: jest.fn(async (a: string) => mockDepo.get(a) ?? null),
    yaz: jest.fn(async (a: string, d: unknown) => void mockDepo.set(a, d)),
  },
}));

import { AppState } from 'react-native';
import { cokmeKayitlari, cokmeleriTopla, cokmeYakalayiciyiKur } from '../CokmeKaydiServisi';

const kopru = require('../../../../modules/expo-sistem-durumu/src');

describe('CokmeKaydiServisi', () => {
  const onceki = jest.fn();
  let isleyici: (hata: unknown, olumcul?: boolean) => void = onceki;
  const araclar = { getGlobalHandler: () => isleyici, setGlobalHandler: (i: typeof isleyici) => { isleyici = i; } };
  const asil = (globalThis as { ErrorUtils?: unknown }).ErrorUtils;

  beforeAll(() => {
    (globalThis as { ErrorUtils?: unknown }).ErrorUtils = araclar;
    Object.defineProperty(AppState, 'currentState', { value: 'active', configurable: true });
    cokmeYakalayiciyiKur();
    cokmeYakalayiciyiKur(); // ikinci kurulum etkisiz
  });
  afterAll(() => { (globalThis as { ErrorUtils?: unknown }).ErrorUtils = asil; });
  beforeEach(() => {
    mockDosya.icerik = null;
    mockDepo.clear();
    onceki.mockClear();
    kopru.hamCokmeleriAl.mockResolvedValue([]);
  });

  it('ölümcül hata dosyaya yazılır, sistemin işleyicisi yine çağrılır, sonraki açılışta sorulur', async () => {
    const hata = new TypeError('liste okunamadı');
    isleyici(hata, true);
    expect(onceki).toHaveBeenCalledTimes(1);
    expect(onceki).toHaveBeenCalledWith(hata, true);

    const sorulacak = await cokmeleriTopla(true);
    expect(sorulacak).toMatchObject({ tur: 'kapanma', mesaj: 'TypeError: liste okunamadı', onPlanda: true });
    expect(mockDosya.icerik).toBeNull();
    expect(await cokmeleriTopla(true)).toBeNull();
    expect(await cokmeKayitlari()).toHaveLength(1);
  });

  it('ölümcül olmayan hata kapanma sayılmaz', async () => {
    jest.spyOn(console, 'error').mockImplementation(() => undefined);
    isleyici(new Error('ufak'), false);
    expect(mockDosya.icerik).toBeNull();
    expect(onceki).toHaveBeenCalled();
  });

  it('sistemin yazdığı kapanma da toplanır; bozuk kayıt atlanır', async () => {
    kopru.hamCokmeleriAl.mockResolvedValue([{ zaman: 'x' }, { tur: 'donma', zaman: 10, mesaj: 'ANR', yigin: '', onPlanda: true }]);
    expect(await cokmeleriTopla(true)).toMatchObject({ tur: 'donma', mesaj: 'ANR' });
  });

  it('yarım kalmış dosya açılışı bozmaz', async () => {
    mockDosya.icerik = '{"zam';
    expect(await cokmeleriTopla(true)).toBeNull();
    expect(mockDosya.icerik).toBeNull();
  });
});
