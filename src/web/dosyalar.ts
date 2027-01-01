/**
 * Tarayıcıda `expo-file-system` (ve `/legacy`) yerine geçer. Dosyalar yalnız bu sayfada, bellekte yaşar:
 * paylaşılacak metin (`paylasim.ts` indirir), paketteki varlık ve adresinden çalınan ses için yeter.
 */
type Icerik = { metin: string } | { adres: string };
const dosyalar = new Map<string, Icerik>();
const KOK = 'sayfa:/';

const birlestir = (parcalar: (string | { yol: string })[]) => parcalar.map((p) => (typeof p === 'string' ? p : p.yol)).join('/');

export async function icerigiAl(uri: string): Promise<Response> {
  const kayit = dosyalar.get(uri);
  if (kayit && 'metin' in kayit) return new Response(kayit.metin);
  const yanit = await fetch(kayit ? kayit.adres : uri);
  if (!yanit.ok) throw new Error(`dosya okunamadı: ${yanit.status}`); // dil-haric: günlük kaydı
  return yanit;
}

export class File {
  yol: string;
  constructor(...parcalar: (string | { yol: string })[]) {
    this.yol = birlestir(parcalar);
  }
  get exists() {
    return dosyalar.has(this.yol);
  }
  /** İndirilmiş sayılan kaydın asıl adresi: oynatıcı oradan çalar, tarayıcı kendi önbelleğinde tutar. */
  get uri() {
    const kayit = dosyalar.get(this.yol);
    return kayit && 'adres' in kayit ? kayit.adres : this.yol;
  }
  create() {
    dosyalar.set(this.yol, { metin: '' });
  }
  async write(metin: string) {
    dosyalar.set(this.yol, { metin });
  }
  writeSync(metin: string) {
    dosyalar.set(this.yol, { metin });
  }
  textSync() {
    const kayit = dosyalar.get(this.yol);
    return kayit && 'metin' in kayit ? kayit.metin : '';
  }
  async text() {
    return (await icerigiAl(this.yol)).text();
  }
  async arrayBuffer() {
    return (await icerigiAl(this.yol)).arrayBuffer();
  }
  async move(hedef: File) {
    const kayit = dosyalar.get(this.yol);
    if (!kayit) throw new Error('dosya yok'); // dil-haric: günlük kaydı
    dosyalar.set(hedef.yol, kayit);
    dosyalar.delete(this.yol);
  }
  delete() {
    dosyalar.delete(this.yol);
  }
  static async downloadFileAsync(adres: string, hedef: File) {
    dosyalar.set(hedef.yol, { adres });
    return hedef;
  }
}

export class Directory {
  yol: string;
  constructor(...parcalar: (string | { yol: string })[]) {
    this.yol = birlestir(parcalar);
  }
  create() {}
  list() {
    return [...dosyalar.keys()].filter((y) => y.startsWith(`${this.yol}/`)).map((y) => new File(y));
  }
}

export const Paths = { cache: { yol: `${KOK}onbellek` }, document: { yol: `${KOK}belge` } };

// expo-file-system/legacy
export const EncodingType = { UTF8: 'utf8', Base64: 'base64' };
export const cacheDirectory = `${KOK}onbellek/`;
/** Kalıcı dosya yok: fotoğraf saklayan ekranlar bunu "desteklenmiyor" sayar. */
export const documentDirectory = null;
export const writeAsStringAsync = (uri: string, metin: string) => new File(uri).write(metin);
export const readAsStringAsync = (uri: string) => new File(uri).text();
export const deleteAsync = async (uri: string) => void dosyalar.delete(uri);
