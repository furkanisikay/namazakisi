/** App Store inceleme notundaki "Her zaman" konum izni paragrafi (scripts/app-store-surum.js). */
import * as path from 'path';

const { konumNotu, notaKonumEkle } = require(path.resolve(__dirname, '../../../../scripts/app-store-surum'));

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
