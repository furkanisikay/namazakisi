/** Ana ekran kutusunu ("Kıldım" düğmeli geniş widget) uygulamadan ekleme, yalnız Android. */
import { NativeModules, Platform } from 'react-native';
import { Logger } from '../../core/utils/Logger';

interface KutuKoprusu {
  widgetSabitlemeDestekleniyorMu?(): Promise<boolean>;
  widgetEkliMi?(): Promise<boolean | null>;
  namazWidgetiniSabitle?(): Promise<boolean>;
}
const kopru = (): KutuKoprusu | undefined => (Platform.OS === 'android' ? (NativeModules.WidgetVeri as KutuKoprusu | undefined) : undefined);

/** Başlatıcı destekliyor ve ana ekranda henüz kutu yok. */
export async function namazKutusuEklenebilirMi(): Promise<boolean> {
  const k = kopru();
  if (!k?.namazWidgetiniSabitle) return false;
  return (await k.widgetSabitlemeDestekleniyorMu?.()) === true && (await k.widgetEkliMi?.()) === false;
}

/** Başlatıcının "ana ekrana ekle" penceresini açar; açılamazsa `false`. */
export async function namazKutusunuEkle(): Promise<boolean> {
  try {
    return (await kopru()?.namazWidgetiniSabitle?.()) === true;
  } catch (e) {
    Logger.warn('NamazKutusu', 'Kutu eklenemedi', e);
    return false;
  }
}
