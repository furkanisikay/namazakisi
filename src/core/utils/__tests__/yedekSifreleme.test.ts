/** Yedek şifrelemesi: AES-256-GCM tur-turu, eski (XSalsa20) yedeğin açılması, SHA-256 kontrol özeti. */
const mockGetRandomBytes = jest.fn((n: number) => new Uint8Array(require('crypto').randomBytes(n)));

jest.mock('expo-crypto', () => ({
  CryptoDigestAlgorithm: { SHA256: 'SHA-256' },
  digestStringAsync: jest.fn(async (_algoritma: string, s: string) =>
    require('crypto').createHash('sha256').update(s).digest('hex'),
  ),
  getRandomBytes: (n: number) => mockGetRandomBytes(n),
}));

import { sifrele, coz, eskiYedegiCoz, kontrolHesapla } from '../yedekSifreleme';

/** Zarf sürümü 1 yazan sürümün (0.102.0) ürettiği sabit örnek: nonce = 24 × 0x07. */
const ESKI = { nonce: 'BwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcH', veri: 'vjcrBIPWEuMWLSpRW/VaJHmnhhIwVggu7atro+gyv9PIczKU', duz: '{"merhaba":"dünya"}' };

describe('yedekSifreleme', () => {
  beforeEach(() => mockGetRandomBytes.mockClear());

  it('sifrele -> coz özgün metni geri verir, iv CSPRNG\'den gelir', async () => {
    const metin = JSON.stringify({ a: 1, b: 'şükür', c: [true, false] });
    const { nonce, veri } = await sifrele(metin);
    expect(mockGetRandomBytes).toHaveBeenCalledWith(12);
    expect(veri).not.toContain('şükür');
    expect(await coz(nonce, veri)).toBe(metin);
  });

  it('bozuk veri çözülmez (null döner)', async () => {
    expect(await coz('AAAA', 'Qm9ydW0=')).toBeNull();
    const { nonce, veri } = await sifrele('x');
    expect(await coz(nonce, 'AAAA' + veri.slice(4))).toBeNull();
  });

  it('NÖBETÇİ: eski sürümün yazdığı yedek Android\'de hâlâ açılır', () => {
    expect(eskiYedegiCoz(ESKI.nonce, ESKI.veri)).toBe(ESKI.duz);
    expect(eskiYedegiCoz(ESKI.nonce, 'AAAA' + ESKI.veri.slice(4))).toBeNull();
  });

  it('kontrolHesapla aynı girdi için aynı sha256 verir', async () => {
    const a = await kontrolHesapla('x');
    expect(a).toBe(await kontrolHesapla('x'));
    expect(a).toMatch(/^[0-9a-f]{64}$/);
  });
});
