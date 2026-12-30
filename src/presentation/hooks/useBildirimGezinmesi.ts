/**
 * Dokunulan bildirimden Ayarlar yığınındaki sayfaya gezinme: sahur bildirimindeki "Nasıl kılınır" 3B
 * rehberi teheccüdde, hutbesi inmiş cumanın hatırlatması ve haftanın sorusu hutbeyi açar.
 * Soğuk açılışta yanıt gezinme hazır olunca (`onReady`), uygulama açıkken dinleyiciden işlenir.
 */
import { useCallback, useEffect } from 'react';
import * as Notifications from 'expo-notifications';
import type { NavigationContainerRefWithCurrent } from '@react-navigation/native';
import { BILDIRIM_SABITLERI } from '../../core/constants/UygulamaSabitleri';
import type { RootStackParamList } from '../../navigation/AppNavigator';

/** Aynı yanıt süreç boyunca bir kez gezdirir (son yanıt işletim sisteminde kalıcıdır). */
let sonIslenen: string | null = null;

const HUTBE_TIPLERI: readonly unknown[] = ['cuma_hatirlatma', 'hutbe_soru'];

function hedef(yanit: Notifications.NotificationResponse) {
  if (yanit.actionIdentifier === BILDIRIM_SABITLERI.AKSIYONLAR.NASIL_KILINIR) return { screen: 'NamazRehberi', params: { namaz: 'teheccud' } } as const;
  const veri = yanit.notification.request.content.data;
  if (yanit.actionIdentifier === Notifications.DEFAULT_ACTION_IDENTIFIER && HUTBE_TIPLERI.includes(veri?.tip) && typeof veri?.tarih === 'string') {
    return { screen: 'CumaHutbesi', params: { tarih: veri.tarih } } as const;
  }
  return null;
}

export function useBildirimGezinmesi(
  etkin: boolean,
  navRef: NavigationContainerRefWithCurrent<RootStackParamList>
): () => void {
  const ac = useCallback(
    (yanit: Notifications.NotificationResponse | null) => {
      const nereye = yanit && hedef(yanit);
      if (!nereye) return;
      const kimlik = `${yanit.notification.request.identifier}_${yanit.notification.date}`;
      if (!etkin || !navRef.isReady() || kimlik === sonIslenen) return;
      sonIslenen = kimlik;
      navRef.navigate('MainTabs', { screen: 'Ayarlar', params: { ...nereye, initial: false } });
    },
    [etkin, navRef]
  );
  const sonYanit = useCallback(() => ac(Notifications.getLastNotificationResponse()), [ac]);

  useEffect(() => {
    if (!etkin) return;
    sonYanit();
    const abonelik = Notifications.addNotificationResponseReceivedListener(ac);
    return () => abonelik.remove();
  }, [etkin, ac, sonYanit]);

  return sonYanit;
}
