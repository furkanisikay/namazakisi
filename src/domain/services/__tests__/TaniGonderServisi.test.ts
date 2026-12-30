const mockPaylas = jest.fn();
jest.mock('react-native', () => ({ Share: { share: (o: unknown) => mockPaylas(o) }, Platform: { OS: 'android' } }));
jest.mock('../../../core/utils/Logger', () => ({ Logger: { error: jest.fn() } }));
const mockYaz = jest.fn();
jest.mock('expo-file-system', () => ({
  Paths: { cache: '/cache' },
  File: class { uri = 'file:///cache/kayit.txt'; create() {} write(v: string) { mockYaz(v); } },
}));
const mockCompose = jest.fn();
const mockPosta = jest.fn();
jest.mock('expo-mail-composer', () => ({ isAvailableAsync: () => mockPosta(), composeAsync: (o: unknown) => mockCompose(o) }));
const mockDosyaPaylas = jest.fn();
jest.mock('expo-sharing', () => ({ isAvailableAsync: async () => true, shareAsync: (u: string) => mockDosyaPaylas(u) }));

import { UYGULAMA } from '../../../core/constants/UygulamaSabitleri';
import { mektubuGonder, mektubuPaylas } from '../TaniGonderServisi';

const mektup = { baslik: 'Vakit yanlış', selam: 'Selamün aleyküm,', yazi: ' ikindi geç ', ekler: ['Sürüm 1', 'X, Android 16'] };

describe('mektubuGonder', () => {
  beforeEach(() => jest.clearAllMocks());

  test('kişinin e-posta uygulaması destek adresiyle, mektup ve ekle açılır', async () => {
    mockPosta.mockResolvedValue(true);
    mockCompose.mockResolvedValue({ status: 'undetermined' }); // Android hep böyle döner
    expect(await mektubuGonder(mektup, 'KAYIT')).toBe('acildi');
    expect(mockYaz).toHaveBeenCalledWith('KAYIT');
    expect(mockCompose).toHaveBeenCalledWith({
      recipients: [UYGULAMA.DESTEK_EPOSTA],
      subject: `${UYGULAMA.ADI}: Vakit yanlış`,
      body: 'Selamün aleyküm,\n\nikindi geç\n\nSürüm 1\nX, Android 16',
      attachments: ['file:///cache/kayit.txt'],
    });
  });

  test('kayıt zarftan çıkarıldıysa ek yoktur', async () => {
    mockPosta.mockResolvedValue(true);
    mockCompose.mockResolvedValue({ status: 'sent' });
    await mektubuGonder(mektup, null);
    expect(mockYaz).not.toHaveBeenCalled();
    expect(mockCompose.mock.calls[0][0].attachments).toEqual([]);
  });

  test('vazgeçme, e-posta yokluğu ve hata ayrı ayrı bildirilir', async () => {
    mockPosta.mockResolvedValue(true);
    mockCompose.mockResolvedValue({ status: 'cancelled' });
    expect(await mektubuGonder(mektup, null)).toBe('iptal');
    mockPosta.mockResolvedValue(false);
    expect(await mektubuGonder(mektup, null)).toBe('postaYok');
    mockPosta.mockRejectedValue(new Error('x'));
    expect(await mektubuGonder(mektup, null)).toBe('postaYok');
  });
});

describe('mektubuPaylas', () => {
  beforeEach(() => jest.clearAllMocks());

  test('paylaşılan metin adresi taşır; kayıt varsa hepsi tek dosyadadır', async () => {
    await mektubuPaylas(mektup, null);
    expect(mockPaylas.mock.calls[0][0].message).toContain(UYGULAMA.DESTEK_EPOSTA);
    await mektubuPaylas(mektup, 'KAYIT');
    expect(mockDosyaPaylas).toHaveBeenCalledWith('file:///cache/kayit.txt');
    expect(mockYaz.mock.calls[0][0]).toContain('ikindi geç');
    expect(mockYaz.mock.calls[0][0]).toContain('KAYIT');
  });
});
