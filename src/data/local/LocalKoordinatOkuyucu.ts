/**
 * Konumun HAM depodan, store'suz okunmasi (headless baglamda hesaplayici bostur).
 *
 * Konum anahtari birincil, eski kayitlar icin muhafiz blob'u yedek. `ArkaplanGorevServisi.
 * arkaplandaKoordinatOku`'nun IKIZI: o modulu import etmek native kopru grafigini (gorev
 * yoneticisi, muhafiz) her cagirana cekerdi. Kural degisirse ikisini birlikte degistir.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { DEPOLAMA_ANAHTARLARI } from '../../core/constants/UygulamaSabitleri';
import { koordinatGecerliMi, type NafileKoordinat } from '../../core/nafile/gunVakitleri';

export async function hamKoordinatOku(): Promise<NafileKoordinat | null> {
  for (const anahtar of [DEPOLAMA_ANAHTARLARI.KONUM_AYARLARI, DEPOLAMA_ANAHTARLARI.MUHAFIZ_AYARLARI]) {
    try {
      const ham = await AsyncStorage.getItem(anahtar);
      if (!ham) continue;
      const k = (JSON.parse(ham) as { koordinatlar?: NafileKoordinat } | null)?.koordinatlar;
      if (koordinatGecerliMi(k)) return k;
    } catch {
      // bozuk kayit: siradaki kaynaga gec
    }
  }
  return null;
}
