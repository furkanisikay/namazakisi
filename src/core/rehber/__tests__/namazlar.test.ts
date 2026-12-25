import { readFileSync } from 'fs';
import { join } from 'path';
import { gunzipSync } from 'zlib';
import { adimlariKur, NAMAZLAR, type NamazId } from '../namazlar';
import { OKUMALAR, KISA_SURELER, type OkumaId, type Satir } from '../okumalar';
import { okunusKiril, okunusLatin, okunusSec } from '../okunus';

const NAMAZ_ADLARI = Object.keys(NAMAZLAR) as NamazId[];
const hepsi = NAMAZ_ADLARI.flatMap((n) => NAMAZLAR[n].flatMap((b, i) => [false, true].map((imam) => ({ n, i, b, imam, a: adimlariKur(n, i, { imam }) }))));
const okunan = (n: NamazId, i: number, r: number, imam = false) =>
  adimlariKur(n, i, { imam }).filter((a) => a.rekat === r).flatMap((a) => a.oku.map((o) => o.id));

const paket = (() => {
  const s = readFileSync(join(__dirname, '../../../../assets/rehber/ayetler.bin'), 'utf8');
  return JSON.parse(gunzipSync(Buffer.from(s.slice(s.indexOf('="') + 2, s.lastIndexOf('"')), 'base64')).toString('utf8')) as { ar: Record<string, string>; meal: Record<string, unknown> };
})();
const arapca = (s: Satir) => s.ar ?? paket.ar[s.ayet ?? ''];

describe('namazların adımları', () => {
  it('her rekâtta bir rükû, iki secde vardır; namaz niyetle başlar, iki selamla biter', () => {
    for (const { n, b, a } of hepsi) {
      if (!b.rekat) continue;
      for (let r = 1; r <= b.rekat; r++) {
        const d = a.filter((x) => x.rekat === r).map((x) => x.durus);
        expect([n, r, d.filter((x) => x === 'ruku').length, d.filter((x) => x === 'secde' || x === 'secde2').length]).toEqual([n, r, 1, 2]);
      }
      expect(a[0].durus).toBe('niyet');
      expect(a.filter((x) => /^selam/.test(x.durus)).map((x) => x.durus)).toEqual(['selamSag', 'selamSol']);
    }
  });

  it('vakitlerin rekât sayıları', () => {
    const s = (n: NamazId) => NAMAZLAR[n].filter((b) => b.rekat).map((b) => b.rekat).join('+');
    expect(['sabah', 'ogle', 'ikindi', 'aksam', 'yatsi', 'cuma'].map((n) => s(n as NamazId))).toEqual(['2+2', '4+4+2', '4+4', '3+2', '4+4+2+3', '4+2+4']);
  });

  it('farzın son rekâtlarında yalnız Fâtiha, müekked olmayan sünnette ilk oturuşta salavat', () => {
    expect(okunan('ikindi', 1, 3)).toEqual(['tekbir', 'fatiha', 'amin', 'tekbir', 'ruku', 'semi', 'rabbena', 'tekbir', 'secde', 'tekbir', 'tekbir', 'secde']);
    expect(okunan('ikindi', 0, 2)).toContain('salli');
    expect(okunan('ikindi', 0, 3)).toContain('subhaneke');
    expect(okunan('ogle', 0, 2)).not.toContain('salli');
    expect(okunan('ogle', 0, 3)).not.toContain('subhaneke');
    expect(okunan('ogle', 0, 4)).toContain('nas');
  });

  it('imama uyan Fâtiha ve sûre okumaz, "semiallâhü" demez', () => {
    for (let r = 1; r <= 4; r++) for (const id of ['fatiha', 'euzuBesmele', 'kevser', 'semi'] as const) expect(okunan('yatsi', 1, r, true)).not.toContain(id);
    expect(okunan('yatsi', 1, 1, true)).toContain('amin');
    expect(okunan('yatsi', 1, 3, true)).not.toContain('amin');
    expect(okunan('yatsi', 1, 1, true)).toContain('subhaneke');
  });

  it('vitirde kunut, bayramda altı ek tekbir, tesbih namazında 300 tesbih, cenazede rükû yok', () => {
    expect(okunan('vitir', 0, 3)).toEqual(expect.arrayContaining(['kunut1', 'kunut2']));
    expect(adimlariKur('bayram', 0).filter((a) => a.ad?.startsWith('zait')).map((a) => a.rekat)).toEqual([1, 1, 1, 2, 2, 2]);
    const tesbih = adimlariKur('tesbih', 0).flatMap((a) => a.oku).filter((o) => o.id === 'tesbihNamazi');
    expect(tesbih.reduce((t, o) => t + (o.kez ?? 1), 0)).toBe(300);
    const c = adimlariKur('cenaze', 0);
    expect(c.some((a) => /ruku|secde/.test(a.durus))).toBe(false);
    expect(c.flatMap((a) => a.oku).filter((o) => o.id === 'tekbir')).toHaveLength(4);
  });

  it('son sünneti olan vakitte "Allâhümme ente’s-selâm" farzdan sonra okunur, tesbihatta yinelenmez', () => {
    const kac = (n: NamazId) => NAMAZLAR[n].map((_, i) => adimlariKur(n, i).flatMap((a) => a.oku).filter((o) => o.id === 'entesselam').length);
    expect([kac('ogle'), kac('ikindi'), kac('cuma')]).toEqual([[0, 1, 0, 0], [0, 0, 1], [0, 0, 1, 0, 0]]);
  });

  it('tekbir adımı eller kalkık, yanda ya da bağlı biter (işaretler adimlar.js > bitis ile bunu anlatır)', () => {
    const son = new Set(hepsi.flatMap((x) => x.a.filter((a) => a.durus === 'tekbir').map((a) => a.klip.at(-1))));
    expect([...son].sort()).toEqual(['-tekbir', 'kiyam', 'tekbir']);
  });

  it('her hareket parçası iki figürün verisinde var', () => {
    for (const c of ['erkek', 'kadin']) {
      const s = readFileSync(join(__dirname, `../../../../assets/rehber/${c}.bin`), 'latin1');
      const b = gunzipSync(Buffer.from(s.slice(s.indexOf('="') + 2, s.lastIndexOf('"')), 'base64'));
      const isaret = (JSON.parse(b.subarray(4, 4 + b.readUInt32LE(0)).toString('utf8')) as { isaret: [string, number][] }).isaret.map((x) => x[0]);
      const adlar = new Set(isaret.map((ad, i) => (isaret.indexOf(ad) === i ? ad : `${ad}_2`)));
      const eksik = new Set(hepsi.flatMap((x) => x.a.flatMap((a) => a.klip)).map((k) => k.replace('-', '')).filter((k) => !adlar.has(k)));
      expect([...eksik]).toEqual([]);
    }
  });
});

describe('okumalar ve okunuş', () => {
  const satirlar = (Object.keys(OKUMALAR) as OkumaId[]).flatMap((id) => (OKUMALAR[id] as readonly Satir[]).map((s) => ({ id, s })));

  it('her satırın Arapçası ve Türkçe okunuşu var, Kur’an satırları pakette', () => {
    expect(satirlar.filter(({ s }) => !arapca(s) || !s.tr)).toEqual([]);
    expect(Object.keys(paket.meal).length).toBeGreaterThan(65);
  });

  // Türkçe okunuş elle yazıldı, Arapça ayrı; ikisi aynı sözleri söylemeli. Ünsüz iskeletleri karşılaştırılır.
  it('Türkçe okunuş ile Arapçadan üretilen okunuş aynı sözleri taşır', () => {
    const tekHarf = (m: string) => m.replace(/sh|th/gi, 's').replace(/dh/gi, 'z').replace(/kh/gi, 'h').replace(/gh/gi, 'g');
    const iskelet = (m: string) =>
      m.replace(/[şŞ]/g, 's').replace(/c/g, 'j').replace(/w/gi, 'v').replace(/q/gi, 'k')
        .normalize('NFD').toLocaleLowerCase('en').replace(/[^b-df-hj-np-tv-z]/g, '').replace(/dt/g, 't').replace(/(.)\1+/g, '$1'); // prettier-ignore
    const fark = satirlar
      .filter(({ id }) => id !== 'ayetelKursi') // Türkçesi iç duraklarla yazıldı ("nevm, lehû")
      .map(({ id, s }) => [id, iskelet(s.tr), iskelet(tekHarf(okunusLatin(arapca(s))))])
      .filter(([, a, b]) => a !== b);
    expect(fark).toEqual([]);
  });

  it('okunuşta çevrilmemiş Arap harfi kalmaz; dil yazısına göre seçilir', () => {
    for (const { s } of satirlar) expect(okunusLatin(arapca(s)) + okunusKiril(arapca(s))).not.toMatch(/[\u0600-\u06ff]/);
    const ar = arapca(OKUMALAR.ihlas[0]);
    expect(okunusLatin(ar)).toBe('Qul huwa llahu aḥad');
    expect(okunusSec('tr', 'a', ar, 'Kul hüvallâhü ehad')).toBe('Kul hüvallâhü ehad');
    expect(okunusSec('ru', 'Намаз', ar, '')).toMatch(/^Къул хува/);
    expect(okunusSec('ur', 'نماز', ar, '')).toBe('');
  });

  it('seçilebilen sûreler mushaf sırasıyla', () => {
    const no = KISA_SURELER.map((s) => Number(OKUMALAR[s][0].ayet?.split(':')[0]));
    expect(no).toEqual([...no].sort((a, b) => a - b));
  });
});
