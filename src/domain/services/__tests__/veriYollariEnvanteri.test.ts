/**
 * Nöbetçi: uygulamanın konuştuğu her sunucu `docs/ajan/veri-guvenligi.md` envanterinde geçer.
 * Yeni bir ağ çağrısı eklenip envantere (ve kuantum sonrası ölçüme) girmezse bu test düşer.
 */
import fs from 'fs';
import path from 'path';

const KOK = path.resolve(__dirname, '../../../..');
const BELGE = fs.readFileSync(path.join(KOK, 'docs/ajan/veri-guvenligi.md'), 'utf8');

// Ağ çağrısı yapan servisler + harita stili (MapLibre kendi istemcisiyle çeker).
const AG_DOSYALARI = [
  ...fs
    .readdirSync(path.join(KOK, 'src/domain/services'))
    .filter((d) => d.endsWith('.ts'))
    .map((d) => `src/domain/services/${d}`)
    .filter((d) => /\bfetch\(/.test(fs.readFileSync(path.join(KOK, d), 'utf8'))),
  'src/core/cami/haritaVerisi.ts',
];

/** Yorum satırları dışındaki `https://` ana bilgisayarları. */
function anaBilgisayarlar(dosya: string): string[] {
  const satirlar = fs
    .readFileSync(path.join(KOK, dosya), 'utf8')
    .split('\n')
    .filter((s) => !/^\s*(\/\/|\*|\/\*)/.test(s));
  return [...satirlar.join('\n').matchAll(/https:\/\/([a-z0-9.-]+\.[a-z]{2,})/gi)].map((m) => m[1]);
}

describe('veri yolları envanteri', () => {
  it('ağ çağrısı yapan servisler bulunuyor', () => {
    expect(AG_DOSYALARI.length).toBeGreaterThanOrEqual(3);
  });

  it.each(AG_DOSYALARI)('%s içindeki her sunucu envanterde', (dosya) => {
    for (const host of anaBilgisayarlar(dosya)) {
      expect({ dosya, host, envanterde: BELGE.includes(host) }).toEqual({ dosya, host, envanterde: true });
    }
  });
});
