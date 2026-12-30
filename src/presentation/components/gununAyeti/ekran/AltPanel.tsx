/**
 * Ekranın altındaki panel: içeriği değişince boyu yumuşakça oturur, tutamağından çekilir.
 * Dönüşümle kayar (yükseklik animasyonu yok); altındaki pay yukarı kayarken boşluk bırakmaz.
 */
import * as React from 'react';
import { Animated, Easing, PanResponder, ScrollView, StyleSheet, TouchableOpacity, View, type LayoutChangeEvent, type ViewInstance } from 'react-native';
import { useRenkler } from '../../../../core/theme';
import { useHareketAzalt } from '../../../hooks/useHareketAzalt';

export const CEKMECE = Easing.bezier(0.32, 0.72, 0, 1);
export const PANEL_SURESI = 380;
const ALT_PAY = 420;

interface Props {
  /** İçeriğin adı; değişince içerik belirerek gelir. */
  icerik: string;
  gizli: boolean;
  enCokYukseklik: number;
  altBosluk: number;
  acik: boolean;
  tutamakEtiketi: string;
  onTutamak: (yon: 'yukari' | 'asagi' | 'dokunus') => void;
  onYukseklik: (y: number) => void;
  children: React.ReactNode;
}

export const AltPanel: React.FC<Props> = ({ icerik, gizli, enCokYukseklik, altBosluk, acik, tutamakEtiketi, onTutamak, onYukseklik, children }) => {
  const renkler = useRenkler();
  const azalt = useHareketAzalt();
  const kayma = React.useRef(new Animated.Value(0)).current;
  const belirme = React.useRef(new Animated.Value(1)).current;
  const cikis = React.useRef(new Animated.Value(0)).current;
  const boy = React.useRef(0);
  const tutamakRef = React.useRef(onTutamak);
  tutamakRef.current = onTutamak;

  const kap = React.useRef<ViewInstance>(null);

  const boylandi = (yeni: number) => {
    const eski = boy.current;
    if (Math.abs(yeni - eski) < 1) return;
    boy.current = yeni;
    onYukseklik(yeni);
    if (!eski || azalt) return;
    kayma.setValue(yeni - eski);
    Animated.timing(kayma, { toValue: 0, duration: PANEL_SURESI, easing: CEKMECE, useNativeDriver: true }).start();
  };

  // Çizimden önce ölçülür: yeni boy bir kare bile yerinde sıçramadan görünmesin.
  React.useLayoutEffect(() => {
    kap.current?.measure?.((_x, _y, _g, h) => {
      if (h) boylandi(h);
    });
  });

  React.useEffect(() => {
    if (azalt) return;
    belirme.setValue(0);
    Animated.timing(belirme, { toValue: 1, duration: 260, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
  }, [icerik, azalt, belirme]);

  React.useEffect(() => {
    const hedef = gizli ? boy.current + 40 : 0;
    if (azalt) cikis.setValue(hedef);
    else Animated.timing(cikis, { toValue: hedef, duration: PANEL_SURESI, easing: CEKMECE, useNativeDriver: true }).start();
  }, [gizli, azalt, cikis]);

  const cek = React.useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponderCapture: (_e, g) => Math.abs(g.dy) > 8,
        onPanResponderRelease: (_e, g) => {
          if (Math.abs(g.dy) > 20) tutamakRef.current(g.dy < 0 ? 'yukari' : 'asagi');
        },
      }),
    []
  );

  return (
    <Animated.View
      ref={kap}
      onLayout={(e: LayoutChangeEvent) => boylandi(e.nativeEvent.layout.height)}
      accessibilityElementsHidden={gizli}
      importantForAccessibility={gizli ? 'no-hide-descendants' : 'auto'}
      style={{ position: 'absolute', left: 0, right: 0, bottom: 0, transform: [{ translateY: Animated.add(kayma, cikis) }] }}
    >
      <View style={[StyleSheet.absoluteFill, { bottom: -ALT_PAY, borderTopLeftRadius: 28, borderTopRightRadius: 28, backgroundColor: renkler.kartArkaplan }]} />
      <View {...cek.panHandlers}>
        <TouchableOpacity
          testID="gunun-ayeti-tutamak"
          onPress={() => onTutamak('dokunus')}
          accessibilityRole="button"
          accessibilityLabel={tutamakEtiketi}
          accessibilityState={{ expanded: acik }}
          hitSlop={{ top: 16 }}
          style={{ height: 28, alignItems: 'center', justifyContent: 'center' }}
        >
          <View style={{ width: 36, height: 4, borderRadius: 2, backgroundColor: renkler.metinIkincil, opacity: 0.4 }} />
        </TouchableOpacity>
      </View>
      <ScrollView style={{ maxHeight: enCokYukseklik, flexGrow: 0 }} bounces={false} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
        <Animated.View
          style={{
            width: '100%',
            maxWidth: 560,
            alignSelf: 'center',
            paddingBottom: altBosluk,
            opacity: belirme,
            transform: [{ translateY: belirme.interpolate({ inputRange: [0, 1], outputRange: [8, 0] }) }],
          }}
        >
          {children}
        </Animated.View>
      </ScrollView>
    </Animated.View>
  );
};
