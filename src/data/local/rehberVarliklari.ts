/** 3B namaz rehberinin dosyaları: uygulamanın içinden gelir, WebView onları `file://` ile açar. */
import { Platform } from 'react-native';
import { Asset } from 'expo-asset';
import { aktifDil } from '../../core/dil/aktifDil';

/** `yazi`: sistemde yazı tipi olmayan dilin dosyası (iPhone'da N'Ko, `MetinKapisi > NKO_AILESI`). */
export type RehberVarliklari = { sayfa: string; yazi?: string; veri: { oda: string; erkek: string; kadin: string } };

export async function rehberVarliklariniAl(): Promise<RehberVarliklari> {
  const yaziGerek = Platform.OS === 'ios' && aktifDil() === 'nqo';
  const [sayfa, oda, erkek, kadin, yazi] = await Promise.all(
    [
      require('../../../assets/rehber/sayfa.html'),
      require('../../../assets/rehber/oda.bin'),
      require('../../../assets/rehber/erkek.bin'),
      require('../../../assets/rehber/kadin.bin'),
      ...(yaziGerek ? [require('../../../assets/fonts/NotoSansNKo-Regular.ttf')] : []),
    ].map(async (modul: number) => {
      const varlik = await Asset.fromModule(modul).downloadAsync();
      return varlik.localUri ?? varlik.uri;
    })
  );
  return { sayfa, yazi, veri: { oda, erkek, kadin } };
}
