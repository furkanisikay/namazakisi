/** Koçun öneri bildirimine dokununca penceresi açılır (soğuk açılış dahil). */
import { useEffect, useState } from 'react';
import * as Notifications from 'expo-notifications';
import type { KocPenceresiOnerisi } from '../components/koc/KocPenceresi';
import { KOC_ONERI_TIPI } from '../../domain/services/KocOneriServisi';

/** Son yanıt işletim sisteminde kalıcıdır: aynı dokunuş süreçte bir kez, eskisi hiç açılmaz. */
let sonIslenen: string | null = null;
const PENCERELI: ReadonlySet<string> = new Set<KocPenceresiOnerisi['id']>([
  'bayramSonrasi',
  'sabahAlarmi',
  'gunKisaliyor',
  'hafifDuzey',
  'sesliOkuma',
  'erkenHatirlatma',
  'erkenYatsi',
  'kusluk',
]);
const GECERLILIK_MS = 12 * 60 * 60 * 1000;

export function useKocOnerisiIstegi(etkin: boolean): { oneri: KocPenceresiOnerisi | null; kapat: () => void } {
  const [oneri, setOneri] = useState<KocPenceresiOnerisi | null>(null);
  useEffect(() => {
    if (!etkin) return;
    const ac = (yanit: Notifications.NotificationResponse | null) => {
      const veri = yanit?.notification.request.content.data;
      if (!yanit || veri?.tip !== KOC_ONERI_TIPI || !PENCERELI.has(veri.oneri as string)) return;
      const { date } = yanit.notification;
      const an = date < 1e11 ? date * 1000 : date;
      const kimlik = String(an);
      if (kimlik === sonIslenen || Date.now() - an > GECERLILIK_MS) return;
      sonIslenen = kimlik;
      setOneri({ id: veri.oneri, vakit: veri.vakit ?? 'imsak', ek: veri.ek } as KocPenceresiOnerisi);
    };
    ac(Notifications.getLastNotificationResponse());
    const abonelik = Notifications.addNotificationResponseReceivedListener(ac);
    return () => abonelik.remove();
  }, [etkin]);
  return { oneri, kapat: () => setOneri(null) };
}
