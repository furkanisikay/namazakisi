import type { AcilisOlayi, KucukPoz } from '../acilisDurumu';

const POZ: KucukPoz = { y: 0, aci: 151, olcekX: 0.4, olcekY: 0.4, vakit: 'ogle' };
const taze = (): typeof import('../acilisDurumu') => {
    jest.resetModules();
    return require('../acilisDurumu');
};

it('ekran ve konum ikisi de hazır olmadan içeri girilmez; katmandan önce gelen haber kaybolmaz', () => {
    const d = taze();
    const olaylar: AcilisOlayi[] = [];
    d.acilisEkraniHazir();
    d.acilisiDinle((o) => olaylar.push(o));
    expect(olaylar).toEqual([]);
    d.acilisKonumuHazir();
    expect(olaylar).toEqual([{ tur: 'hazir' }]);

    const e = taze();
    const gec: AcilisOlayi[] = [];
    e.acilisEkraniHazir();
    e.acilisKonumuHazir();
    e.acilisiDinle((o) => gec.push(o));
    expect(gec).toEqual([{ tur: 'hazir' }]);
});

it('kurulumdan giriş ekran kaplanınca çözülür; ana ekran yeniden hazır demeden içeri girilmez; katman yoksa takılmaz', async () => {
    const d = taze();
    await d.seccadedenGir(POZ);
    const olaylar: AcilisOlayi[] = [];
    d.acilisiDinle((o) => {
        olaylar.push(o);
        if (o.tur === 'seccadedenGir') o.kaplandi();
    });
    d.acilisEkraniHazir();
    d.acilisKonumuHazir();
    await d.seccadedenGir(POZ);
    d.acilisKonumuHazir();
    expect(olaylar.map((o) => o.tur)).toEqual(['hazir', 'seccadedenGir']);
    d.acilisEkraniHazir();
    expect(olaylar[olaylar.length - 1].tur).toBe('hazir');
});
