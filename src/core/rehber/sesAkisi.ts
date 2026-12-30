/**
 * Rehberde söz, okuyuş ve hareketin sırası. Her adımda: figür beklerken ne yapılacağı anlatılır, sonra geçiş sözü
 * (tekbir, "semiallâhü") hareketle birlikte başlayıp biter, sonra duruşta okunanlar gelir. İki ses üst üste binmez.
 * Kaynak: Merâkı'l-felâh, "فيبدأ بالتكبير مع ابتداء الانحناء ويختمه بختمه ليشرع في التسبيح".
 */
import type { Adim, Okuma } from './namazlar';

export type Satir = { o: number; k: number; tur: number; bas: number; son: number; ses: string; gecis?: true };
/** Süreler saniye, adımın başından. `hareketBas`-`hareketSon`: figürün hareket ettiği aralık. */
export type Zaman = { gecis: Satir[]; satirlar: Satir[]; okuBas: number; okuSon: number; hareketBas: number; hareketSon: number; donBas: number; son: number };
type Okunan = Okuma & { satirlar: { ses: string; harf: number }[] };
/** Hareket planı (`kaynak/klip.js > plan`): kare aralıkları, kendiliğinden dönüş ve süre. */
export type Hareket = { yol: number[][]; don: number[] | null; sure: number };

/** Hareketin hızını ses belirlediği için kaydın kendi süresi bilinmeli. Dosya değişirse sayı da değişir (nöbetçi: `sesAkisi.test.ts`). */
export const SES_SURESI: Record<string, number> = { 'tekbir-1': 1.32, 'tekbir-2': 1.87, 'tekbir-3': 2.47, 'semi-1': 2.11, 'sehadet-1': 2.23, 'selam-1': 2.28 };
/** Aynı tekbirin kısa, orta ve uzun söylenişi: uzun harekette "Allâh" uzatılır. */
export const TEKBIRLER = ['tekbir-1', 'tekbir-2', 'tekbir-3'];
/** Şehadette parmak "lâ ilâhe" derken kalkar, "illallâh" derken iner: kaydın bu oranlarında. */
const LA = 0.26, ILLA = 0.68;
const ARA_MS = 350;
/** Sonradan yetişen kalkmadan önce imamın iki yana selamını bekler (saniye). */
export const IMAM_SELAMI = 3.8;

export function zamanla(a: Adim & { okumalar: Okunan[] }, p: Hareket): Zaman {
  const on = a.yap === 'imamSelam' ? IMAM_SELAMI : 0;
  const sehadet = a.durus === 'sehadet', selam = /[sS]elamS/.test(a.durus), n = p.yol.map(([x, y]) => Math.abs(y - x) / 30);
  const ilk = n[0] ?? 0, sonParca = p.sure - (n[n.length - 1] ?? 0);
  // iki parçalı harekette söz, sözün ait olduğu parçayladır: el kaldırma başta, oturuş sonda
  const [gBas, gSon] = n.length > 1 && a.durus === 'kade' ? [sonParca, p.sure] : [on, on + (ilk || 1)];
  const gecis: Satir[] = [], satirlar: Satir[] = [], okuBas = sehadet ? 0 : selam ? sonParca : on + p.sure;
  let t = okuBas;
  a.okumalar.forEach((o, i) => {
    if (o.gecis) return o.satirlar.forEach((s, k) => gecis.push({ o: i, k, tur: 0, bas: gBas, son: gSon, ses: s.ses, gecis: true }));
    for (let tur = 0; tur < (o.kez ?? 1); tur++)
      o.satirlar.forEach((s, k) => {
        if (k < (o.bastan ?? 0)) return;
        const son = t + Math.max((o.kez ?? 1) > 9 ? 0.9 : 1.3, s.harf / 12);
        satirlar.push({ o: i, k, tur, bas: t, son, ses: s.ses });
        t = son;
      });
  });
  if (!satirlar.length) t += a.durus === 'niyet' ? 4 : 1.2;
  if (a.yap) t = Math.max(t, okuBas + 4.5); // imama uyarken okunan azdır, ne yapılacağını okuyacak kadar durur
  const cumle = satirlar[0]?.son ?? 0, hareketBas = sehadet ? cumle * LA : on, donBas = !p.don ? Infinity : sehadet ? cumle * ILLA : t;
  return {
    gecis, satirlar, okuBas, okuSon: t, hareketBas, donBas,
    hareketSon: sehadet ? cumle : on + p.sure,
    son: Math.max(t, p.don ? donBas + Math.abs(p.don[1] - p.don[0]) / 30 : 0) + 0.4,
  }; // prettier-ignore
}

type Soz = (Satir | { soyle: string }) & { yollandi?: number; basladi?: boolean; sure?: number };
export type SesIstegi = { tur: 'soyle'; no: number; metin: string } | { tur: 'cal'; no: number; ses: string } | { tur: 'sus' };
export type SesOlayi = 'eski' | 'surer' | 'durdu' | 'kulaklik-yok' | 'ses-yok' | 'anlatim-yok' | 'kayit-yok';

const kis = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));

/** Bir adımın sesleri. Zaman (`t`) sayfanındır: `ilerlet` onu sesin başlamasını bekletir, hareketi sesin süresine uydurur. */
export class SesAkisi {
  kuyruk: Soz[] | null = null;
  /** İnternet yok: âyetler atlanır, telefondaki dualar okunur. Bir sonraki "Oynat"ta yeniden denenir. */
  kayitYok = false;
  anlatimYok = false;
  private no = 0;
  private bekle = 0;
  private a: Zaman | null = null;
  constructor(private yolla: (m: SesIstegi) => void, private sesler: readonly string[]) {}

  /** Şu an duyulan: anlatım mı, hangi satır mı. */
  get duyulan(): Soz | null {
    const q = this.kuyruk?.[0];
    return q?.yollandi === undefined ? null : q;
  }
  /** `anlatim`: ne yapılacağı; adımın ortasından sürerken yinelenmez. */
  baslat(a: Zaman, t: number, anlatim: string | null): void {
    const bas = t <= 0.1;
    this.a = a;
    this.kuyruk = [...(anlatim && bas && !this.anlatimYok ? [{ soyle: anlatim }] : []), ...(bas ? a.gecis : []).map((s) => ({ ...s })), ...a.satirlar.filter((s) => s.son > t + 0.05).map((s) => ({ ...s }))];
  }
  /** Susar. Yarım kalan satırın başını döndürür: kişi geri gelince o satır baştan okunur. */
  sus(t: number): number {
    const q = this.duyulan;
    if (q) this.yolla({ tur: 'sus' });
    this.birak();
    return q && 'ses' in q && !q.gecis && t >= (this.a?.hareketSon ?? 0) ? Math.min(t, q.bas) : t;
  }
  private birak(): void {
    this.kuyruk = null;
    this.no++;
  }
  private calinir = (ses: string) => (ses.includes(':') ? !this.kayitYok : this.sesler.includes(ses));

  ilerlet(t: number, dt: number, hiz: number, simdi: number): number {
    for (let q; (q = this.kuyruk?.[0]); this.kuyruk?.shift()) {
      const s = 'ses' in q ? q : null;
      if (s) {
        if (t < s.bas) return Math.min(t + dt * hiz, s.bas);
        if (!this.calinir(s.ses)) {
          if (s.gecis || t >= s.son) continue; // sessiz satır kendi süresince durur
          return Math.min(t + dt * hiz, s.son);
        }
      }
      if (q.yollandi === undefined) {
        if (simdi < this.bekle) return t;
        q.yollandi = simdi;
        const ses = s && s.ses === TEKBIRLER[0] && s.gecis ? tekbirSec((s.son - s.bas) / hiz) : s?.ses;
        q.sure = ses ? SES_SURESI[ses] : undefined;
        this.yolla('soyle' in q ? { tur: 'soyle', no: ++this.no, metin: q.soyle } : { tur: 'cal', no: ++this.no, ses: ses as string });
      }
      if (simdi - q.yollandi > (s ? (q.basladi ? 180000 : 25000) : 25000)) continue; // haber hiç gelmezse takılıp kalmaz; en uzun kayıt (48:29) 118 sn
      // anlatım sürerken figür bekler; ses telefonda geç açılırsa hareket de onunla başlar
      if (!s || !q.basladi) return t;
      const dogal = q.sure ? (s.son - s.bas) / q.sure : hiz;
      return Math.max(t, Math.min(t + dt * (s.gecis ? kis(dogal, hiz * 0.6, hiz * 1.25) : hiz === 1 ? dogal : hiz), s.son - 0.02));
    }
    return t + dt * hiz;
  }

  /** Uygulama sesin duyulmaya başladığını haber verdi. */
  basladi(no: number): void {
    if (no === this.no && this.duyulan) (this.kuyruk as Soz[])[0].basladi = true;
  }
  /** Ses bitti ya da çalınamadı. Yarıda kesilen eski sesin haberi sayılmaz. */
  bitti(no: number, sonuc: string, t: number, simdi: number): { olay: SesOlayi; t: number } {
    const q = this.duyulan;
    if (no !== this.no || !q) return { olay: 'eski', t };
    if (sonuc === 'durdu' || sonuc === 'kulaklik-yok') {
      const geri = 'ses' in q && !q.gecis && t >= (this.a?.hareketSon ?? 0) ? Math.min(t, q.bas) : t;
      this.birak();
      return { olay: sonuc, t: geri };
    }
    this.kuyruk?.shift();
    if ('soyle' in q) {
      this.bekle = simdi + ARA_MS; // anlatımla okuyuş birbirine karışmasın
      if (sonuc !== 'ses-yok' && sonuc !== 'hata') return { olay: 'surer', t };
      this.anlatimYok = true;
      return { olay: sonuc === 'hata' ? 'anlatim-yok' : 'ses-yok', t };
    }
    if (sonuc === 'hata') {
      if (!q.ses.includes(':')) return { olay: 'surer', t }; // satır sessizce kendi süresini doldurur
      this.kayitYok = true;
      this.kuyruk?.unshift({ ...q, yollandi: undefined, basladi: false });
      return { olay: 'kayit-yok', t };
    }
    // hareket bitmediyse (yavaş çekim) o sürer, sıradaki ses onu bekler
    return { olay: 'surer', t: !q.gecis && t >= (this.a?.hareketSon ?? 0) ? Math.max(t, q.son) : t };
  }
}
const tekbirSec = (sure: number) => TEKBIRLER.reduce((x, y) => (Math.abs(SES_SURESI[y] - sure) < Math.abs(SES_SURESI[x] - sure) ? y : x));
