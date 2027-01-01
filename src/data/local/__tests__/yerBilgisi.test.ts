import { execFileSync } from 'child_process';
import { readFileSync } from 'fs';
import { join } from 'path';
import { sinirdaBul } from '../../../core/konum/sinirVerisi';
import { ILCE_MERKEZLERI } from '../../../core/konum/ilceMerkezleriVerisi';
import { yerBilgisiniBul } from '../yerBilgisi';

const KOK = join(__dirname, '../../../..');
// Jest'te her `.bin` require'ı aynı sahtedir: dosyalar okunma sırasıyla (önce ilçe, sonra ülke) verilir.
let mockOkunan = 0;
beforeEach(() => {
  mockOkunan = 0;
});
jest.mock('expo-asset', () => ({
  Asset: {
    fromModule: () => ({ localUri: ['ilceler.bin', 'ulkeler.bin'][mockOkunan++], downloadAsync: async () => undefined }),
  },
}));
jest.mock('expo-file-system', () => ({
  File: function (mockAd: string) {
    return {
      arrayBuffer: async () =>
        new Uint8Array(jest.requireActual('fs').readFileSync(jest.requireActual('path').join(process.cwd(), 'assets/konum', mockAd))).buffer,
    };
  },
}));
jest.mock('../dunyaSehirVerisi', () => ({
  dunyaSehirVerisiniAl: () =>
    jest
      .requireActual('../../../core/konum/dunyaSehirleri')
      .dunyaVerisiniCoz(jest.requireActual('fs').readFileSync('assets/konum/dunya.bin', 'utf8')),
}));

it.each([
  ['Üsküdar', 41.0258, 29.0156, 'Üsküdar', 'İstanbul', 'TR'],
  ['Erzurum Palandöken', 39.88, 41.27, 'Palandöken', 'Erzurum', 'TR'],
  ['merkez ilçe', 39.7468, 39.491, 'Erzincan Merkez', 'Erzincan', 'TR'],
  ['Boğaz (deniz, kıyı ilçesine düşer)', 41.05, 29.04, expect.any(String), 'İstanbul', 'TR'],
  ['Berlin', 52.52, 13.405, '', expect.any(String), 'DE'],
  ['Kehl (sınır, karşısı Strazburg)', 48.573, 7.809, '', 'Kehl', 'DE'],
  ['Lefkoşa (kuzey)', 35.19, 33.36, '', expect.any(String), 'CY'],
  ['Saint-Denis (Réunion)', -20.88, 55.45, '', expect.any(String), 'RE'],
])('%s telefonun içinde bulunur', async (_ad, lat, lng, ilce, il, ulkeKodu) => {
  expect(await yerBilgisiniBul(lat, lng)).toEqual({ gpsAdres: { semt: '', ilce, il }, ulkeKodu });
});

it('okyanusun ortasında ad uydurmaz', async () => {
  expect(await yerBilgisiniBul(-40, -120)).toEqual({ gpsAdres: null, ulkeKodu: undefined });
});

it('ilçe merkezleri kendi ilçesinde bulunur (her 15 ilçeden biri)', () => {
  const veri = new Uint8Array(readFileSync(join(KOK, 'assets/konum/ilceler.bin')));
  const yanlis = Object.values(ILCE_MERKEZLERI).flat().filter((_, i) => i % 15 === 0).filter(([, ad, lat, lng]) => {
    const bulunan = sinirdaBul(veri, lat, lng)?.ad.split('\t')[0] ?? '';
    return !(bulunan === ad || (ad === 'Merkez' && bulunan.endsWith(' Merkez')));
  });
  expect(yanlis.map((k) => k[1])).toEqual([]);
});

it('NÖBETÇİ: konum yer adı için hiçbir hizmete sorulmaz', () => {
  const kod = (desen: string) => {
    try {
      return execFileSync('git', ['grep', '-lE', desen, '--', 'src', ':!*__tests__*', ':!src/data/local/yerBilgisi.ts'], { cwd: KOK, encoding: 'utf8' });
    } catch {
      return ''; // git grep eşleşme bulamayınca 1 döner
    }
  };
  expect(kod('fetch\\(')).not.toBe(''); // aramanın kendisi çalışıyor
  expect(kod('[gG]eocodeAsync')).toBe('');
});
