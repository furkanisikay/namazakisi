/** Ana ekran kutuları, hızlı ayarlardaki "Kıldım" ve ekran koruyucuyu uygulamadan ekleme, yalnız Android. */
import { NativeModules, Platform } from 'react-native';
import { Logger } from '../../core/utils/Logger';

interface KutuKoprusu {
  widgetSabitlemeDestekleniyorMu?(): Promise<boolean>;
  widgetEkliMi?(): Promise<boolean | null>;
  namazWidgetiniSabitle?(): Promise<boolean>;
  kutuSabitle?(ad: KutuAdi): Promise<boolean>;
  kutuOnizlemesi?(ad: KutuAdi): Promise<string | null>;
  hizliAyarDurumu?(): Promise<HizliAyarDurumu>;
  hizliAyaraEkle?(): Promise<boolean>;
  ekranKoruyucuAyariniAc?(): Promise<boolean>;
}
/** "Ana ekranınıza ekleyin" kartındaki kutular (native `WidgetVeriModulu.kartKutulari`). */
export type KutuAdi = 'genis' | 'kucuk' | 'ayet';
export type HizliAyarDurumu = 'ekli' | 'eklenebilir' | 'yok';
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

/** Başlatıcı uygulamadan kutu eklemeyi destekliyor mu? */
export async function kutuKartiGosterilsinMi(): Promise<boolean> {
  const k = kopru();
  return !!k?.kutuSabitle && (await k.widgetSabitlemeDestekleniyorMu?.()) === true;
}

/** Kutunun bugünkü hâlinin resmi; çizilemezse `null`. */
export const kutuOnizlemesi = async (ad: KutuAdi): Promise<string | null> => (await kopru()?.kutuOnizlemesi?.(ad)) ?? null;

/** Telefonun "ana ekrana eklensin mi" penceresini açar; açılamazsa `false`. */
export const kutuEkle = async (ad: KutuAdi): Promise<boolean> => (await kopru()?.kutuSabitle?.(ad)) === true;

export const hizliAyarDurumu = async (): Promise<HizliAyarDurumu> => (await kopru()?.hizliAyarDurumu?.()) ?? 'yok';

/** Telefonun "hızlı ayarlara eklensin mi" penceresi; eklendiyse `true`. */
export const hizliAyaraEkle = async (): Promise<boolean> => (await kopru()?.hizliAyaraEkle?.()) === true;

/** Sistemin ekran koruyucu listesini açar; o sayfa yoksa ekran ayarlarını. */
export const ekranKoruyucuAyariniAc = async (): Promise<boolean> => (await kopru()?.ekranKoruyucuAyariniAc?.()) === true;
