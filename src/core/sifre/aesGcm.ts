/**
 * AES-256-GCM (Android ve jest): `@noble/ciphers`.
 *
 * iPhone'da Metro bunun yerine `aesGcm.ios.ts`'i seçer: orada yalnız Apple'ın CryptoKit'i
 * çalışır (App Store şifreleme beyanı, `docs/ajan/veri-guvenligi.md`). İkisi bayt bayt aynı
 * çıktıyı verir; nöbetçi `sifrePariteleri.test.ts`.
 */
import { gcm } from '@noble/ciphers/aes';

/** Şifreli metin || 16 bayt etiket. */
export async function aesSifrele(anahtar: Uint8Array, iv: Uint8Array, duz: Uint8Array, aad?: Uint8Array): Promise<Uint8Array> {
  return gcm(anahtar, iv, aad).encrypt(duz);
}

/** @throws Etiket, AAD ya da anahtar tutmazsa. */
export async function aesCoz(anahtar: Uint8Array, iv: Uint8Array, sifreli: Uint8Array, aad?: Uint8Array): Promise<Uint8Array> {
  return gcm(anahtar, iv, aad).decrypt(sifreli);
}
