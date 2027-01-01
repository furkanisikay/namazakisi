/**
 * iPhone yalnız Apple'ın sistem şifrelemesini kullanır (App Store şifreleme beyanı,
 * `docs/ajan/veri-guvenligi.md`). Burada `.ios.ts` dosyaları açıkça yüklenir; `expo-crypto`
 * yerine Node'un bağımsız AES-GCM'i konur. CryptoKit'in kendisi jest'te çalışmaz.
 */
import * as fs from 'fs';
import * as path from 'path';

jest.mock('expo-crypto', () => {
  const c = require('crypto');
  return {
    CryptoDigestAlgorithm: { SHA256: 'SHA-256' },
    getRandomBytes: (n: number) => new Uint8Array(c.randomBytes(n)),
    AESEncryptionKey: { import: async (b: Uint8Array) => b },
    AESSealedData: { fromParts: (iv: Uint8Array, ct: Uint8Array, etiket: number) => ({ iv, ct, etiket }) },
    aesEncryptAsync: async (duz: Uint8Array, k: Uint8Array, o: { nonce: { bytes: Uint8Array }; additionalData?: Uint8Array }) => {
      const s = c.createCipheriv('aes-256-gcm', k, o.nonce.bytes);
      if (o.additionalData) s.setAAD(o.additionalData);
      const ct = Buffer.concat([s.update(duz), s.final()]);
      return { combined: async () => new Uint8Array(Buffer.concat([o.nonce.bytes, ct, s.getAuthTag()])) };
    },
    aesDecryptAsync: async (m: { iv: Uint8Array; ct: Uint8Array; etiket: number }, k: Uint8Array, o: { additionalData?: Uint8Array }) => {
      const s = c.createDecipheriv('aes-256-gcm', k, m.iv);
      if (o.additionalData) s.setAAD(o.additionalData);
      s.setAuthTag(m.ct.slice(-m.etiket));
      return new Uint8Array(Buffer.concat([s.update(m.ct.slice(0, -m.etiket)), s.final()]));
    },
  };
});

const mockYerel = { namazGunleri: { '2026-10-01': { Sabah: true } }, kilinanVakitler: {}, seri: null, rozetler: [], seviye: null, bonusPuan: 0, istatistik: { toplamKilinan: 0, mukemmelGun: 0, toparlanma: 0 }, kaza: null, kazaTempo: {}, ayarlar: {} };
jest.mock('../../../domain/services/YedeklemeServisi', () => ({ mevcutVeriyiTopla: async () => mockYerel }));

import naclUtil from 'tweetnacl-util';
import { EsitlemeServisi, esitlemeTuru } from '../../../domain/services/EsitlemeServisi';
import { saglayicilariAyarla } from '../../../domain/services/esitlemeSaglayicilari';
import { Depolama } from '../../../data/local/Depolama';
import { DEPOLAMA_ANAHTARLARI } from '../../constants/UygulamaSabitleri';
import { esitlemeIcerigineIndir, icerikOzeti } from '../../esitleme/esitlemeIcerigi';
import * as kdf from '../../esitleme/anahtarTuretme';
import * as zarf from '../../esitleme/esitlemeZarfi';

// Bu dosyada uygulama iPhone'un gördüğü modül ağacıyla yüklenir. Yol `sifre/` içermeli ki
// jest.config'teki eşleme Android dosyasını bulsun.
jest.mock('../../sifre/aesGcm', () => jest.requireActual('../aesGcm.ios'));
jest.mock('../../sifre/eskiKutu', () => jest.requireActual('../eskiKutu.ios'));
jest.mock('../../sifre/paroladanAnahtar', () => jest.requireActual('../paroladanAnahtar.ios'));

const KOK = path.join(__dirname, '../../../..');
const noble = jest.requireActual<typeof import('../aesGcm')>('../../sifre/aesGcm');
const apple = jest.requireActual<typeof import('../aesGcm')>('../aesGcm.ios');
const { eskiKutuYaz } = jest.requireActual<typeof import('../eskiKutu')>('../../sifre/eskiKutu');

describe('AES-256-GCM: iki platform aynı baytları üretir ve birbirini açar', () => {
  const k = new Uint8Array(32).fill(3);
  const iv = new Uint8Array(12).fill(4);
  const duz = naclUtil.decodeUTF8('selâm');

  it.each([['ek verisiz', undefined], ['ek verili', naclUtil.decodeUTF8('2|a|b|7')]])('%s', async (_ad, aad) => {
    const a = await noble.aesSifrele(k, iv, duz, aad);
    const b = await apple.aesSifrele(k, iv, duz, aad);
    expect(Array.from(b)).toEqual(Array.from(a));
    expect(naclUtil.encodeUTF8(await apple.aesCoz(k, iv, a, aad))).toBe('selâm');
    expect(naclUtil.encodeUTF8(await noble.aesCoz(k, iv, b, aad))).toBe('selâm');
    await expect(apple.aesCoz(k, iv, a, naclUtil.decodeUTF8('baska'))).rejects.toThrow();
  });
});

describe('iPhone eşitleme zarfı', () => {
  it('PBKDF2 ile türetir, sürüm 2 yazar, kendi yazdığını açar', async () => {
    const p = kdf.yeniKdfParametreleri((n) => new Uint8Array(n).fill(1));
    expect(p).toMatchObject({ ad: 'pbkdf2', tur: 600_000 });
    const anahtar = await kdf.anahtarTuret('uzun bir parola', p);
    expect(anahtar).toHaveLength(32);
    const ayr = zarf.zarfiAyristir(await zarf.zarfOlustur('gizli', anahtar, p));
    if (ayr.tur !== 'gecerli') throw new Error(ayr.tur);
    expect(ayr.zarf.surum).toBe(2);
    expect(await zarf.zarfiAc(ayr.zarf, anahtar)).toBe('gizli');
    expect(await zarf.zarfiAc(ayr.zarf, new Uint8Array(32))).toBeNull();
  });

  it('eski iCloud kaydı surumEski olur (bozuk ya da yanlış parola sanılmaz)', () => {
    const eski = { bicim: zarf.ESITLEME_BICIMI, surum: 1, yedekSurumu: 1, kdf: { ad: 'scrypt', N: 2 ** 15, r: 8, p: 1, tuz: naclUtil.encodeBase64(new Uint8Array(16)) }, nonce: 'a', veri: 'b' };
    expect(zarf.zarfiAyristir(JSON.stringify(eski)).tur).toBe('surumEski');
  });

  it('GÖÇ: kayıt bu iPhone\'un son bıraktığıysa yeni biçimle yeniden yazılır; başkası yazdıysa dokunulmaz', async () => {
    const p = kdf.yeniKdfParametreleri((n) => new Uint8Array(n).fill(1));
    const anahtar = new Uint8Array(32).fill(8);
    const eskiIcerik = JSON.stringify({ bicim: zarf.ESITLEME_BICIMI, surum: 1, yedekSurumu: 1, kdf: { ad: 'scrypt', N: 2 ** 15, r: 8, p: 1, tuz: naclUtil.encodeBase64(new Uint8Array(16)) }, nonce: 'a', veri: eskiKutuYaz(anahtar, new Uint8Array(24), '{}') });
    const yerel = mockYerel;
    const kos = async (sonEtiket: string) => {
      const bulut = { icerik: eskiIcerik, yaz: 0 };
      const sonuc = await esitlemeTuru(
        {
          saglayici: {
            meta: async () => ({ etiket: '1' }),
            oku: async () => ({ icerik: bulut.icerik, etiket: '1' }),
            yaz: async (i: string) => { bulut.icerik = i; bulut.yaz++; return { etiket: '2' }; },
          },
          yerelTopla: async () => yerel,
          uygula: async () => undefined,
          anahtarAl: async () => ({ tur: 'hazir', anahtar, kdf: p }),
          simdi: () => new Date('2026-10-13T10:00:00Z'),
        } as unknown as Parameters<typeof esitlemeTuru>[0],
        { sonEtiket, sonOzet: icerikOzeti(esitlemeIcerigineIndir(yerel as never)), sonZarfSurumu: 1 }
      );
      return { sonuc: sonuc.sonuc, bulut };
    };

    const goc = await kos('1');
    expect(goc.sonuc).toEqual({ tur: 'yuklendi' });
    expect(JSON.parse(goc.bulut.icerik).surum).toBe(2);

    const baskasi = await kos('0');
    expect(baskasi.sonuc).toEqual({ tur: 'hata', kod: 'surumEski' });
    expect(baskasi.bulut).toEqual({ icerik: eskiIcerik, yaz: 0 });
  });

  it('GÖÇ: yedekten kurulan iPhone parolayı girince kendi eski kaydını yeniler; başkasınınkine dokunmaz', async () => {
    const eski = JSON.stringify({ bicim: zarf.ESITLEME_BICIMI, surum: 1, yedekSurumu: 1, kdf: { ad: 'scrypt', N: 2 ** 15, r: 8, p: 1, tuz: naclUtil.encodeBase64(new Uint8Array(16)) }, nonce: 'a', veri: 'b' });
    const kur = async (sonEtiket: string) => {
      const bulut = { icerik: eski, etiket: '1' };
      saglayicilariAyarla([{
        kimlik: 'icloud', ad: 'Sahte', yapilandirildiMi: () => true, oturumVarMi: async () => true, baglan: async () => true,
        baglantiyiKes: async () => undefined, sil: async () => undefined,
        meta: async () => ({ etiket: bulut.etiket }), oku: async () => ({ ...bulut }),
        yaz: async (icerik: string) => { Object.assign(bulut, { icerik, etiket: '2' }); return { etiket: '2' }; },
      }]);
      await Depolama.yaz(DEPOLAMA_ANAHTARLARI.ESITLEME_DURUMU, { aktif: true, saglayici: 'icloud', sonEtiket, sonOzet: icerikOzeti(esitlemeIcerigineIndir(mockYerel as never)), sonHata: 'parolaGerekli' });
      const sonuc = await EsitlemeServisi.kur({ kimlik: 'icloud', parola: 'uzun bir parola', mod: 'baslat', uygula: async () => undefined });
      return { sonuc, bulut };
    };
    const kendi = await kur('1');
    expect(kendi.sonuc).toEqual({ tur: 'yuklendi' });
    const ayr = zarf.zarfiAyristir(kendi.bulut.icerik);
    if (ayr.tur !== 'gecerli') throw new Error(ayr.tur);
    expect(await zarf.zarfiAc(ayr.zarf, await kdf.anahtarTuret('uzun bir parola', ayr.zarf.kdf))).toContain('2026-10-01');
    const baskasi = await kur('0');
    expect(baskasi).toEqual({ sonuc: { tur: 'hata', kod: 'surumEski' }, bulut: { icerik: eski, etiket: '1' } });
    saglayicilariAyarla(null);
  });
});

it('NÖBETÇİ: gömülü şifreleme kitaplığı yalnız `.ios.ts` kardeşi olan dosyalardan import edilir', () => {
  const YASAK = /(?:from|require\(|import\()\s*['"](?:tweetnacl|@noble\/(?:ciphers|curves|post-quantum)[^'"]*|@noble\/hashes\/(?:scrypt|argon2|pbkdf2)[^'"]*|crypto-js[^'"]*|react-native-quick-crypto|libsodium[^'"]*)['"]/;
  const ihlal: string[] = [];
  const gez = (d: string) => {
    for (const g of fs.readdirSync(d, { withFileTypes: true })) {
      const tam = path.join(d, g.name);
      if (g.isDirectory()) {
        if (!['__tests__', 'node_modules', 'android', 'ios'].includes(g.name)) gez(tam);
      } else if (/\.(ts|tsx|js)$/.test(g.name) && YASAK.test(fs.readFileSync(tam, 'utf8'))) {
        if (g.name.includes('.ios.') || !fs.existsSync(tam.replace(/\.tsx?$/, '.ios.ts'))) ihlal.push(path.relative(KOK, tam));
      }
    }
  };
  gez(path.join(KOK, 'src'));
  gez(path.join(KOK, 'modules'));
  expect(ihlal).toEqual([]);
});
