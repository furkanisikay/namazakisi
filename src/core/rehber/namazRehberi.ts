/**
 * 3B namaz rehberi — yalnız arayüz Türkçeyken görünür: dinî metinler Türkçedir ve sayfa
 * varlığının içindedir (`assets/rehber/sayfa.html`). Bu yüzden adları da 78 dilin sözlüğünde
 * değil burada durur; rehber çevrilince sözlüğe taşınır. Ayrıntı: docs/ajan/namaz-rehberi.md
 */
import type { AyarIndeksKaydi } from '../ayarlar/aramaIndeksi';
import type { DilKodu } from '../dil/diller';

export const NAMAZ_REHBERI_BASLIK = 'Namaz rehberi';
export const NAMAZ_REHBERI_OZET = 'İki rekâtı üç boyutlu figürle adım adım izleyin'; // dil-haric: yalnız Türkçede görünür

export const namazRehberiVarMi = (dil: DilKodu): boolean => dil === 'tr';

export const NAMAZ_REHBERI_ARAMA_KAYDI: AyarIndeksKaydi = {
  id: 'sayfa-namaz-rehberi',
  baslik: NAMAZ_REHBERI_BASLIK,
  anahtarKelimeler: 'namaz nasıl kılınır, kılınış, 3b, üç boyutlu, kıyam, rükû, secde, tahiyyat, öğren'.split(', '), // dil-haric: yalnız Türkçede görünür
  sayfa: 'NamazRehberi',
  grup: 'Namaz',
};

/** Sayfanın saklattığı tercihler (WebView'in kendi deposu Android'de kapalı). */
export type RehberTercihi = { cins?: string; isaretler?: Record<string, boolean>; ipucu?: boolean };

/** Sayfadan gelen mesajlar; sözleşme `scripts/rehber/kaynak/uygulama.js` ile ortaktır. */
export type RehberMesaji =
  | { tur: 'acildi' | 'sus' | 'kaynak' }
  | { tur: 'hazir'; sureler: number[] }
  | { tur: 'sakla'; anahtar: keyof RehberTercihi; deger: unknown }
  | { tur: 'soyle'; no: number; metin: string; yavas: boolean }
  | { tur: 'oyna' | 'bilgi'; acik: boolean };
