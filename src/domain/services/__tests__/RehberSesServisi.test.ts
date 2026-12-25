import { readdirSync, readFileSync } from 'fs';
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
    static downloadFileAsync = (adres: string, dosya: Yol, s: unknown) => mockIndir(adres, dosya, s);
  }
  return { File: Yol, Directory: Yol, Paths: { cache: 'file:///onbellek' } };
});
type Durum = { isLoaded?: boolean; playing?: boolean; didJustFinish?: boolean; error?: string | null; duration?: number; currentTime?: number };
const mockCalarlar: { remove: jest.Mock; play: jest.Mock; seekTo: jest.Mock; durum: (d: Durum) => void; kaynak: unknown }[] = [];
jest.mock('expo-audio', () => ({
  setAudioModeAsync: jest.fn().mockResolvedValue(undefined),
  createAudioPlayer: (kaynak: unknown) => {
    const c = { kaynak, play: jest.fn(), seekTo: jest.fn().mockResolvedValue(undefined), remove: jest.fn(), durum: (_: Durum) => undefined as void, addListener: (_: string, f: (d: Durum) => void) => ((c.durum = f), { remove: jest.fn() }) };
    mockCalarlar.push(c);
    return c;
  },
}));

import { ayetKaydi, ONCEKI_AYETLER } from '../../../core/rehber/kayitAdresi';
import { TEKBIRLER } from '../../../core/rehber/sesAkisi';
import { SURE_NO, OKUMALAR, satirSesi, type Satir } from '../../../core/rehber/okumalar';
import { DUA_SESLERI } from '../../../data/local/rehberDuaSesleri';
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
    expect(satirSesi(OKUMALAR.euzuBesmele[1])).toBe('1:1');
    expect(satirSesi(OKUMALAR.rabbenaAtina[0])).toBe('2:201');
  });

  it('her duanın sesi uygulamadadır ve doğru dosyayı gösterir; artık dosya kalmaz', () => {
    const adlar = new Set((Object.values(OKUMALAR) as readonly (readonly Satir[])[]).flat().map(satirSesi).filter((ad) => !ad.includes(':')));
    for (const ad of TEKBIRLER) adlar.add(ad); // aynı tekbirin uzun söylenişleri
    expect(Object.keys(DUA_SESLERI).sort()).toEqual([...adlar].sort());
    const kaynak = readFileSync('src/data/local/rehberDuaSesleri.ts', 'utf8');
    const dosyalar = [...kaynak.matchAll(/'([^']+)': require\('.*\/(.+)\.mp3'\)/g)].map(([, ad, dosya]) => [ad.replace('-', '_'), dosya]);
    for (const [ad, dosya] of dosyalar) expect(dosya).toBe(ad);
    expect(readdirSync('assets/rehber/ses').sort()).toEqual(dosyalar.map(([, dosya]) => `${dosya}.mp3`).sort());
  });

  it('dua internetsiz çalar', async () => {
    const is = rehberKaydiCal('ruku-1');
    await bekle();
    expect(mockIndir).not.toHaveBeenCalled();
    expect(mockCalarlar[0].kaynak).toBe(DUA_SESLERI['ruku-1']);
    mockCalarlar[0].durum({ didJustFinish: true });
    await expect(is).resolves.toBe('bitti');
  });

  it('Rabbenâ âyetin içinden başlar: kayıt yüklenince ileri sarılır, sonra çalar', async () => {
    const is = rehberKaydiCal('2:201');
    await bekle();
    const c = mockCalarlar[0];
    expect(c.play).not.toHaveBeenCalled();
    c.durum({ isLoaded: true });
    await bekle();
    expect(c.seekTo.mock.calls).toEqual([[5.5]]);
    expect(c.play).toHaveBeenCalledTimes(1);
    c.durum({ isLoaded: true, didJustFinish: true });
    await expect(is).resolves.toBe('bitti');
  });

  it('kulaklık çıkınca "durdu" döner: hoparlörden sürmez', async () => {
    const is = rehberKaydiCal('ruku-1');
    await bekle();
    const c = mockCalarlar[0];
    c.durum({ isLoaded: true, playing: false, duration: 4, currentTime: 0 }); // daha başlamadı
    c.durum({ isLoaded: true, playing: true, duration: 4, currentTime: 0.2 });
    c.durum({ isLoaded: true, playing: false, duration: 4, currentTime: 1.5 });
    await expect(is).resolves.toBe('durdu');
    expect(c.remove).toHaveBeenCalled();
  });

  it('âyetin yalnız başı okunacaksa kayıt orada kesilir', async () => {
    const son = ayetKaydi('47:19')?.son as number;
    const is = rehberKaydiCal('47:19');
    await bekle();
    const c = mockCalarlar[0];
    c.durum({ isLoaded: true, playing: true, duration: 20, currentTime: son - 0.05 });
    await expect(is).resolves.toBe('bitti');
    expect(c.remove).toHaveBeenCalled();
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

  it('sesin duyulmaya başladığını bir kere haber verir: rehberde hareket o an başlar', async () => {
    const duyuldu = jest.fn();
    const is = rehberKaydiCal('tekbir-2', duyuldu);
    await bekle();
    mockCalarlar[0].durum({ isLoaded: true, playing: false, duration: 2, currentTime: 0 });
    expect(duyuldu).not.toHaveBeenCalled();
    for (const currentTime of [0, 0.5]) mockCalarlar[0].durum({ isLoaded: true, playing: true, duration: 2, currentTime });
    expect(duyuldu).toHaveBeenCalledTimes(1);
    mockCalarlar[0].durum({ didJustFinish: true });
    await is;
  });

  it('takılan indirme bırakılır, âyet sonraki denemede yeniden iner', async () => {
    jest.useFakeTimers();
    mockIndir.mockImplementationOnce((_: string, __: unknown, s: { signal: AbortSignal }) => new Promise((_c, red) => s.signal.addEventListener('abort', () => red(new Error('kesildi')))));
    const is = rehberKaydiCal('1:3');
    await jest.advanceTimersByTimeAsync(15000);
    jest.useRealTimers();
    await expect(is).resolves.toBe('hata');
    void rehberKaydiCal('1:3');
    await bekle();
    expect(mockIndir).toHaveBeenCalledTimes(2);
    rehberKaydiSus();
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
