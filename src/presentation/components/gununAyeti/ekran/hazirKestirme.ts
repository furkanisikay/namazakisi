/**
 * iPhone: Kestirmeler'e eklenecek hazır "Ayet" kestirmesi (Günün ayeti görseli → yalnız Kilitli Ekran,
 * önizlemesiz, 07.00 tetiği). iOS imzasız dosyayı almaz; `assets/kestirme/ayet.bin` imzalıdır, içi
 * değiştirilemez (docs/ajan/gunun-ayeti.md).
 */
import { Asset } from 'expo-asset';
import { File, Paths } from 'expo-file-system';

/** Kestirmeler dosya adını kestirmenin adı yapar; ASCII kalır (ü'lü adı `run-shortcut` bulamadı). */
export const KESTIRME_ADI = 'Ayet';

/** Paylaşım sayfasını açar; kişi "Kestirmeler"i seçer. Paylaşım yoksa false. */
export async function hazirKestirmeyiPaylas(): Promise<boolean> {
  const Sharing = require('expo-sharing') as typeof import('expo-sharing');
  if (!(await Sharing.isAvailableAsync())) return false;
  const varlik = Asset.fromModule(require('../../../../../assets/kestirme/ayet.bin'));
  await varlik.downloadAsync();
  const dosya = new File(Paths.cache, `${KESTIRME_ADI}.shortcut`);
  if (dosya.exists) dosya.delete();
  new File(varlik.localUri ?? varlik.uri).copySync(dosya);
  await Sharing.shareAsync(dosya.uri);
  return true;
}
