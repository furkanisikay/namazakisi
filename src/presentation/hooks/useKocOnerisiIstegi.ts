/** Koçun öneri bildirimine dokununca penceresi açılır (soğuk açılış dahil). */
import { useEffect, useState } from 'react';
import * as Notifications from 'expo-notifications';
import { KOC_ONERI_TIPI } from '../../domain/services/KocOneriServisi';

/** Son yanıt işletim sisteminde kalıcıdır: aynı dokunuş süreçte bir kez, eskisi hiç açılmaz. */
let sonIslenen: string | null = null;
const GECERLILIK_MS = 12 * 60 * 60 * 1000;

export function useKocOnerisiIstegi(etkin: boolean): { acik: boolean; kapat: () => void } {
  const [acik, setAcik] = useState(false);
  useEffect(() => {
    if (!etkin) return;
    const ac = (yanit: Notifications.NotificationResponse | null) => {
      if (yanit?.notification.request.content.data?.tip !== KOC_ONERI_TIPI) return;
      const { date } = yanit.notification;
      const an = date < 1e11 ? date * 1000 : date;
      const kimlik = String(an);
      if (kimlik === sonIslenen || Date.now() - an > GECERLILIK_MS) return;
      sonIslenen = kimlik;
      setAcik(true);
    };
    ac(Notifications.getLastNotificationResponse());
    const abonelik = Notifications.addNotificationResponseReceivedListener(ac);
    return () => abonelik.remove();
  }, [etkin]);
  return { acik, kapat: () => setAcik(false) };
}
