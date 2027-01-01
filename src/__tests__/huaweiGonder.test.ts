import { mkdtempSync, writeFileSync } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';

const { gonder, surumNotlari } = require('../../scripts/huawei-gonder.js');

const dosya = join(mkdtempSync(join(tmpdir(), 'huawei-')), 'uygulama.apk');
writeFileSync(dosya, 'apk');
const kimlik = { id: 'kimlik', gizli: 'gizli', uygulama: '1' };
const notlar = [{ lang: 'tr-TR', newFeatures: 'Yenilik' }];

function sahteHuawei(bozuk?: string) {
  const cagrilar: string[] = [];
  const getir = async (adres: string, secenek: { method: string }) => {
    const yol = adres.replace('https://connect-api.cloud.huawei.com/api', '').split('?')[0];
    cagrilar.push(`${secenek.method} ${yol}`);
    const govde = yol.endsWith('/token')
      ? { access_token: 'jeton' }
      : { ret: { code: yol === bozuk ? 204144641 : 0 }, urlInfo: { url: 'https://depo/apk', objectId: 'nesne', method: 'PUT', headers: {} } };
    return { ok: true, status: 200, json: async () => govde };
  };
  return { cagrilar, getir };
}

describe('Huawei gönderimi', () => {
  it('incelemeye denmedikçe yalnız taslağa yazar', async () => {
    const { cagrilar, getir } = sahteHuawei();
    await expect(gonder({ dosya, notlar, kimlik, getir, bekle: 0 })).resolves.toBe('taslak');
    expect(cagrilar).toEqual([
      'POST /oauth2/v1/token',
      'GET /publish/v2/upload-url/for-obs',
      'PUT https://depo/apk',
      'PUT /publish/v2/app-file-info',
      'PUT /publish/v2/app-language-info',
    ]);
  });

  it('istenince paketten sonra incelemeye gönderir', async () => {
    const { cagrilar, getir } = sahteHuawei();
    await expect(gonder({ dosya, notlar, kimlik, getir, bekle: 0, incelemeye: true })).resolves.toBe('incelemede');
    expect(cagrilar[cagrilar.length - 1]).toBe('POST /publish/v2/app-submit');
  });

  it('HTTP 200 içindeki hata kodunda durur, incelemeye göndermez', async () => {
    const { cagrilar, getir } = sahteHuawei('/publish/v2/app-file-info');
    await expect(gonder({ dosya, notlar, kimlik, getir, bekle: 0, incelemeye: true })).rejects.toThrow('204144641');
    expect(cagrilar).not.toContain('POST /publish/v2/app-submit');
  });

  it('notu olmayan sürümü ve 500 karakteri aşan notu reddeder', () => {
    const md = (not: string) => `#### 1.0.0\n\n\`\`\`\n${not}\n\`\`\`\n`;
    expect(surumNotlari(md('- Yenilik'), '1.0.0')).toEqual([{ lang: 'tr-TR', newFeatures: '- Yenilik' }]);
    expect(() => surumNotlari(md('- Yenilik'), '1.0.1')).toThrow('1.0.1');
    expect(() => surumNotlari(md('a'.repeat(501)), '1.0.0')).toThrow('500');
  });
});
