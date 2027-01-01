import { readFileSync, readdirSync } from 'fs';
import { join } from 'path';
import { kestirmeAdlari } from '../kestirmeAdlari';

const KOK = join(__dirname, '../../../..');

describe('kestirmeAdlari', () => {
  it('telefonun dilindeki Apple adını verir', () => {
    expect(kestirmeAdlari('tr-TR').hemen).toBe('Hemen Çalıştır');
    expect(kestirmeAdlari('en_US').hemen).toBe('Run Immediately');
    expect(kestirmeAdlari('tr-TR').ana).toBe('Ana Ekran');
  });

  it('bölge ve yazı ayrımını gözetir', () => {
    expect(kestirmeAdlari('zh-Hant-TW')).not.toEqual(kestirmeAdlari('zh-Hans-CN'));
    expect(kestirmeAdlari('pt-PT').kilitli).toBe('Ecrã bloqueado');
    expect(kestirmeAdlari('pt-BR').kilitli).toBe('Tela Bloqueada');
    expect(kestirmeAdlari('es-MX').saat).toBe('Hora del día');
    expect(kestirmeAdlari('es-ES').saat).toBe('Momento del día');
    expect(kestirmeAdlari('nn-NO')).toEqual(kestirmeAdlari('nb-NO'));
  });

  it('bilinmeyen ya da okunamayan dilde İngilizce verir', () => {
    expect(kestirmeAdlari('am-ET')).toEqual(kestirmeAdlari('en'));
    expect(kestirmeAdlari(null)).toEqual(kestirmeAdlari('en'));
  });

  it("rehberdeki işlem adı Kestirmeler'de görünenle aynıdır", () => {
    const sozluk = join(KOK, 'src/core/dil/sozluk');
    const lproj: Record<string, string> = { pa: 'pa-Arab', zh: 'zh-Hans' };
    const ayrisan = readdirSync(sozluk, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name).filter((dil) => {
      const ad = /eylemAdi: '(.*)',/.exec(readFileSync(join(sozluk, dil, 'gununAyeti.ts'), 'utf8'))?.[1].replace(/\\'/g, "'");
      const native = readFileSync(join(KOK, `targets/siri-kisayollari/${lproj[dil] ?? dil}.lproj/Localizable.strings`), 'utf8');
      return !ad || !native.includes(`"Günün ayeti görseli" = "${ad}";`);
    });
    expect(ayrisan).toEqual([]);
  });
});
