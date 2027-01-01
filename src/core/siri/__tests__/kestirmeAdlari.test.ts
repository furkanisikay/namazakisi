import { kestirmeAdlari } from '../kestirmeAdlari';

describe('kestirmeAdlari', () => {
  it('telefonun dilindeki Apple adını verir', () => {
    expect(kestirmeAdlari('tr-TR').hemen).toBe('Hemen Çalıştır');
    expect(kestirmeAdlari('en_US').hemen).toBe('Run Immediately');
    expect(kestirmeAdlari('tr-TR').uygulama).toBe('Kestirmeler');
  });

  it('bölge ve yazı ayrımını gözetir', () => {
    expect(kestirmeAdlari('zh-Hant-TW')).not.toEqual(kestirmeAdlari('zh-Hans-CN'));
    expect(kestirmeAdlari('fr-FR').uygulama).toBe('Raccourcis');
    expect(kestirmeAdlari('pt-PT')).not.toEqual(kestirmeAdlari('pt-BR'));
    expect(kestirmeAdlari('es-MX').saat).toBe('Hora del día');
    expect(kestirmeAdlari('es-ES').saat).toBe('Momento del día');
    expect(kestirmeAdlari('nn-NO')).toEqual(kestirmeAdlari('nb-NO'));
  });

  it('bilinmeyen ya da okunamayan dilde İngilizce verir', () => {
    expect(kestirmeAdlari('am-ET')).toEqual(kestirmeAdlari('en'));
    expect(kestirmeAdlari(null)).toEqual(kestirmeAdlari('en'));
  });
});
