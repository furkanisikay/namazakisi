import { readFileSync, statSync } from 'fs';
import { join } from 'path';
import { gunzipSync } from 'zlib';
import { imamPlani } from '../../../../scripts/rehber/kaynak/cemaat.js';
import { cek, parcalar, plan, sayKare, TS, tutar } from '../../../../scripts/rehber/kaynak/klip.js';
import { adimlariKur, NAMAZLAR, yetismeler, type Adim, type NamazId, type Secenek } from '../namazlar';
import { OKUMALAR, satirSesi } from '../okumalar';
import { IMAM_SELAMI, SES_SURESI, SesAkisi, zamanla, type SesIstegi, type Zaman } from '../sesAkisi';

const VARLIK = join(__dirname, '../../../../assets/rehber');
/** Figür dosyasının hareket işaretleri: süreler ekrandakiyle aynı olsun diye gerçek kayıttan okunur. */
const hareket = (cins: string) => {
  const s = readFileSync(join(VARLIK, `${cins}.bin`), 'latin1');
  const b = gunzipSync(Buffer.from(s.slice(s.indexOf('="') + 2, s.lastIndexOf('"')), 'base64'));
  return parcalar(JSON.parse(b.toString('utf8', 4, 4 + b.readUInt32LE(0))));
};
const P = { erkek: hareket('erkek'), kadin: hareket('kadin') };
const SESLER = readFileSync(join(__dirname, '../../../data/local/rehberDuaSesleri.ts'), 'utf8').match(/(?<=')[\w-]+(?=': require)/g) as string[];
const saniye = (ses: string) => (statSync(join(VARLIK, 'ses', `${ses.replace('-', '_')}.mp3`)).size * 8) / 40000;

type Sahne = { ad: string; a: Adim; z: Zaman };
const bolum = (cins: 'erkek' | 'kadin', n: NamazId, i: number, s: Secenek = {}): Sahne[] => {
  const adimlar = adimlariKur(n, i, s).map((a) => ({ ...a, okumalar: a.oku.map((o) => ({ ...o, satirlar: OKUMALAR[o.id].map((x) => ({ ses: satirSesi(x), harf: x.tr.length })) })) }));
  const p = plan(P[cins], adimlar);
  return adimlar.map((a, no) => ({ ad: `${cins} ${n} ${i} ${JSON.stringify(s)} ${no}:${a.durus}`, a, z: zamanla(a, p[no]) }));
};
const hepsi = (['erkek', 'kadin'] as const).flatMap((c) =>
  (Object.keys(NAMAZLAR) as NamazId[]).flatMap((n) =>
    NAMAZLAR[n].flatMap((b, i) => [{}, { imam: true }, ...yetismeler(n, b).map((yetisme) => ({ yetisme })), { tesrik: true, tesbihat: 'buyuk' as const }, { tesbihat: 'buyuk' as const, sayma: 'parmak' as const }].flatMap((s: Secenek) => bolum(c, n, i, s)))
  )
);

type Kosul = { hiz?: number; gecikme?: number; anlatim?: string | null; kayit?: boolean };
type Ses = { ad: string; istendi: number; basladi: number; bitti: number; tBas: number; tSon: number; bekledi: boolean };
/** Telefonu taklit eder: ses istendikten `gecikme` sonra duyulur, kendi süresince çalar, biter. `kes`: o anda ne yapılacağı. */
function oynat(z: Zaman, { hiz = 1, gecikme = 0.2, anlatim = 'Eğilin.', kayit = true }: Kosul = {}, kes?: (x: { akis: SesAkisi; t: number; an: number; calan: Ses | undefined; birak: () => void }) => number | void) {
  const sesler: Ses[] = [];
  let calan: (Ses & { no: number; sure: number }) | undefined, an = 0, t = 0;
  const akis = new SesAkisi((m: SesIstegi) => {
    if (m.tur === 'sus') return void (calan = undefined);
    if (calan) throw new Error(`${calan.ad} sürerken ${m.tur === 'cal' ? m.ses : 'anlatım'} başladı`);
    const ad = m.tur === 'cal' ? m.ses : 'ANLATIM';
    calan = { no: m.no, ad, istendi: an, basladi: 0, bitti: 0, tBas: t, tSon: 0, bekledi: true, sure: m.tur === 'soyle' ? 2 : ad.includes(':') ? 3 : saniye(ad) };
  }, SESLER);
  akis.baslat(z, 0, anlatim);
  for (; an < 900 && (t < z.son || akis.kuyruk?.length); an += 1 / 60) {
    if (calan && !calan.basladi && an >= calan.istendi + gecikme) {
      if (!kayit && calan.ad.includes(':')) {
        const { no } = calan;
        calan = undefined;
        t = akis.bitti(no, 'hata', t, an * 1000).t;
      } else {
        if (calan.ad !== 'ANLATIM') akis.basladi(calan.no);
        Object.assign(calan, { basladi: an, tBas: t });
      }
    }
    if (calan?.basladi && an >= calan.basladi + calan.sure) {
      const b = calan;
      calan = undefined;
      sesler.push({ ...b, bitti: an, tSon: t });
      t = akis.bitti(b.no, 'bitti', t, an * 1000).t;
    }
    const y = kes?.({ akis, t, an, calan, birak: () => void (calan = undefined) });
    if (y !== undefined) t = y as number;
    const once = t;
    t = akis.ilerlet(t, 1 / 60, hiz, an * 1000);
    if (calan && (calan.ad === 'ANLATIM' || !calan.basladi) && t !== once) calan.bekledi = false;
  }
  return { sesler, an, t };
}
const adlar = (s: Ses[]) => s.map((x) => x.ad);

describe('rehberde sözün, okuyuşun ve hareketin sırası', () => {
  it('ses süreleri dosyalarla aynıdır', () => {
    for (const [ses, sure] of Object.entries(SES_SURESI)) expect([ses, Math.abs(saniye(ses) - sure) < 0.07]).toEqual([ses, true]);
  });

  it('her namazda: anlatırken figür bekler, geçiş sözü hareketle başlar, okunanlar hareket bitince gelir, hiçbir ses üst üste binmez', () => {
    expect(hepsi.length).toBeGreaterThan(2000);
    const kayan: string[] = [];
    for (const { ad, a, z } of hepsi) {
      const { sesler } = oynat(z);
      const beklenen = [...z.gecis, ...z.satirlar].map((s) => s.ses);
      if (adlar(sesler)[0] !== 'ANLATIM' || !sesler.every((s) => s.bekledi)) kayan.push(`${ad}: ses başlamadan hareket etti`);
      if (adlar(sesler).slice(1).map((s) => s.replace(/^tekbir-\d/, 'tekbir-1')).join() !== beklenen.join()) kayan.push(`${ad}: ${adlar(sesler)} / ${beklenen}`);
      z.gecis.forEach((g, i) => {
        const s = sesler[1 + i];
        if (Math.abs(s.tBas - g.bas) > 0.05) kayan.push(`${ad}: ${g.ses} hareketin ${s.tBas - g.bas} sn sonrasında başladı`);
      });
      if (/selam|sehadet/i.test(a.durus)) continue;
      for (const s of sesler.slice(1 + z.gecis.length)) if (s.tBas < z.hareketSon - 0.05) kayan.push(`${ad}: ${s.ad} hareket sürerken okundu`);
    }
    expect(kayan).toEqual([]);
  });

  it('geçiş sözü ile hareketi birlikte biter: her namazda en çok yarım saniye fark', () => {
    const kayan = new Map<string, number>();
    for (const { ad, z } of hepsi)
      z.gecis.forEach((g, i, hep) => {
        // ses biterken hareketin kalan yolu
        const s = oynat(z).sesler[1 + i], kalan = g.son - s.tSon;
        if (i === hep.length - 1 && Math.abs(kalan) > 0.5) kayan.set(`${ad.split(':')[1]} ${s.ad} ${(g.son - g.bas).toFixed(2)}`, +kalan.toFixed(2));
      });
    expect([...kayan]).toEqual([]);
  });

  it('şehadet parmağı "lâ ilâhe" derken kalkar, "illallâh" derken iner', () => {
    for (const { a, z } of hepsi.filter((x) => x.a.durus === 'sehadet')) {
      const s = z.satirlar[0], oran = (t: number) => (t - s.bas) / (s.son - s.bas);
      expect([a.durus, +oran(z.hareketBas).toFixed(2), +oran(z.donBas).toFixed(2)]).toEqual(['sehadet', 0.26, 0.68]);
    }
  });

  const fatiha = bolum('erkek', 'sabah', 0).find((x) => x.z.satirlar.some((s) => s.ses === '1:2')) as Sahne;
  const ruku = bolum('erkek', 'sabah', 0).find((x) => x.a.durus === 'ruku') as Sahne;

  it('ses telefonda geç açılırsa hareket onu bekler', () => {
    const { sesler } = oynat(ruku.z, { gecikme: 3 });
    expect(sesler.every((s) => s.bekledi)).toBe(true);
    expect(sesler[1].tBas).toBe(0);
  });

  it('anlatım yoksa doğrudan geçiş sözüyle başlar', () => {
    expect(adlar(oynat(ruku.z, { anlatim: null }).sesler)[0]).toMatch(/^tekbir/);
  });

  it.each([['durdurup başlatınca', 'sus'], ['kulaklık çıkınca ya da telefon çalınca', 'durdu']])('%s hafız yarım kalan âyeti baştan okur', (_, nasil) => {
    const hepsiSes = [...fatiha.z.gecis, ...fatiha.z.satirlar].map((s) => s.ses);
    let kesildi = '';
    const { sesler } = oynat(fatiha.z, {}, ({ akis, t, an, calan, birak }) => {
      if (kesildi || calan?.ad !== '1:4' || !calan.basladi || an < calan.basladi + 1.5) return;
      kesildi = calan.ad;
      const no = (calan as unknown as { no: number }).no;
      const kalan = nasil === 'sus' ? akis.sus(t) : akis.bitti(no, 'durdu', t, an * 1000).t;
      birak();
      expect(akis.kuyruk).toBeNull();
      akis.baslat(fatiha.z, kalan, null);
      return kalan;
    });
    expect(kesildi).toBe('1:4');
    expect(adlar(sesler).slice(1)).toEqual(hepsiSes);
  });

  it('internet kesilince dualar sürer; yeniden başlatınca âyetler de denenir', () => {
    const { sesler, an } = oynat(fatiha.z, { kayit: false });
    expect(adlar(sesler).some((s) => s.includes(':'))).toBe(false);
    expect(an).toBeGreaterThan(fatiha.z.son * 0.8); // satırlar okunacak kadar ekranda durur
    const istek: SesIstegi[] = [];
    const akis = new SesAkisi((m) => istek.push(m), SESLER);
    akis.kayitYok = true;
    akis.kayitYok = false; // "Oynat" (uygulama.js > sesiTazele)
    akis.baslat(fatiha.z, fatiha.z.satirlar[1].bas, null);
    akis.ilerlet(fatiha.z.satirlar[1].bas, 0.016, 1, 1000);
    expect(istek[0]).toMatchObject({ tur: 'cal' });
  });

  it('uygulamadan haber hiç gelmezse takılıp kalmaz', () => {
    const akis = new SesAkisi(() => undefined, SESLER);
    akis.baslat(ruku.z, 0, 'Eğilin.');
    let t = 0;
    for (let an = 0; an < 400; an += 0.1) t = akis.ilerlet(t, 0.1, 1, an * 1000);
    expect(t).toBeGreaterThan(ruku.z.son);
  });

  it('100 saniyeyi aşan âyet (48:29, 118 sn) bitmeden bölüm bitmez', () => {
    const { a, z } = hepsi.find((x) => x.a.oku.some((o) => o.id === 'fetih')) as Sahne;
    const son = z.satirlar.at(-1) as (typeof z.satirlar)[number];
    let no = 0;
    const akis = new SesAkisi((m) => 'no' in m && (no = m.no), SESLER);
    akis.baslat(z, son.bas, null);
    let t = akis.ilerlet(son.bas, 0.1, 1, 0);
    akis.basladi(no);
    for (let an = 0; an < 118; an += 0.1) t = akis.ilerlet(t, 0.1, 1, an * 1000);
    expect([a.durus, son.ses, t < son.son]).toEqual([a.durus, '48:29', true]);
  });
});

test('sonradan yetişen, imam iki yana selam vermeden kalkmaz; birlikte kılınan duruşa imamdan önce varmaz', () => {
  let ayrilan = 0, birlikte = 0;
  for (const cins of ['erkek', 'kadin'] as const) for (const n of Object.keys(NAMAZLAR) as NamazId[]) NAMAZLAR[n].forEach((b, i) => {
    for (const yetisme of yetismeler(n, b)) {
      const s = bolum(cins, n, i, { yetisme }), kendi = plan(P[cins], s.map((x) => x.a));
      const adimlar = s.map(({ a, z }, no) => ({ ...a, ...z, p: kendi[no] })), imam = imamPlani(P.erkek, adimlar);
      adimlar.forEach((a, no) => {
        const varis = imam[no].bas + imam[no].sure / imam[no].hiz;
        if (a.yap === 'imamSelam') { ayrilan++; expect(varis).toBeLessThanOrEqual(IMAM_SELAMI); expect(a.hareketBas).toBe(IMAM_SELAMI); }
        else if (a.etiket?.kim === 'imam') { birlikte++; expect(varis).toBeLessThanOrEqual(a.hareketBas + a.p.sure + 1e-6); }
      });
    }
  });
  expect(ayrilan).toBeGreaterThan(5);
  expect(birlikte).toBeGreaterThan(20);
});

test.each(['erkek', 'kadin'] as const)('%s: sola selamdan dönüş, kaydın kesildiği bozuk karelere girmez', (cins) => {
  const p = P[cins] as unknown as { selam_sol: { son: number }; son: { a: number } };
  expect(p.selam_sol.son).toBeLessThanOrEqual(p.son.a - 5);
});

test('parmakla sayma: her sayı kendi boğumunda durur, 33 sayıda sayma bölümünün dışına çıkmaz', () => {
  expect([0, 1, 2, 10, 11, 21, 33].map(sayKare)).toEqual([0, 1, 2, 10, 1, 1, 3].map((n) => n * TS));
  for (const cins of ['erkek', 'kadin'] as const) {
    const { say } = P[cins] as unknown as { say: { a: number; son: number } };
    for (let x = 0; x <= 33; x += 0.05) expect(say.a + sayKare(x)).toBeLessThanOrEqual(say.son);
  }
});

test('tesbihle sayma: her sayıda bir tane çekilir, el tesbihi seccadeden alır ve yerine bırakır', () => {
  for (const cins of ['erkek', 'kadin'] as const) {
    const p = P[cins] as unknown as { al: { a: number; y: number }; cek: { a: number; son: number } };
    for (let n = 0; n <= 33; n++) expect(cek(p, n)).toEqual([n, p.cek.a - 1]);
    for (let x = 0; x < 33; x += 0.05) {
      const [n, kare] = cek(p, x);
      expect(n).toBeGreaterThanOrEqual(cek(p, Math.max(0, x - 0.05))[0]);
      expect(kare).toBeLessThanOrEqual(p.cek.son);
      expect(tutar(p, [[kare, 1]])).toBe(true);
    }
    expect([tutar(p, [[p.al.a, 1]]), tutar(p, [[p.al.y, 1]])]).toEqual([false, true]);
    const a = adimlariKur('tesbihat', 0), s = plan(p, a), i = a.findIndex((x) => x.durus === 'tane'), son = a.findLastIndex((x) => x.durus === 'tane');
    expect([s[i].yol, s[i].don, s[i + 1].yol, s[son].don]).toEqual([[[p.al.a, p.al.y]], null, [], [p.al.y, p.al.a]]); // bir kez alınır, bir kez bırakılır
  }
});
