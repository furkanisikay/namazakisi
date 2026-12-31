/** Hutbe servisi: ağ hatası telefondaki hutbeyi bozmaz, kapalıyken ağa çıkılmaz, soru yalnız istenirse kurulur. */
import * as Notifications from 'expo-notifications';
import { Depolama } from '../../../data/local/Depolama';
import { DEPOLAMA_ANAHTARLARI } from '../../../core/constants/UygulamaSabitleri';
import { hutbeArsiviniOku, hutbeAyariniYaz, hutbeKonusuBulucu, hutbeyiTazele } from '../HutbeServisi';

const mockDepo = new Map<string, unknown>();
jest.mock('../../../data/local/Depolama', () => ({
  Depolama: {
    oku: jest.fn(async (a: string) => mockDepo.get(a) ?? null),
    guncelle: jest.fn(async (a: string, f: (v: unknown) => unknown) => void mockDepo.set(a, f(mockDepo.get(a) ?? null))),
  },
}));
jest.mock('../../../data/local/LocalCihazRoluServisi', () => ({ hatirlatmaKurulabilirMi: async () => true }));
jest.mock('../sessizKanal', () => ({ sessizKanaliKur: jest.fn() }));

const gun = (fark: number) => {
  const d = new Date();
  d.setDate(d.getDate() + fark);
  return [d.getFullYear(), d.getMonth() + 1, d.getDate()].map((n) => String(n).padStart(2, '0')).join('-');
};
// soruZamani hutbeden sonraki çarşambadır: tarih bugünden sonraysa soru da her zaman ileridedir.
const paket = { surum: 1, hutbeler: [{ tarih: gun(1), baslik: 'Muhasebe', metin: ['Bir.'], dipnot: [], oz: { sozler: ['Bir.'], soru: 'Ne yaptın?' } }] };
const ag = jest.fn();
const kur = Notifications.scheduleNotificationAsync as jest.Mock;

describe('HutbeServisi', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockDepo.clear();
    mockDepo.set(DEPOLAMA_ANAHTARLARI.HUTBE_AYARLARI, { acik: true, dil: 'tr' });
    (Notifications.getAllScheduledNotificationsAsync as jest.Mock).mockResolvedValue([]);
    ag.mockResolvedValue({ ok: true, json: async () => paket });
    global.fetch = ag as unknown as typeof fetch;
  });

  it('indirir, saklar ve cuma hatırlatmasına konuyu verir', async () => {
    expect(await hutbeyiTazele(true)).toBe(true);
    expect((await hutbeArsiviniOku('tr')).hutbeler[0].baslik).toBe('Muhasebe');
    const bul = await hutbeKonusuBulucu();
    expect(bul(gun(1))).toBe('Muhasebe');
    expect(bul('2020-01-03')).toBeNull();
  });

  it('ağ yokken telefondaki hutbe kalır', async () => {
    await hutbeyiTazele(true);
    ag.mockRejectedValue(new Error('ağ yok'));
    expect(await hutbeyiTazele(true)).toBe(false);
    expect((await hutbeArsiviniOku('tr')).hutbeler).toHaveLength(1);
  });

  it('kapalıyken kendiliğinden ağa çıkmaz, konu söylemez', async () => {
    await hutbeyiTazele(true);
    ag.mockClear();
    await hutbeAyariniYaz({ acik: false });
    await hutbeyiTazele();
    expect(ag).not.toHaveBeenCalled();
    expect((await hutbeKonusuBulucu())(gun(1))).toBeNull();
  });

  it('soru yalnız istenirse kurulur, vazgeçilince silinir', async () => {
    await hutbeyiTazele(true);
    expect(kur).not.toHaveBeenCalled();
    await hutbeAyariniYaz({ soru: true });
    await hutbeyiTazele(true);
    expect(kur).toHaveBeenCalledWith(expect.objectContaining({ identifier: `hutbe_soru_${gun(1)}` }));
    (Notifications.getAllScheduledNotificationsAsync as jest.Mock).mockResolvedValue([{ identifier: `hutbe_soru_${gun(1)}` }, { identifier: 'cuma_1' }]);
    await hutbeAyariniYaz({ soru: false });
    await hutbeyiTazele(true);
    expect(Notifications.cancelScheduledNotificationAsync).toHaveBeenCalledTimes(1);
  });

  it('bozuk kayıt ekranı düşürmez', async () => {
    (Depolama.oku as jest.Mock).mockResolvedValueOnce({ hutbeler: 'x' });
    expect((await hutbeArsiviniOku('tr')).hutbeler).toEqual([]);
  });
});
