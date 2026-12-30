import type { TextStyle } from 'react-native';

/** Hutbenin kendi metni Türkçe ya da İngilizcedir: arayüz sağdan sola olsa da soldan sağa akar. */
export const hutbeYazisi = (yaziTipi?: string): TextStyle => ({ fontFamily: yaziTipi, writingDirection: 'ltr' });
