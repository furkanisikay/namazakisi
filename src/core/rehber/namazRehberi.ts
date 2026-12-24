/**
 * 3B namaz rehberi: ayar araması kaydı ve sayfa sözleşmesi. Metinler sözlükte (`rehber`).
 * Ayrıntı: docs/ajan/namaz-rehberi.md
 */

/** Sayfanın saklattığı tercihler (WebView'in kendi deposu Android'de kapalı). */
export type RehberTercihi = { cins?: string; isaretler?: Record<string, boolean>; ipucu?: boolean };

/** Sayfadan gelen mesajlar; sözleşme `scripts/rehber/kaynak/uygulama.js` ile ortaktır. */
export type RehberMesaji =
  | { tur: 'acildi' | 'sus' | 'kaynak' }
  | { tur: 'hazir'; sureler: number[] }
  | { tur: 'sakla'; anahtar: keyof RehberTercihi; deger: unknown }
  | { tur: 'soyle'; no: number; metin: string; yavas: boolean }
  | { tur: 'oyna' | 'bilgi'; acik: boolean };
