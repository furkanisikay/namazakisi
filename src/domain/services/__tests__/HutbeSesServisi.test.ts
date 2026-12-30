/** Hutbe sesi: başka sayfa bırakınca düğme eski hâline döner, vazgeçilen indirme çalmış sayılmaz. */
import { hutbeSesiniBirak, hutbeSesiniCal } from '../HutbeSesServisi';

let mockVar = true;
let mockIndir: () => Promise<void> = async () => undefined;
const mockCalar = { play: jest.fn(), pause: jest.fn(), remove: jest.fn(), addListener: jest.fn() };
jest.mock('expo-audio', () => ({ createAudioPlayer: () => mockCalar, setAudioModeAsync: async () => undefined }));
jest.mock('expo-file-system', () => ({
  Paths: { cache: 'cache' },
  Directory: class { create() {} list() { return []; } },
  File: class {
    uri = 'dosya';
    get exists() { return mockVar; }
    move = async () => undefined;
    static downloadFileAsync(): Promise<void> { return mockIndir(); }
  },
}));

describe('HutbeSesServisi', () => {
  beforeEach(() => jest.clearAllMocks());

  it('çalan ses bırakılınca sayfaya bir kez haber verilir', async () => {
    const sustu = jest.fn();
    expect(await hutbeSesiniCal('tr-1', 'https://ses', sustu)).toBe(true);
    hutbeSesiniBirak();
    hutbeSesiniBirak();
    expect(mockCalar.remove).toHaveBeenCalledTimes(1);
    expect(sustu).toHaveBeenCalledTimes(1);
  });

  it('inerken vazgeçilen ses çalmaz, hata da sayılmaz; inmeyen ses hatadır', async () => {
    mockVar = false;
    let bitir = () => undefined as void;
    mockIndir = () => new Promise((r) => (bitir = r));
    const sonuc = hutbeSesiniCal('tr-2', 'https://ses', jest.fn());
    hutbeSesiniBirak();
    bitir();
    expect(await sonuc).toBeNull();
    expect(mockCalar.play).not.toHaveBeenCalled();
    mockIndir = () => Promise.reject(new Error('ağ yok'));
    expect(await hutbeSesiniCal('tr-2', 'https://ses', jest.fn())).toBe(false);
  });
});
