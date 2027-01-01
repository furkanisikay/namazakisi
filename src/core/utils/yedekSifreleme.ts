/**
 * Yerel yedek dosyaları için şifreleme yardımcıları.
 *
 * Uygulama-yönetimli 32 baytlık sabit anahtar + dosya-başına rastgele iv ile AES-256-GCM
 * (`core/sifre/aesGcm`). Amaç düz-metin dosyanın cihazda açıkta durmaması ve bütünlük
 * kontrolü. Gerçek gizlilik için parola-türevli anahtar gerekir.
 *
 * NOT: ANAHTAR_BAYTLARI bir SIR DEGİLDİR; kaynak kodda herkese açıktır.
 */

import naclUtil from 'tweetnacl-util';
import * as Crypto from 'expo-crypto';
import { aesCoz, aesSifrele } from '../sifre/aesGcm';
import { eskiKutuAc } from '../sifre/eskiKutu';

const IV_UZUNLUGU = 12;

// 32 bayt uygulama anahtarı ("NamazAkisiYedek2026Key!@#$%^&*()")
const ANAHTAR_BAYTLARI = new Uint8Array([
  0x4e, 0x61, 0x6d, 0x61, 0x7a, 0x41, 0x6b, 0x69, 0x73, 0x69, 0x59, 0x65,
  0x64, 0x65, 0x6b, 0x32, 0x30, 0x32, 0x36, 0x4b, 0x65, 0x79, 0x21, 0x40,
  0x23, 0x24, 0x25, 0x5e, 0x26, 0x2a, 0x28, 0x29,
]); // 32 bayt

/** Kriptografik rastgele bayt (CSPRNG). */
export function rastgeleBaytlar(uzunluk: number): Uint8Array {
  return Crypto.getRandomBytes(uzunluk);
}

/** Verilen düz metni VERİLEN anahtarla şifreler (AES-256-GCM, her yazımda yeni iv). */
export async function anahtarlaSifrele(
  metin: string,
  anahtar: Uint8Array
): Promise<{ nonce: string; veri: string }> {
  const iv = rastgeleBaytlar(IV_UZUNLUGU);
  const sifreli = await aesSifrele(anahtar, iv, naclUtil.decodeUTF8(metin));
  return { nonce: naclUtil.encodeBase64(iv), veri: naclUtil.encodeBase64(sifreli) };
}

/**
 * VERİLEN anahtarla şifreyi çözer.
 * @returns Düz metin ya da hata/yanlış anahtar/bütünlük başarısızlığında `null`.
 */
export async function anahtarlaCoz(nonce: string, veri: string, anahtar: Uint8Array): Promise<string | null> {
  try {
    const iv = naclUtil.decodeBase64(nonce);
    if (iv.length !== IV_UZUNLUGU) return null;
    return naclUtil.encodeUTF8(await aesCoz(anahtar, iv, naclUtil.decodeBase64(veri)));
  } catch {
    return null;
  }
}

/** Yedek metnini uygulama anahtarıyla şifreler; `nonce` ve `veri` base64. */
export async function sifrele(metin: string): Promise<{ nonce: string; veri: string }> {
  return anahtarlaSifrele(metin, ANAHTAR_BAYTLARI);
}

/** Yedeği çözer; hata/bütünlük başarısızlığında `null`. */
export async function coz(nonce: string, veri: string): Promise<string | null> {
  return anahtarlaCoz(nonce, veri, ANAHTAR_BAYTLARI);
}

/** Zarf sürümü 1 (XSalsa20) yedeği çözer; iPhone'da her zaman `null` (`core/sifre/eskiKutu`). */
export function eskiYedegiCoz(nonce: string, veri: string): string | null {
  return eskiKutuAc(ANAHTAR_BAYTLARI, nonce, veri);
}

/**
 * Verilen string için SHA-256 kontrol özeti hesaplar (hex).
 */
export async function kontrolHesapla(metin: string): Promise<string> {
  return Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, metin);
}
