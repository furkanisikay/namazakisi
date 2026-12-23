/** Namaz rehberinin sesli anlatımı: cihazın Türkçe sesi, medya sesinden; söz bitince çözülür. */
import { Platform } from 'react-native';
import * as Android from '../../../modules/expo-countdown-notification/src';
import * as Ios from '../../../modules/expo-muhafiz-anons/src';

const kopru = () => (Platform.OS === 'ios' ? Ios : Android);

export const rehberAnlat = (metin: string, yavas: boolean) => kopru().rehberAnlat(metin, yavas);
export const rehberSus = () => kopru().rehberSus();
