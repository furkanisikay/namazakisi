/**
 * Fâtiha'nın karşılıklı konuşması (kudsî hadis). Satırlar sırayla belirir: siz beyaz, karşılık altın.
 * Alıntıdır ve künyesiyle durur; "namazınız kabul oldu" anlamı verilmez. Yalnız `hadisGosterilir()` dilinde.
 */
import * as React from 'react';
import { Animated, Image, Modal, Pressable, ScrollView, StatusBar, StyleSheet, Text, View } from 'react-native';
import FontAwesome5 from '@expo/vector-icons/FontAwesome5';
import { FATIHA_KONUSMASI, FATIHA_KONUSMASI_KAYNAK, SAHNE_TR } from '../../../core/data/fatihaKonusmasi';
import { useDonanimGeriTusu } from '../../hooks/useDonanimGeriTusu';
import { useHareketAzalt } from '../../hooks/useHareketAzalt';
import { useMetin } from '../../hooks/useMetin';
import { EGRI } from '../hareket/sureler';
import { kediGorseli, SAHNE_RENKLERI } from './kediGorselleri';

const ILK_MS = 500;
const ARA_MS = 1050;
const SATIRLAR = FATIHA_KONUSMASI.flatMap(({ siz, karsilik }) => [
  { metin: siz, siz: true },
  { metin: `“${karsilik}”`, siz: false },
]);

interface Props {
  gorunur: boolean;
  vakit: string;
  onKapat: () => void;
}

export const FatihaKonusmasi: React.FC<Props> = ({ gorunur, vakit, onKapat }) => {
  const azalt = useHareketAzalt();
  const kapat = useMetin().seri.paylasim.kapat;
  const degerler = React.useRef(SATIRLAR.map(() => new Animated.Value(0))).current;
  useDonanimGeriTusu(gorunur, onKapat);

  React.useEffect(() => {
    if (!gorunur) return;
    if (azalt) {
      degerler.forEach((d) => d.setValue(1));
      return;
    }
    degerler.forEach((d) => d.setValue(0));
    const hareket = Animated.sequence([
      Animated.delay(ILK_MS),
      Animated.stagger(ARA_MS, degerler.map((d) => Animated.timing(d, { toValue: 1, duration: 700, easing: EGRI.giris, useNativeDriver: true }))),
    ]);
    hareket.start();
    return () => hareket.stop();
  }, [gorunur, azalt, degerler]);

  return (
    <Modal visible={gorunur} animationType="fade" transparent statusBarTranslucent onRequestClose={onKapat}>
      <View style={stil.zemin}>
        <StatusBar barStyle="light-content" />
        <Image source={kediGorseli('oda', vakit)} style={stil.resim} fadeDuration={0} />
        <View style={stil.perde} />
        <ScrollView contentContainerStyle={stil.icerik} testID="fatiha-konusmasi">
          <Pressable style={stil.govde} onPress={onKapat} accessible={false}>
            <Text style={stil.baslik} accessibilityRole="header">{SAHNE_TR.konusma}</Text>
            {SATIRLAR.map((s, i) => (
              <Animated.Text
                key={s.metin}
                maxFontSizeMultiplier={1.4}
                style={[
                  s.siz ? stil.siz : stil.karsilik,
                  { opacity: degerler[i], transform: [{ translateY: degerler[i].interpolate({ inputRange: [0, 1], outputRange: [10, 0] }) }] },
                ]}
              >
                {s.metin}
              </Animated.Text>
            ))}
            <Text style={stil.kaynak}>{FATIHA_KONUSMASI_KAYNAK}</Text>
          </Pressable>
        </ScrollView>
        <Pressable onPress={onKapat} accessibilityRole="button" accessibilityLabel={kapat} style={stil.kapat} testID="fatiha-konusmasi-kapat">
          <FontAwesome5 name="times" size={18} color={SAHNE_RENKLERI.metin} />
        </Pressable>
      </View>
    </Modal>
  );
};

const stil = StyleSheet.create({
  zemin: { flex: 1, backgroundColor: SAHNE_RENKLERI.zemin },
  resim: { ...StyleSheet.absoluteFill, width: '100%', height: '100%' },
  perde: { ...StyleSheet.absoluteFill, backgroundColor: '#0b1020b8' },
  icerik: { flexGrow: 1 },
  govde: { flexGrow: 1, justifyContent: 'center', paddingHorizontal: 28, paddingTop: 96, paddingBottom: 40 },
  baslik: { color: SAHNE_RENKLERI.metin, fontSize: 22, lineHeight: 28, fontWeight: '800', marginBottom: 20 },
  siz: { color: SAHNE_RENKLERI.metin, fontSize: 19, lineHeight: 26, fontWeight: '600' },
  karsilik: { color: SAHNE_RENKLERI.altin, fontSize: 19, lineHeight: 26, marginTop: 4, marginBottom: 18 },
  kaynak: { color: SAHNE_RENKLERI.ikincil, fontSize: 13, marginTop: 8 },
  kapat: { position: 'absolute', top: 44, right: 16, width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: SAHNE_RENKLERI.cip },
});
