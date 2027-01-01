/** Bağlı Wear OS saatte uygulama yoksa mağaza sayfasını saatte açma (`WearSenkronModulu`), yalnız Android. */
import { NativeModules, Platform } from 'react-native';
import { SAAT_HERKESE_ACIK } from '../../core/constants/yayinDurumu';

interface SaatKoprusu {
  saatteUygulamaEksikMi?(): Promise<boolean>;
  saatteMagazayiAc?(): Promise<boolean>;
}
const kopru = (): SaatKoprusu | undefined => (Platform.OS === 'android' ? (NativeModules.WearSenkron as SaatKoprusu | undefined) : undefined);

/** Saat uygulaması herkese açık değilken daima `false` (deneme grubu dışındakine mağaza boş açılır). */
export const saatteUygulamaEksikMi = async (acik = SAAT_HERKESE_ACIK): Promise<boolean> =>
  acik && (await kopru()?.saatteUygulamaEksikMi?.()) === true;

export const saatteMagazayiAc = async (): Promise<boolean> => (await kopru()?.saatteMagazayiAc?.()) === true;
