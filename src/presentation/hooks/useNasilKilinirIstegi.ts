/**
 * Sahur bildirimindeki "Nasıl kılınır" 3B rehberi teheccüdde, iPhone'daki rekât sayma
 * hatırlatması sayma sayfasını açar.
 * Soğuk açılışta yanıt gezinme hazır olunca (`onReady`), uygulama açıkken dinleyiciden işlenir.
 */
import { useCallback, useEffect } from 'react';
import * as Notifications from 'expo-notifications';
import type { NavigationContainerRefWithCurrent } from '@react-navigation/native';
import { msYap } from '../../core/kildim/kildimIzi';
import { REKAT_BILDIRIM_TIPI } from '../../core/rekat/rekatPlani';
import { BILDIRIM_SABITLERI } from '../../core/constants/UygulamaSabitleri';
import type { RootStackParamList } from '../../navigation/AppNavigator';

export function rekatSaymayiAc(navRef: NavigationContainerRefWithCurrent<RootStackParamList>): void {
  navRef.navigate('MainTabs', {
    screen: 'Ayarlar',
    params: { screen: 'RekatAyarlari', params: { basla: true }, initial: false },
  });
}

/** Aynı yanıt süreç boyunca bir kez gezdirir (son yanıt işletim sisteminde kalıcıdır). */
let sonIslenen: string | null = null;

export function useNasilKilinirIstegi(
  etkin: boolean,
  navRef: NavigationContainerRefWithCurrent<RootStackParamList>
): () => void {
  const ac = useCallback(
    (yanit: Notifications.NotificationResponse | null) => {
      if (!yanit) return;
      const rekat = yanit.notification.request.content?.data?.tip === REKAT_BILDIRIM_TIPI;
      if (!rekat && yanit.actionIdentifier !== BILDIRIM_SABITLERI.AKSIYONLAR.NASIL_KILINIR) return;
      const kimlik = `${yanit.notification.request.identifier}_${yanit.notification.date}`;
      if (!etkin || !navRef.isReady() || kimlik === sonIslenen) return;
      sonIslenen = kimlik;
      // Saatler önceki hatırlatmanın yanıtı işletim sisteminde kalır; sayma kendiliğinden başlamasın.
      if (rekat) {
        if (Date.now() - msYap(yanit.notification.date) < 3_600_000) rekatSaymayiAc(navRef);
        return;
      }
      navRef.navigate('MainTabs', {
        screen: 'Ayarlar',
        params: { screen: 'NamazRehberi', params: { namaz: 'teheccud' }, initial: false },
      });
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
