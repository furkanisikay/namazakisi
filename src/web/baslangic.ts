/** Yalnız tarayıcıda, uygulama çizilmeden önce çalışır (`index.ts`). */
import { Linking } from 'react-native';
import { metin } from '../core/dil/aktifDil';
import { kisaBildirimGoster } from '../presentation/components/common/KisaBildirim';

// Tarayıcı, izin ayarını sayfaya açtırmaz: "Ayarları açın" düğmeleri nereye basılacağını söyler.
Linking.openSettings = async () => kisaBildirimGoster(metin().genel.tarayici.izin, true);
