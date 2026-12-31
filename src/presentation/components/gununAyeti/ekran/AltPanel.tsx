/**
 * Ekranın altındaki panel: içeriği değişince boyu yumuşakça oturur, tutamağından çekilir.
 * Dönüşümle kayar (yükseklik animasyonu yok); altındaki pay yukarı kayarken boşluk bırakmaz.
 */
import * as React from 'react';
import { Animated, Easing, PanResponder, ScrollView, StyleSheet, TouchableOpacity, View, type LayoutChangeEvent, type ViewInstance } from 'react-native';
import { useRenkler } from '../../../../core/theme';
import { useHareketAzalt } from '../../../hooks/useHareketAzalt';
import { PanelCekme } from './PanelParcalari';

export const CEKMECE = Easing.bezier(0.32, 0.72, 0, 1);
export const PANEL_SURESI = 380;
const ALT_PAY = 420;
/** Bu kadar çekilince ya da bu hızla bırakılınca (dp/ms) panel açılır, kapanır; azında yerine döner. */
const CEKME_ESIGI = 48;
const CEKME_HIZI = 0.4;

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
  const cekilen = React.useRef(new Animated.Value(0)).current;
  const boy = React.useRef(0);
  const anlik = React.useRef({ onTutamak, acik, azalt });
  anlik.current = { onTutamak, acik, azalt };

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

  // Panel parmağı izler: açık panel aşağı birebir iner, gidecek yeri olmayan yönde direnir.
  const cek = React.useMemo(() => {
    const yerineDon = () => {
      if (anlik.current.azalt) cekilen.setValue(0);
      else Animated.timing(cekilen, { toValue: 0, duration: PANEL_SURESI, easing: CEKMECE, useNativeDriver: true }).start();
    };
    return PanResponder.create({
      onMoveShouldSetPanResponderCapture: (_e, g) => Math.abs(g.dy) > 8 && Math.abs(g.dy) > Math.abs(g.dx),
      onPanResponderTerminationRequest: () => false,
      onPanResponderMove: (_e, g) => cekilen.setValue(g.dy > 0 && anlik.current.acik ? g.dy : Math.max(-ALT_PAY, g.dy * 0.35)),
      onPanResponderRelease: (_e, g) => {
        if (Math.abs(g.dy) > CEKME_ESIGI || (Math.abs(g.vy) > CEKME_HIZI && g.vy * g.dy > 0)) anlik.current.onTutamak(g.dy < 0 ? 'yukari' : 'asagi');
        yerineDon();
      },
      onPanResponderTerminate: yerineDon,
    });
  }, [cekilen]);

  return (
    <Animated.View
      ref={kap}
      onLayout={(e: LayoutChangeEvent) => boylandi(e.nativeEvent.layout.height)}
      accessibilityElementsHidden={gizli}
      importantForAccessibility={gizli ? 'no-hide-descendants' : 'auto'}
      style={{ position: 'absolute', left: 0, right: 0, bottom: 0, transform: [{ translateY: Animated.add(Animated.add(kayma, cikis), cekilen) }] }}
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
          <PanelCekme.Provider value={cek.panHandlers}>{children}</PanelCekme.Provider>
        </Animated.View>
      </ScrollView>
    </Animated.View>
  );
};
