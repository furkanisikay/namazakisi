import { Platform } from 'react-native';

/**
 * iPhone'da saat ve pil rengini en üstteki gezinme ekranı belirler, RN `StatusBar` oraya ulaşmaz;
 * rengi ekran seçeneği verir. Android'de `StatusBar` yeterlidir.
 */
export const iosDurumCubugu = (acikYazi: boolean) =>
  Platform.OS === 'ios' ? { statusBarStyle: acikYazi ? ('light' as const) : ('dark' as const) } : {};
