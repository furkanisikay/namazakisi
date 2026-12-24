/** 3B namaz rehberinin dosyaları: uygulamanın içinden gelir, WebView onları `file://` ile açar. */
import { Platform } from 'react-native';
import { Asset } from 'expo-asset';
import { aktifDil } from '../../core/dil/aktifDil';

/** `yazi`: uygulamanın kendi yazı tipiyle çizilen dilin dosyaları, normal ve kalın (`MetinKapisi`: Urduca Nestalik, iPhone'da N'Ko). */
export type RehberVarliklari = { sayfa: string; yazi: string[]; veri: { oda: string; erkek: string; kadin: string } };

export async function rehberVarliklariniAl(): Promise<RehberVarliklari> {
  const dil = aktifDil();
  const yazilar =
    dil === 'ur'
      ? [require('../../../assets/fonts/NotoNastaliqUrdu-Regular.ttf'), require('../../../assets/fonts/NotoNastaliqUrdu-Bold.ttf')]
      : dil === 'nqo' && Platform.OS === 'ios'
        ? [require('../../../assets/fonts/NotoSansNKo-Regular.ttf')]
        : [];
  const [sayfa, oda, erkek, kadin, ...yazi] = await Promise.all(
    [
      require('../../../assets/rehber/sayfa.html'),
      require('../../../assets/rehber/oda.bin'),
      require('../../../assets/rehber/erkek.bin'),
      require('../../../assets/rehber/kadin.bin'),
      ...yazilar,
    ].map(async (modul: number) => {
      const varlik = await Asset.fromModule(modul).downloadAsync();
      return varlik.localUri ?? varlik.uri;
    })
  );
  return { sayfa, yazi, veri: { oda, erkek, kadin } };
}
