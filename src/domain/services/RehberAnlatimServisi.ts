/** Namaz rehberinin sesli anlatımı: cihazın arayüz dilindeki sesi (dili `DilServisi` native'e yazar), medya sesinden; söz bitince çözülür. */
import { Platform } from 'react-native';
import * as Android from '../../../modules/expo-countdown-notification/src';
import * as Ios from '../../../modules/expo-muhafiz-anons/src';
import { icerikSesiniKoru } from '../../core/feedback/sesKipi';

const kopru = () => (Platform.OS === 'ios' ? Ios : Android);

export const rehberAnlat = async (metin: string, yavas: boolean) => {
  let suruyor = true;
  icerikSesiniKoru(() => suruyor);
  try {
    return await kopru().rehberAnlat(metin, yavas);
  } finally {
    suruyor = false;
  }
};
export const rehberSus = () => kopru().rehberSus();
export const kulaklikVarMi = () => kopru().kulaklikVarMi();
