import { readFileSync } from 'fs';
import { join } from 'path';
import { gunzipSync } from 'zlib';
import { type Adim, adimlariKur, NAMAZLAR, SECDE_AYETLERI, yetismeler, type NamazId, type Secenek } from '../namazlar';
import { OKUMALAR, KISA_SURELER, type OkumaId, type Satir } from '../okumalar';
import { okunusKiril, okunusLatin, okunusSec } from '../okunus';

const NAMAZ_ADLARI = Object.keys(NAMAZLAR) as NamazId[];
const hepsi = NAMAZ_ADLARI.flatMap((n) =>
  NAMAZLAR[n].flatMap((b, i) =>
    [{}, { imam: true }, ...yetismeler(n, b).map((yetisme) => ({ yetisme })), { tesrik: true, tesbihat: 'kucuk' as const }, { tesbihat: 'buyuk' as const }].map((s: Secenek) => ({ n, i, b, s, a: adimlariKur(n, i, s) }))
  )
);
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

  it('sonradan katılan imamla kalanı, sonra kaçırdıklarını baştan kılar; oturuşlar kendi sayısına göredir', () => {
    const kur = (n: NamazId, i: number, yetisme: number) => adimlariKur(n, i, { yetisme });
    const oturus = (a: ReturnType<typeof kur>) => a.filter((x) => x.durus === 'kade' && x.oku.some((o) => o.id === 'tahiyyat')).map((x) => x.rekat);
    const sureler = (a: ReturnType<typeof kur>) => a.filter((x) => x.yap === 'sure').map((x) => x.rekat);
    // yatsının son rekâtında yetişen: kendi ilk rekâtında oturur, ilk ikisinde sûre okur
    const y4 = kur('yatsi', 1, 4);
    expect([oturus(y4), sureler(y4)]).toEqual([[1, 2, 4], [2, 3]]);
    expect(y4.filter((x) => x.ad === 'dinle' || x.ad === 'fatiha').map((x) => `${x.etiket?.kim}${x.etiket?.n}`)).toEqual(['imam4', 'kendi1', 'kendi2', 'kendi3']);
    expect([oturus(kur('aksam', 0, 3)), oturus(kur('aksam', 0, 2)), oturus(kur('ogle', 1, 3))]).toEqual([[1, 2, 3], [1, 2, 3], [2, 4]]);
    // son oturuşta yetişen hiç rekât kılmamıştır: imamla oturur, dördünü de kendi kılar
    const son = kur('ogle', 1, 5);
    expect([oturus(son), sureler(son)]).toEqual([[0, 2, 4], [1, 2]]);
    // imam selam verince selam vermeden kalkılır, salavat son oturuşa kalır
    expect(y4.filter((x) => x.yap === 'imamSelam')).toHaveLength(1);
    expect(y4.filter((x) => x.ad === 'salli').map((x) => x.rekat)).toEqual([4]);
    // Sübhâneke: gizli okunan rekâtta uyunca, her durumda kendi ilk rekâtında
    const sub = (a: ReturnType<typeof kur>) => a.filter((x) => x.ad === 'subhaneke').map((x) => x.rekat);
    expect([sub(kur('ogle', 1, 2)), sub(kur('sabah', 1, 2))]).toEqual([[1, 4], [2]]);
    // bayramın ikinci rekâtında yetişen, ek tekbirleri kendi rekâtında da okumadan sonra alır
    const b = kur('bayram', 0, 2).map((x) => x.ad ?? x.durus);
    expect(b.lastIndexOf('zait1')).toBeGreaterThan(b.indexOf('fatiha'));
    expect(yetismeler('yatsi', NAMAZLAR.yatsi[1])).toEqual([2, 3, 4, 5]);
    expect(yetismeler('vitir', NAMAZLAR.vitir[0])).toEqual([]);
  });

  it('ses düzeyi: tek başına gündüz gizli, gece farzının ilk iki rekâtı serbest, imam sesli okurken dinlenir', () => {
    const ses = (n: NamazId, i: number, s: Secenek = {}) => adimlariKur(n, i, s).filter((x) => x.ad === 'fatiha' || x.ad === 'dinle').map((x) => x.ses);
    expect(ses('ogle', 1)).toEqual(['gizli', 'gizli', 'gizli', 'gizli']);
    expect(ses('yatsi', 1)).toEqual(['serbest', 'serbest', 'gizli', 'gizli']);
    expect(ses('yatsi', 1, { imam: true })).toEqual(['dinle', 'dinle', undefined, undefined]);
    expect(ses('yatsi', 1, { yetisme: 4 })).toEqual([undefined, 'serbest', 'serbest', 'gizli']);
    expect([ses('sabah', 0), ses('sabah', 1), ses('kusluk', 0), ses('teheccud', 0), ses('kusuf', 0)].map((x) => x[0])).toEqual(['gizli', 'serbest', 'gizli', 'serbest', 'gizli']);
    expect(adimlariKur('tesbihat', 0).some((x) => x.ses)).toBe(false);
  });

  it('teşrik tekbiri farzın selamından hemen sonra, tesbihattan önce; sonradan katılan kendi selamından sonra söyler', () => {
    const ad = (n: NamazId, i: number, s: Secenek) => adimlariKur(n, i, { tesrik: true, ...s }).map((x) => x.ad ?? x.durus);
    expect(ad('ogle', 1, {}).slice(-3)).toEqual(['selamSol', 'tesrik', 'entesselam']);
    expect(ad('sabah', 1, { tesbihat: 'buyuk' }).at(-1)).toBe('tesrik');
    expect(ad('ogle', 0, {})).not.toContain('tesrik');
    for (const yetisme of [2, 4, 5]) {
      const k = ad('ogle', 1, { yetisme });
      expect([k.filter((x) => x === 'tesrik').length, k[k.indexOf('tesrik') - 1]]).toEqual([1, 'selamSol']);
    }
  });

  it('sehiv secdesinde iki kez selam ve iki secde, tilavette tek secde; ikisinde el kalkmaz', () => {
    const d = (n: NamazId) => adimlariKur(n, 0).map((x) => x.durus);
    expect(d('sehiv').filter((x) => /^s(ecde|elam)/.test(x))).toEqual(['selamSag', 'selamSol', 'secde', 'secde2', 'selamSag', 'selamSol']);
    expect(d('tilavet')).toEqual(['niyet', 'secde', 'kavme']);
    expect(SECDE_AYETLERI).toHaveLength(14);
  });

  it('büyük tesbihat vakte göre değişir, küçük değişmez', () => {
    const id = (n: NamazId, tesbihat: Secenek['tesbihat']) => adimlariKur(n, NAMAZLAR[n].length - 1, { tesbihat }).flatMap((x) => x.oku.map((o) => o.id));
    expect(id('aksam', 'buyuk')).toEqual(expect.arrayContaining(['nukaddimu', 'ecirna', 'ismiazam', 'hasr']));
    expect(id('sabah', 'buyuk')).toEqual(expect.arrayContaining(['ecirna', 'melik', 'tercuman', 'hasr']));
    expect(id('ikindi', 'buyuk')).toEqual(expect.arrayContaining(['tercuman', 'nebe']));
    expect([id('cuma', 'buyuk').at(-1), id('yatsi', 'buyuk').at(-1)]).toEqual(['fetih', 'amenerresulu']);
    expect(id('ikindi', 'buyuk')).not.toContain('ecirna');
    expect(id('sabah', 'kucuk')).toEqual(id('ikindi', 'kucuk'));
    expect(id('sabah', 'kucuk')).toContain('tevhid');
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

  // Hanefî'de namaz içinde tesbihi parmakla saymak mekruhtur; namazdan sonra sayılanlar sağ elle sayılır
  it('namazdan sonra sayılan zikirler tesbihle ya da parmakla sayılır, namazın içinde sayılmaz', () => {
    const sayar = (a: Adim) => a.durus === 'tesbih' || a.durus === 'tane';
    const kez = (a: Adim) => Math.max(...a.oku.map((o) => o.kez ?? 1), 1);
    const adim = hepsi.flatMap((x) => x.a);
    expect(adim.filter((a) => a.rekat && sayar(a))).toEqual([]);
    const sayilan = adim.filter((a) => !a.rekat && !a.durus.startsWith('secde') && kez(a) >= 3); // sehiv ve tilavet secdesi namazdandır
    // 33'lük zikir seçime göre, 3, 7 ve 10 kez okunan hep parmakla: tesbih eline alınmaya değmez
    expect(sayilan.filter((a) => a.durus !== (kez(a) === 33 ? 'tane' : 'tesbih')).map((a) => a.oku[0].id)).toEqual([]);
    const say = (sayma?: 'tesbih' | 'parmak') => new Set(adimlariKur('tesbihat', 0, { tesbihat: 'buyuk', sayma }).filter((a) => a.yap === 'say').map((a) => a.durus));
    expect([say(), say('tesbih'), say('parmak')]).toEqual([new Set(['tane']), new Set(['tane']), new Set(['tesbih'])]);
  });

  it('her hareket parçası iki figürün verisinde var', () => {
    for (const c of ['erkek', 'kadin']) {
      const s = readFileSync(join(__dirname, `../../../../assets/rehber/${c}.bin`), 'latin1');
      const b = gunzipSync(Buffer.from(s.slice(s.indexOf('="') + 2, s.lastIndexOf('"')), 'base64'));
      const isaret = (JSON.parse(b.subarray(4, 4 + b.readUInt32LE(0)).toString('utf8')) as { isaret: [string, number][] }).isaret.map((x) => x[0]);
      const adlar = new Set([...isaret.map((ad, i) => (isaret.indexOf(ad) === i ? ad : `${ad}_2`)), 'dogrul', 'sal']); // son ikisini klip.js kalkis ve salma'dan keser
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
      m.replace(/[şŞ]/g, 's').replace(/[cC]/g, 'j').replace(/w/gi, 'v').replace(/q/gi, 'k')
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
