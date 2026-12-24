const mockIndir = jest.fn();
const mockVar = new Set<string>();
jest.mock('expo-file-system', () => {
  class Yol {
    uri: string;
    constructor(ana: Yol | string, ad: string) {
      this.uri = `${typeof ana === 'string' ? ana : ana.uri}/${ad}`;
    }
    get exists() {
      return mockVar.has(this.uri);
    }
    create() {}
    async move(hedef: Yol) {
      mockVar.delete(this.uri);
      mockVar.add(hedef.uri);
    }
    static downloadFileAsync = (adres: string, dosya: Yol) => mockIndir(adres, dosya);
  }
  return { File: Yol, Directory: Yol, Paths: { cache: 'file:///onbellek' } };
});
type Durum = { playing?: boolean; didJustFinish?: boolean; error?: string | null; duration?: number; currentTime?: number };
const mockCalarlar: { remove: jest.Mock; play: jest.Mock; durum: (d: Durum) => void; kaynak: unknown }[] = [];
jest.mock('expo-audio', () => ({
  setAudioModeAsync: jest.fn().mockResolvedValue(undefined),
  createAudioPlayer: (kaynak: unknown) => {
    const c = { kaynak, play: jest.fn(), remove: jest.fn(), durum: (_: Durum) => undefined as void, addListener: (_: string, f: (d: Durum) => void) => ((c.durum = f), { remove: jest.fn() }) };
    mockCalarlar.push(c);
    return c;
  },
}));

import { ayetKaydi, ONCEKI_AYETLER } from '../../../core/rehber/kayitAdresi';
import { SURE_NO, OKUMALAR, type Satir } from '../../../core/rehber/okumalar';
import { rehberKaydiCal, rehberKaydiHazirla, rehberKaydiSus } from '../RehberSesServisi';

const bekle = () => new Promise((r) => setTimeout(r, 5));

beforeEach(() => {
  mockVar.clear();
  mockCalarlar.length = 0;
  mockIndir.mockReset().mockImplementation(async (_: string, d: { uri: string }) => mockVar.add(d.uri));
});

describe('rehberin hafız kaydı', () => {
  it('rehberdeki her âyetin kaydı vardır', () => {
    for (const no of Object.values(SURE_NO)) expect(ONCEKI_AYETLER[no]).toBeGreaterThanOrEqual(0);
    const ayetler = (Object.values(OKUMALAR) as readonly (readonly Satir[])[]).flat().flatMap((s) => s.ayet ?? []);
    expect(ayetler.length).toBeGreaterThan(40);
    for (const a of ayetler) expect([a, (ayetKaydi(a)?.no ?? 0) >= 1 && (ayetKaydi(a)?.no ?? 0) <= 6236]).toEqual([a, true]);
    expect(ayetKaydi('114:6')?.no).toBe(6236);
    expect(ayetKaydi('subhaneke-1')).toBeNull();
  });

  it('bir kere iner, sonra telefondan çalar; bitince haber verir', async () => {
    await rehberKaydiHazirla(['112:1']);
    const is = rehberKaydiCal('112:1');
    await bekle();
    expect(mockIndir).toHaveBeenCalledTimes(1);
    expect(mockIndir.mock.calls[0][0]).toBe('https://cdn.islamic.network/quran/audio/64/ar.husary/6222.mp3');
    expect(mockCalarlar[0].kaynak).toEqual({ uri: 'file:///onbellek/rehber-ses/6222.mp3' });
    mockCalarlar[0].durum({ playing: true, duration: 4, currentTime: 0 });
    mockCalarlar[0].durum({ didJustFinish: true });
    await expect(is).resolves.toBe('bitti');
    expect(mockCalarlar[0].remove).toHaveBeenCalled();
  });

  it('yeni kayıt ya da susturma eskisini keser', async () => {
    const ilk = rehberKaydiCal('112:1');
    await bekle();
    const ikinci = rehberKaydiCal('112:2');
    await expect(ilk).resolves.toBe('sustu');
    rehberKaydiSus(); // inmesi sürerken
    await expect(ikinci).resolves.toBe('sustu');
    expect(mockCalarlar).toHaveLength(1);
  });

  it('internet yoksa ya da kayıt bozuksa "hata" döner, sonraki deneme yeniden indirir', async () => {
    mockIndir.mockRejectedValueOnce(new Error('ağ yok'));
    await expect(rehberKaydiCal('1:1')).resolves.toBe('hata');
    const is = rehberKaydiCal('1:1');
    await bekle();
    expect(mockIndir).toHaveBeenCalledTimes(2);
    mockCalarlar[0].durum({ error: 'bozuk' });
    await expect(is).resolves.toBe('hata');
  });
});
