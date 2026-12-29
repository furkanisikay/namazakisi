/** Günün ayeti görsellerinin ortak yardımcıları: Arapça yazı tipi ve yakalayıp paylaşma. */
import { type ViewInstance } from 'react-native';
import { useFonts } from 'expo-font';

/** Paketteki Arapça yazı tipi (OFL 1.1, `assets/fonts/OFL.txt`). */
export const ARAPCA_YAZI_TIPI = 'AmiriQuran';

/** Yazı tipi yüklendiyse adı, yüklenmediyse `undefined` (sistem yazı tipine düşer). */
export function useArapcaYaziTipi(): string | undefined {
  const [yuklendi] = useFonts({ [ARAPCA_YAZI_TIPI]: require('../../../../assets/fonts/AmiriQuran-Regular.ttf') });
  return yuklendi ? ARAPCA_YAZI_TIPI : undefined;
}

/** Görseli PNG olarak yakalar ve paylaşım menüsünü açar; açılamazsa `false`. */
export async function ayetGorseliniPaylas(gorunum: ViewInstance | null, baslik: string): Promise<boolean> {
  if (!gorunum) return false;
  const { captureRef } = require('react-native-view-shot') as typeof import('react-native-view-shot');
  const Sharing = require('expo-sharing') as typeof import('expo-sharing');
  if (!(await Sharing.isAvailableAsync())) return false;
  // Boyut verilmez: cihazın piksel yoğunluğunda yakalanır.
  const uri = await captureRef(gorunum, { format: 'png', quality: 1, result: 'tmpfile' });
  await Sharing.shareAsync(uri, { mimeType: 'image/png', dialogTitle: baslik, UTI: 'public.png' });
  return true;
}
