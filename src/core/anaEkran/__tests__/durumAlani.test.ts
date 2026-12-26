import { durumSec } from '../durumAlani';

describe('durumSec', () => {
    it('hiçbiri yoksa alan boştur', () => {
        expect(durumSec([])).toEqual({ birincil: null, gizlenenler: [] });
    });

    it('kerahat > muhafız > ramazanHazirlik > seferîlik; girdi sırası önemsiz', () => {
        expect(durumSec(['seferilik', 'ramazanHazirlik', 'muhafiz', 'kerahat'])).toEqual({
            birincil: 'kerahat',
            gizlenenler: ['muhafiz', 'ramazanHazirlik', 'seferilik'],
        });
        expect(durumSec(['seferilik', 'ramazanHazirlik'])).toEqual({ birincil: 'ramazanHazirlik', gizlenenler: ['seferilik'] });
    });

    it('kurulum onarımı muhafızın ardında, seferîliğin önündedir', () => {
        expect(durumSec(['ramazanHazirlik', 'kurulum', 'seferilik'])).toEqual({
            birincil: 'kurulum',
            gizlenenler: ['ramazanHazirlik', 'seferilik'],
        });
        expect(durumSec(['kurulum', 'muhafiz'])).toEqual({ birincil: 'muhafiz', gizlenenler: ['kurulum'] });
    });

    it('dünün eksiği muhafızın ardında, kurulumun önündedir', () => {
        expect(durumSec(['kurulum', 'dunEksik', 'muhafiz'])).toEqual({ birincil: 'muhafiz', gizlenenler: ['dunEksik', 'kurulum'] });
    });

    it('tekrarlanan anahtar bir kez sayılır', () => {
        expect(durumSec(['muhafiz', 'muhafiz'])).toEqual({ birincil: 'muhafiz', gizlenenler: [] });
    });
});
