/** Ekranı kaplayan sahne; görünüm değişince yeni sahne eskisinin üstünde belirir. */
import * as React from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';
import { useHareketAzalt } from '../../../hooks/useHareketAzalt';
import { DuvarSahnesi } from '../duvar/DuvarSahnesi';

type SahneProps = React.ComponentProps<typeof DuvarSahnesi>;

export const GokGecisi: React.FC<SahneProps> = (sahne) => {
  const azalt = useHareketAzalt();
  const { zemin, paletRenk, foto, sus } = sahne.ayar;
  const anahtar = [zemin, paletRenk, foto.dosya, sahne.foto?.uri, sus.tur].join('|');
  const son = React.useRef({ anahtar, sahne });
  const [eski, setEski] = React.useState<{ anahtar: string; sahne: SahneProps } | null>(null);
  const opaklik = React.useRef(new Animated.Value(1)).current;

  React.useLayoutEffect(() => {
    const onceki = son.current;
    son.current = { anahtar, sahne };
    if (onceki.anahtar === anahtar || azalt) return;
    setEski(onceki);
    opaklik.setValue(0);
    Animated.timing(opaklik, { toValue: 1, duration: 450, easing: Easing.inOut(Easing.ease), useNativeDriver: true }).start(({ finished }) => {
      if (finished) setEski(null);
    });
  }, [anahtar, sahne, azalt, opaklik]);

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      {eski ? (
        <View style={StyleSheet.absoluteFill}>
          <DuvarSahnesi {...eski.sahne} kimlik={`${sahne.kimlik}-eski`} />
        </View>
      ) : null}
      <Animated.View style={[StyleSheet.absoluteFill, { opacity: opaklik }]}>
        <DuvarSahnesi {...sahne} />
      </Animated.View>
    </View>
  );
};
