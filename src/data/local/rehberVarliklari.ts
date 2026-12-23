/** 3B namaz rehberinin dosyaları: uygulamanın içinden gelir, WebView onları `file://` ile açar. */
import { Asset } from 'expo-asset';

export type RehberVarliklari = { sayfa: string; veri: { oda: string; erkek: string; kadin: string } };

export async function rehberVarliklariniAl(): Promise<RehberVarliklari> {
  const [sayfa, oda, erkek, kadin] = await Promise.all(
    [
      require('../../../assets/rehber/sayfa.html'),
      require('../../../assets/rehber/oda.bin'),
      require('../../../assets/rehber/erkek.bin'),
      require('../../../assets/rehber/kadin.bin'),
    ].map(async (modul: number) => {
      const varlik = await Asset.fromModule(modul).downloadAsync();
      return varlik.localUri ?? varlik.uri;
    })
  );
  return { sayfa, veri: { oda, erkek, kadin } };
}
