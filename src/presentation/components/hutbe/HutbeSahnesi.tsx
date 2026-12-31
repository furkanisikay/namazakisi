/** Cuma sahnesinin cami görünen parçası (duvar kâğıdındaki resim); başlık üstündeki boş göğe yazılır. */
import * as React from 'react';
import { Animated, Image, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

/** Resim 1080 × 2400; caminin zemini 2075. satırda. */
const ORAN = 2400 / 1080;
const ZEMIN = 2075 / 1080;
/** Kartlar kayarken resim bu kadar geriden gelir; kenarı görünmesin diye resim o kadar geniştir. */
export const SAHNE_KAYMASI = 24;

interface Props {
  genislik: number;
  yukseklik: number;
  kayma?: Animated.AnimatedInterpolation<number>;
  style?: StyleProp<ViewStyle>;
  children?: React.ReactNode;
}

export const HutbeSahnesi: React.FC<Props> = ({ genislik, yukseklik, kayma, style, children }) => {
  const g = genislik + SAHNE_KAYMASI;
  return (
    <View style={[{ height: yukseklik, overflow: 'hidden', backgroundColor: '#2E7D4F' }, style]}>
      <Animated.View style={[StyleSheet.absoluteFill, kayma && { transform: [{ translateX: kayma }] }]}>
        <Image
          source={require('../../../../assets/duvar-anlar/cuma.webp')}
          fadeDuration={0}
          accessible={false}
          style={{ position: 'absolute', left: 0, top: yukseklik - g * ZEMIN, width: g, height: g * ORAN }}
        />
      </Animated.View>
      {children}
    </View>
  );
};
