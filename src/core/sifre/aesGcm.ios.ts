/** AES-256-GCM (iPhone): Apple CryptoKit, `expo-crypto` köprüsüyle. Sözleşme: `aesGcm.ts`. */
import { AESEncryptionKey, AESSealedData, aesDecryptAsync, aesEncryptAsync } from 'expo-crypto';

export async function aesSifrele(anahtar: Uint8Array, iv: Uint8Array, duz: Uint8Array, aad?: Uint8Array): Promise<Uint8Array> {
  const k = await AESEncryptionKey.import(anahtar);
  const kapali = await aesEncryptAsync(duz, k, { nonce: { bytes: iv }, additionalData: aad });
  // `ciphertext({ includeTag })` yerine birleşik biçim: iv || şifreli || etiket.
  return (await kapali.combined()).slice(iv.length);
}

export async function aesCoz(anahtar: Uint8Array, iv: Uint8Array, sifreli: Uint8Array, aad?: Uint8Array): Promise<Uint8Array> {
  const k = await AESEncryptionKey.import(anahtar);
  return aesDecryptAsync(AESSealedData.fromParts(iv, sifreli, 16), k, { output: 'bytes', additionalData: aad });
}
