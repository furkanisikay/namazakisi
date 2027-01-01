/** Paroladan 32 bayt anahtar (iPhone): Apple CommonCrypto PBKDF2-HMAC-SHA256. Sözleşme: `paroladanAnahtar.ts`. */
import naclUtil from 'tweetnacl-util';
import { icloudAnahtarTuret } from '../../../modules/expo-icloud-esitleme/src';
import type { KdfParametreleri } from '../esitleme/anahtarTuretme';

export const KDF_ADI: KdfParametreleri['ad'] = 'pbkdf2';

export async function paroladanAnahtar(parola: Uint8Array, tuz: Uint8Array, kdf: KdfParametreleri): Promise<Uint8Array> {
  if (kdf.ad !== 'pbkdf2') throw new Error('bu platformda desteklenmeyen türetme');
  return naclUtil.decodeBase64(await icloudAnahtarTuret(naclUtil.encodeBase64(parola), naclUtil.encodeBase64(tuz), kdf.tur));
}
