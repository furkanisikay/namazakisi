/**
 * Etiketli kaydırıcı (yeni bağımlılık YOK: `PanResponder`). Ekran okuyucuda ayarlanabilir öğe:
 * yukarı/aşağı kaydırma %5 adımla değiştirir. Dokunma hedefi 44 dp.
 */
import * as React from 'react';
import { PanResponder, Text, View, type LayoutChangeEvent } from 'react-native';
import { useRenkler } from '../../../../core/theme';
import { SOLDAN_SAGA } from '../../common/yon';

interface Props {
  etiket: string;
  deger: number;
  min: number;
  max: number;
  onDegistir: (deger: number) => void;
  /** Parmak kalkınca (ve ekran okuyucu adımında) son değer: kaydetme burada yapılır. */
  onBirak?: (deger: number) => void;
  /** Değerin oturduğu adım; varsayılan 0,01 (sürekli). Verilirse ekran okuyucu da bu adımla ilerler. */
  adim?: number;
  /** Etiketi yalnız ekran okuyucu söyler, iz bütün genişliği kaplar ve başparmak büyür. */
  etiketGizli?: boolean;
  /** Ekran okuyucunun söylediği değer ("Günde bir"); verilmezse yüzde. */
  degerMetni?: string;
  devreDisi?: boolean;
  testID?: string;
}


export const Kaydirici: React.FC<Props> = ({ etiket, deger, min, max, onDegistir, onBirak, adim: durak, etiketGizli = false, degerMetni, devreDisi = false, testID }) => {
  const BASPARMAK = etiketGizli ? 32 : 22;
  const renkler = useRenkler();
  const [genislik, setGenislik] = React.useState(0);
  const durum = React.useRef({ genislik: 0, min, max, onDegistir, onBirak, durak, basparmak: BASPARMAK, devreDisi, baslangic: 0, deger, son: deger });
  durum.current = { ...durum.current, genislik, min, max, onDegistir, onBirak, durak, basparmak: BASPARMAK, devreDisi, deger };
  const oran = max > min ? Math.min(1, Math.max(0, (deger - min) / (max - min))) : 0;

  const konumdan = (x: number) => {
    const d = durum.current;
    const iz = Math.max(1, d.genislik - d.basparmak);
    // Kaydırıcı fizikseldir (soldan sağa); sağdan sola arayüzde de sol = en az.
    const o = Math.min(1, Math.max(0, (x - d.basparmak / 2) / iz));
    const ham = d.min + o * (d.max - d.min);
    const yeni = d.durak ? d.min + Math.round((ham - d.min) / d.durak) * d.durak : Math.round(ham * 100) / 100;
    if (d.durak && yeni === d.son) return;
    d.son = yeni;
    d.onDegistir(yeni);
  };

  const yanit = React.useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => !durum.current.devreDisi,
      onMoveShouldSetPanResponder: () => !durum.current.devreDisi,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: (e) => {
        durum.current.baslangic = e.nativeEvent.locationX;
        durum.current.son = durum.current.deger;
        konumdan(e.nativeEvent.locationX);
      },
      onPanResponderMove: (_e, g) => konumdan(durum.current.baslangic + g.dx),
      onPanResponderRelease: () => durum.current.onBirak?.(durum.current.son),
      onPanResponderTerminate: () => durum.current.onBirak?.(durum.current.son),
    })
  ).current;

  const adim = (yon: 1 | -1) => {
    const yeni = Math.min(max, Math.max(min, deger + yon * (durak ?? (max - min) * 0.05)));
    const sonuc = Math.round(yeni * 100) / 100;
    onDegistir(sonuc);
    onBirak?.(sonuc);
  };
  const iz = Math.max(0, genislik - BASPARMAK);

  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', minHeight: 44, opacity: devreDisi ? 0.45 : 1 }}>
      {etiketGizli ? null : (
        <Text style={{ fontSize: 13, color: renkler.metinIkincil, minWidth: 84, marginEnd: 10 }} numberOfLines={1}>
          {etiket}
        </Text>
      )}
      <View
        testID={testID}
        accessible
        accessibilityRole="adjustable"
        accessibilityLabel={etiket}
        accessibilityState={{ disabled: devreDisi }}
        accessibilityValue={{ min: 0, max: 100, now: Math.round(oran * 100), ...(degerMetni ? { text: degerMetni } : null) }}
        accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
        onAccessibilityAction={(e) => {
          if (devreDisi) return;
          // Sağdan sola arayüzde de "artır" değeri büyütür (görsel yön fiziksel kalır).
          if (e.nativeEvent.actionName === 'increment') adim(1);
          if (e.nativeEvent.actionName === 'decrement') adim(-1);
        }}
        onLayout={(e: LayoutChangeEvent) => setGenislik(e.nativeEvent.layout.width)}
        style={[SOLDAN_SAGA, { flex: 1, height: 44, justifyContent: 'center' }]}
        {...yanit.panHandlers}
      >
        <View pointerEvents="none" style={{ height: etiketGizli ? 8 : 5, borderRadius: 4, marginHorizontal: BASPARMAK / 2, backgroundColor: renkler.sinir }}>
          <View style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: iz * oran, borderRadius: 4, backgroundColor: renkler.birincil }} />
        </View>
        <View
          pointerEvents="none"
          style={{
            position: 'absolute',
            left: 0,
            width: BASPARMAK,
            height: BASPARMAK,
            borderRadius: BASPARMAK / 2,
            borderWidth: 2,
            borderColor: renkler.birincil,
            backgroundColor: etiketGizli ? renkler.birincil : renkler.kartArkaplan,
            transform: [{ translateX: iz * oran }],
          }}
        />
      </View>
    </View>
  );
};
