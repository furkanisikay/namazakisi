/**
 * XSalsa20-Poly1305 kutusu (tweetnacl `secretbox`), yalnız Android ve jest.
 *
 * Eski yedek dosyalarını ve Drive eşitleme zarfını okur/yazar. iPhone karşılığı
 * (`eskiKutu.ios.ts`) yoktur: CryptoKit'te XSalsa20 bulunmaz, uygulamaya gömülü şifreleme
 * ise App Store'da Fransız beyan belgesi ister.
 */
import nacl from 'tweetnacl';
import naclUtil from 'tweetnacl-util';

/** Bu platform eski kutuyu açabilir mi? */
export const ESKI_KUTU_VAR: boolean = true;
export const ESKI_NONCE_UZUNLUGU = 24;

export function eskiKutuYaz(anahtar: Uint8Array, nonce: Uint8Array, duz: string): string {
  return naclUtil.encodeBase64(nacl.secretbox(naclUtil.decodeUTF8(duz), nonce, anahtar));
}

/** Açılamazsa `null`; ASLA fırlatmaz. */
export function eskiKutuAc(anahtar: Uint8Array, nonceB64: string, veriB64: string): string | null {
  try {
    const duz = nacl.secretbox.open(naclUtil.decodeBase64(veriB64), naclUtil.decodeBase64(nonceB64), anahtar);
    return duz ? naclUtil.encodeUTF8(duz) : null;
  } catch {
    return null;
  }
}
