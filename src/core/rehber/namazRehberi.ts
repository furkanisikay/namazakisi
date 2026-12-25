/**
 * 3B namaz rehberi: ayar araması kaydı ve sayfa sözleşmesi. Metinler sözlükte (`rehber`).
 * Ayrıntı: docs/ajan/namaz-rehberi.md
 */
import type { NamazId } from './namazlar';

/** Rehberin açılacağı yer: bir namaz ya da konu ("nasıl kılıyorsunuz", "yanıldınız mı"). Tanınmayan değerde sıradaki namazla açılır. */
export type RehberHedefi = { namaz?: NamazId; konu?: 'kilinis' | 'yanilma' };

/** Sayfanın saklattığı tercihler (WebView'in kendi deposu Android'de kapalı). */
export type RehberTercihi = {
  cins?: string;
  isaretler?: Record<string, boolean>;
  ipucu?: boolean;
  gorunum?: Record<string, boolean>;
  imam?: boolean;
  sureler?: Record<string, string>;
  tesbihat?: string;
};

/** Sayfadan gelen mesajlar; sözleşme `scripts/rehber/kaynak/uygulama.js` ile ortaktır. */
export type RehberMesaji =
  | { tur: 'acildi' | 'sus' | 'kaynak' }
  | { tur: 'hazir'; sureler: number[] }
  | { tur: 'sakla'; anahtar: keyof RehberTercihi; deger: unknown }
  /** `kulaklik`: ses yalnız kulaklıktan verilsin; takılı değilse çalınmaz, sayfaya 'kulaklik-yok' döner. */
  | { tur: 'soyle'; no: number; metin: string; yavas: boolean; kulaklik?: boolean }
  | { tur: 'cal'; no: number; ses: string; kulaklik?: boolean }
  | { tur: 'hazirla'; ayetler: string[] }
  | { tur: 'titre'; son: boolean }
  | { tur: 'oyna' | 'bilgi'; acik: boolean };
