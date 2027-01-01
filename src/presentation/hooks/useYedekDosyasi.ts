/**
 * Dosya yöneticisinden ya da mesajdan dokunulan yedek dosyasını geri yükleme ekranında açar.
 * Android `content://`, iPhone `file://` adresi verir. Kurulum sürerken dosya bekletilir,
 * ana ekran gelince açılır; kurulum atlanmaz.
 */
import { useCallback, useEffect, useRef } from 'react';
import { Linking, Platform } from 'react-native';
import type { NavigationContainerRefWithCurrent } from '@react-navigation/native';
import type { RootStackParamList } from '../../navigation/AppNavigator';

export const yedekDosyasiMi = (url: string | null | undefined): url is string =>
  !!url && url.startsWith(Platform.OS === 'ios' ? 'file://' : 'content://');

/** `getInitialURL` süreç boyunca aynı adresi döndürür; dosya bir kez açılır. */
let acilisIslendi = false;

export function useYedekDosyasi(navRef: NavigationContainerRefWithCurrent<RootStackParamList>): () => void {
  const bekleyen = useRef<string | null>(null);

  const ac = useCallback(() => {
    const uri = bekleyen.current;
    if (!uri || !navRef.isReady() || navRef.getRootState()?.routes.at(-1)?.name !== 'MainTabs') return;
    bekleyen.current = null;
    navRef.navigate('MainTabs', {
      screen: 'Ayarlar',
      params: { screen: 'IceAktarmaSihirbazi', params: { uri, an: Date.now() }, initial: false },
    });
  }, [navRef]);

  useEffect(() => {
    const al = (url: string | null | undefined) => {
      if (!yedekDosyasiMi(url)) return;
      bekleyen.current = url;
      ac();
    };
    if (!acilisIslendi) {
      acilisIslendi = true;
      Linking.getInitialURL()
        .then(al)
        .catch(() => undefined);
    }
    const abonelik = Linking.addEventListener('url', ({ url }) => al(url));
    return () => abonelik.remove();
  }, [ac]);

  return ac;
}
