/** Paroladan 32 bayt anahtar (Android ve jest): scrypt, `@noble/hashes`. Gerekçe: `anahtarTuretme.ts`. */
import { scryptAsync } from '@noble/hashes/scrypt';
import type { KdfParametreleri } from '../esitleme/anahtarTuretme';

/** Bu platformun yazdığı ve okuduğu türetme. Drive ile iCloud kesişmez, iki platform ortak zarf kullanmaz. */
export const KDF_ADI: KdfParametreleri['ad'] = 'scrypt';

export async function paroladanAnahtar(parola: Uint8Array, tuz: Uint8Array, kdf: KdfParametreleri): Promise<Uint8Array> {
  if (kdf.ad !== 'scrypt') throw new Error('bu platformda desteklenmeyen türetme');
  return scryptAsync(parola, tuz, { N: kdf.N, r: kdf.r, p: kdf.p, dkLen: 32 });
}
