import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { BILDIRIM_SABITLERI } from '../../core/constants/UygulamaSabitleri';
import { metin } from '../../core/dil/aktifDil';

/** Android'de sessizlik kanaldan gelir: LOW önem ses ve titreşim üretmez, ekrana düşmez. İdempotent. */
export async function sessizKanaliKur(): Promise<void> {
  if (Platform.OS !== 'android') return;
  await Notifications.setNotificationChannelAsync(BILDIRIM_SABITLERI.KANALLAR.SESSIZ_SORU, {
    name: metin().genel.ekranlar.Hatirlatmalar,
    importance: Notifications.AndroidImportance.LOW,
    enableVibrate: false,
    sound: null,
  });
}
