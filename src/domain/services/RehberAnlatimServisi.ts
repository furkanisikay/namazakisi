/** Namaz rehberinin sesli anlatımı: cihazın arayüz dilindeki sesi (dili `DilServisi` native'e yazar), medya sesinden; söz bitince çözülür. */
import { Platform } from 'react-native';
import * as Android from '../../../modules/expo-countdown-notification/src';
import * as Ios from '../../../modules/expo-muhafiz-anons/src';

const kopru = () => (Platform.OS === 'ios' ? Ios : Android);

export const rehberAnlat = (metin: string, yavas: boolean) => kopru().rehberAnlat(metin, yavas);
export const rehberSus = () => kopru().rehberSus();
export const kulaklikVarMi = () => kopru().kulaklikVarMi();
