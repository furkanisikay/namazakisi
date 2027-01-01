/** App Store inceleme notundaki "Her zaman" konum izni paragrafi (scripts/app-store-surum.js). */
import * as path from 'path';

const { konumNotu, notaKonumEkle, yalnizSistemSifrelemesi } = require(path.resolve(__dirname, '../../../../scripts/app-store-surum'));

it('şifreleme cevabı yalnız sistem şifrelemesini kullanan sürümlerde yazılır', () => {
  expect(['0.73.0', '0.103.1', '0.104.0', '0.110.2', '1.0.0'].map(yalnizSistemSifrelemesi)).toEqual([false, false, true, true, true]);
});

describe('inceleme notu', () => {
    const konum: string = konumNotu();

    it('sahibin yazdığı notu korur, paragrafı bir kez ekler', () => {
        const not = notaKonumEkle('Sahibin notu.\n\nİkinci paragraf.', konum);
        expect(not).toBe(`Sahibin notu.\n\nİkinci paragraf.\n\n${konum}`);
        expect(notaKonumEkle(not, konum)).toBe(not);
        expect(notaKonumEkle(null, konum)).toBe(konum);
    });

    it('eski konum paragrafının yerine güncelini koyar', () => {
        const eski = 'Namaz Akışı asks for "Always" location in an older wording.';
        expect(notaKonumEkle(`Not.\n\n${eski}`, konum)).toBe(`Not.\n\n${konum}`);
    });

    it('bölüm yoksa mağazaya dokunmadan durur', () => {
        expect(() => konumNotu('## Başka\n> metin')).toThrow();
    });
});
