/**
 * Cihazlar arası eşitleme (issue #288) — uçtan uca şifreli, SÜRÜMLÜ zarf.
 *
 * İki zarf sürümü vardır: 1 = XSalsa20-Poly1305 + scrypt (Android, Drive), 2 = AES-256-GCM
 * + PBKDF2 (iPhone, iCloud; yalnız Apple'ın şifrelemesi). Drive ile iCloud kesişmediği için
 * bir platform öbürünün zarfını görmez; iPhone eski iCloud kaydını `surumEski` sayar.
 * Anahtar kullanıcı parolasından türetilir (gerçek gizlilik); yerel yedek ise kaynak kodda
 * duran uygulama anahtarını kullanır.
 * Tuz ve KDF parametreleri zarfta açık durur — gizli değildirler, başka cihazın aynı
 * anahtarı türetebilmesi için gereklidirler.
 *
 * Bütünlük: iki şifre de kimlik doğrulamalıdır (MAC). Yanlış parola,
 * kurcalanmış veri ve kesik içerik aynı sonucu verir: `null`. Ayrı bir SHA-256
 * kontrol alanı gerekmez.
 *
 * Sürüm iki katmanlıdır: `surum` zarf biçimini, `yedekSurumu` içteki payload şemasını
 * (`YEDEK_SURUMU`) taşır. Uygulamadan YENİ bir sürümle yazılmış zarf açılmaz VE
 * üzerine yazılmaz (`surumYeni`) — eski uygulama yeni cihazın verisini bozmasın.
 */

import { YEDEK_SURUMU } from '../types/YedeklemeTipleri';
import { ESKI_KUTU_VAR, ESKI_NONCE_UZUNLUGU, eskiKutuAc, eskiKutuYaz } from '../sifre/eskiKutu';
import { anahtarlaCoz, anahtarlaSifrele, rastgeleBaytlar } from '../utils/yedekSifreleme';
import naclUtil from 'tweetnacl-util';
import { KdfParametreleri, kdfGecerliMi } from './anahtarTuretme';

export const ESITLEME_BICIMI = 'namaz-akisi-esitleme';
/** Bu platformun yazdığı (ve açabildiği tek) zarf sürümü. */
export const ESITLEME_ZARF_SURUMU = ESKI_KUTU_VAR ? 1 : 2;

/** Buluta yazılan dış zarf (düz JSON). */
export interface EsitlemeZarfi {
  bicim: typeof ESITLEME_BICIMI;
  surum: number;
  /** İçteki payload'ın şema sürümü (`YEDEK_SURUMU`). */
  yedekSurumu: number;
  kdf: KdfParametreleri;
  /** Şifreleme nonce'u (base64) — her yazımda yeni. */
  nonce: string;
  /** Şifreli payload (base64). */
  veri: string;
  /** Yazım zamanı (ISO) — yalnız bilgi amaçlı. */
  olusturulma: string;
}

/** Ayrıştırma sonucu. */
export type ZarfAyristirmaSonucu =
  | { tur: 'gecerli'; zarf: EsitlemeZarfi }
  | { tur: 'bozuk' }
  | { tur: 'surumYeni' }
  /** iPhone: Apple'ın şifrelemesinden önceki sürümle yazılmış; açılamaz, ÜZERİNE YAZILMAZ. */
  | { tur: 'surumEski' };

/** Uzaktan gelen metni zarf olarak doğrular. ASLA fırlatmaz. */
export function zarfiAyristir(ham: string): ZarfAyristirmaSonucu {
  let deger: unknown;
  try {
    deger = JSON.parse(ham);
  } catch {
    return { tur: 'bozuk' };
  }
  if (!deger || typeof deger !== 'object') return { tur: 'bozuk' };
  const z = deger as Partial<EsitlemeZarfi>;
  if (z.bicim !== ESITLEME_BICIMI) return { tur: 'bozuk' };
  if (typeof z.surum !== 'number' || typeof z.yedekSurumu !== 'number') return { tur: 'bozuk' };
  // İleri uyum: biçimi ya da içeriği bu uygulamadan yeni → dokunma.
  if (z.surum > ESITLEME_ZARF_SURUMU || z.yedekSurumu > YEDEK_SURUMU) return { tur: 'surumYeni' };
  if (z.surum < ESITLEME_ZARF_SURUMU) return { tur: 'surumEski' };
  if (!kdfGecerliMi(z.kdf)) return { tur: 'bozuk' };
  if (typeof z.nonce !== 'string' || typeof z.veri !== 'string') return { tur: 'bozuk' };
  return {
    tur: 'gecerli',
    zarf: {
      bicim: ESITLEME_BICIMI,
      surum: z.surum,
      yedekSurumu: z.yedekSurumu,
      kdf: z.kdf,
      nonce: z.nonce,
      veri: z.veri,
      olusturulma: typeof z.olusturulma === 'string' ? z.olusturulma : '',
    },
  };
}

const eskiZarfla = (duzMetin: string, anahtar: Uint8Array): { nonce: string; veri: string } => {
  const nonce = rastgeleBaytlar(ESKI_NONCE_UZUNLUGU);
  return { nonce: naclUtil.encodeBase64(nonce), veri: eskiKutuYaz(anahtar, nonce, duzMetin) };
};

/** Düz metni anahtarla şifreleyip zarf JSON'u üretir. */
export async function zarfOlustur(
  duzMetin: string,
  anahtar: Uint8Array,
  kdf: KdfParametreleri,
  simdi: Date = new Date()
): Promise<string> {
  const { nonce, veri } = ESKI_KUTU_VAR ? eskiZarfla(duzMetin, anahtar) : await anahtarlaSifrele(duzMetin, anahtar);
  const zarf: EsitlemeZarfi = {
    bicim: ESITLEME_BICIMI,
    surum: ESITLEME_ZARF_SURUMU,
    yedekSurumu: YEDEK_SURUMU,
    kdf,
    nonce,
    veri,
    olusturulma: simdi.toISOString(),
  };
  return JSON.stringify(zarf);
}

/** Zarfı anahtarla açar; yanlış anahtar / kurcalanmış veri → `null`. */
export async function zarfiAc(zarf: EsitlemeZarfi, anahtar: Uint8Array): Promise<string | null> {
  return ESKI_KUTU_VAR ? eskiKutuAc(anahtar, zarf.nonce, zarf.veri) : anahtarlaCoz(zarf.nonce, zarf.veri, anahtar);
}
