/** iPhone'da eski kutu yoktur (gerekçe: `eskiKutu.ts`). Çağıran önce `ESKI_KUTU_VAR`'a bakar. */
export const ESKI_KUTU_VAR: boolean = false;
export const ESKI_NONCE_UZUNLUGU = 24;

export function eskiKutuYaz(): string {
  throw new Error('eski kutu iPhone\'da yok');
}

export function eskiKutuAc(): null {
  return null;
}
