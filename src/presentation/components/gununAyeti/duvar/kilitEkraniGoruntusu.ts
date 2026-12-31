/**
 * Kilit ekranı görüntüsü (saat alanı ölçümü): sistem fotoğraf seçicisi (izin İSTEMEZ). Görüntü
 * KOPYALANMAZ ve SAKLANMAZ: yalnız native ölçüm okur; seçicinin uygulama önbelleğine koyduğu
 * geçici kopya ölçümden sonra silinir. Native modüller tembel `require` ile yüklenir.
 */
import { seciciKopyasiniSil } from './duvarFotografi';

/** Görüntü seçtirir; vazgeçilirse `null`. */
export async function kilitEkraniGoruntusuSec(): Promise<string | null> {
  const Secici = require('expo-image-picker') as typeof import('expo-image-picker');
  const sonuc = await Secici.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 1, allowsEditing: false, exif: false });
  const varlik = sonuc.canceled ? null : sonuc.assets?.[0];
  return varlik?.uri ?? null;
}

export { seciciKopyasiniSil as kilitEkraniGoruntusunuBirak };
