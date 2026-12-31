/**
 * 3B namaz rehberi: ayar araması kaydı ve sayfa sözleşmesi. Metinler sözlükte (`rehber`).
 * Ayrıntı: docs/ajan/namaz-rehberi.md
 */
import type { NamazId } from './namazlar';

/** Rehberin açılacağı yer: bir namaz ya da konu ("nasıl kılıyorsunuz", "yanıldınız mı"). Tanınmayan değerde sıradaki namazla açılır. */
export type RehberHedefi = { namaz?: NamazId; konu?: 'kilinis' | 'yanilma' };

/** Ekranda geçmeyen ama aranan adlar (arama harfleri zaten katlar); sonradan katılanın adı her dilde aynı köktendir. */
export const SONRADAN_ARANANLAR = 'mesbuk, masbuq, masbuk, مسبوق, imama uyma, gec kaldim, gec yetistim';

/** Tesbihat türleri iki sırayla da aranır: "büyük tesbihat", "tesbihat büyük". */
export const tesbihatArananlar = (ad: string, turler: Record<string, string>): string =>
  Object.values(turler).flatMap((t) => [`${t} ${ad}`, `${ad} ${t}`]).join(', ');

/** Sayfanın saklattığı tercihler (WebView'in kendi deposu Android'de kapalı). */
export type RehberTercihi = {
  cins?: string;
  isaretler?: Record<string, boolean>;
  ipucu?: boolean;
  /** Duruş resimlerinin kaydırıldığı bir kez söylendi. */
  film?: boolean;
  gorunum?: Record<string, boolean>;
  sureler?: Record<string, string>;
  tesbihat?: string;
  /** 33'lük zikir neyle sayılır. */
  sayma?: string;
  sesli?: boolean;
  /** Yazı boyu: '1' (olağan), '2', '3'. */
  boy?: string;
};

/** Kalınan yer: ekrandan çıkıp kısa sürede dönen kişi baştan başlamaz. Yalnız bellekte durur (imama uyma seçimi saklanmaz). */
export type RehberYeri = { namaz: NamazId; sira: number; no: number; tur: number; imam: boolean; yetisme: number };

/** Sayfadan gelen mesajlar; sözleşme `scripts/rehber/kaynak/uygulama.js` ile ortaktır. */
export type RehberMesaji =
  | { tur: 'acildi' | 'sus' | 'kaynak' }
  | { tur: 'hazir'; sureler: number[] }
  | { tur: 'sakla'; anahtar: keyof RehberTercihi; deger: unknown }
  /** `kulaklik`: ses yalnız kulaklıktan verilsin; takılı değilse çalınmaz, sayfaya 'kulaklik-yok' döner. */
  | { tur: 'soyle'; no: number; metin: string; yavas: boolean; kulaklik?: boolean }
  | { tur: 'cal'; no: number; ses: string; kulaklik?: boolean }
  | { tur: 'hazirla'; ayetler: string[] }
  | { tur: 'yer'; durus: string; yer: RehberYeri }
  | { tur: 'titre'; son: boolean }
  | { tur: 'oyna' | 'bilgi'; acik: boolean };
