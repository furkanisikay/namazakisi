import * as React from 'react';
import { ActivityIndicator, Text, TouchableOpacity, type StyleProp, type ViewStyle } from 'react-native';
import FontAwesome5 from '@expo/vector-icons/FontAwesome5';
import { useRenkler } from '../../../core/theme';

interface Props {
  ikon: string;
  etiket: string;
  onPress: () => void;
  ana?: boolean;
  mesgul?: boolean;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

export const HutbeDugmesi: React.FC<Props> = ({ ikon, etiket, onPress, ana = false, mesgul = false, style, testID }) => {
  const renkler = useRenkler();
  const renk = ana ? renkler.birincilMetin : renkler.metin;
  return (
    <TouchableOpacity
      testID={testID}
      onPress={onPress}
      disabled={mesgul}
      activeOpacity={0.8}
      accessibilityRole="button"
      accessibilityLabel={etiket}
      accessibilityState={{ busy: mesgul, disabled: mesgul }}
      style={[
        {
          minHeight: 52,
          paddingHorizontal: 12,
          paddingVertical: 8,
          borderRadius: 16,
          borderWidth: 1,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: ana ? renkler.birincilKoyu : renkler.kartArkaplan,
          borderColor: ana ? 'transparent' : renkler.sinir,
        },
        style,
      ]}
    >
      {mesgul ? <ActivityIndicator size="small" color={renk} /> : <FontAwesome5 name={ikon} size={16} color={renk} solid />}
      <Text style={{ marginStart: 9, flexShrink: 1, fontSize: 16, fontWeight: '700', color: renk }}>{etiket}</Text>
    </TouchableOpacity>
  );
};
