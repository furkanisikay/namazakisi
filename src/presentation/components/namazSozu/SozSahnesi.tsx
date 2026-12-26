/**
 * Vakit kartının sahnesi: fotoğraf ve o günün namaz sözü.
 *
 * Hareket olayla başlar ve biter: açılışta resim yavaşça yerine oturur, vakit değişince ya da
 * "Kıldım" deyince yeni resim eskisinin üstünde belirir. Döngü yok; "Animasyonları azalt"ta son kare.
 */
import * as React from 'react';
import { Animated, Easing, Pressable, StyleSheet, Text, View } from 'react-native';
import FontAwesome5 from '@expo/vector-icons/FontAwesome5';
import { LinearGradient } from 'expo-linear-gradient';
import type { NamazSozu } from '../../../core/namazSozu/namazSozu';
import { useHareketAzalt } from '../../hooks/useHareketAzalt';
import { kediGorseli, SAHNE_RENKLERI, type KediSahnesi } from './kediGorselleri';

/** Resmin üst kenarı, kap yüksekliğinin yüzdesi: kedinin yüzü çiplerin altına, seccade yazının üstüne gelir. */
const UST: Record<KediSahnesi, `${number}%`> = { otur: '-62%', oda: '-80%', uyku: '-105%' };
const OTURMA_MS = 2600;
const BELIRME_MS = 900;

export interface SahneEylemi {
  metin: string;
  ikon: string;
  onPress: () => void;
}

interface Props {
  sahne: KediSahnesi;
  vakit: string;
  soz: Pick<NamazSozu, 'an' | 'anlam' | 'okunus'> | null;
  /** Söze dokununca (anlam kapısının ayrıntısı). */
  onSoz?: () => void;
  eylem?: SahneEylemi;
  /** Üst sıra (vakit rozeti, konum, yöntem). */
  children?: React.ReactNode;
}

export const SozSahnesi: React.FC<Props> = ({ sahne, vakit, soz, onSoz, eylem, children }) => {
  const azalt = useHareketAzalt();
  const olcek = React.useRef(new Animated.Value(1.09)).current;
  const belirme = React.useRef(new Animated.Value(1)).current;
  const resim = { kaynak: kediGorseli(sahne, vakit), top: UST[sahne] };
  const [eski, setEski] = React.useState<typeof resim | null>(null);
  const sonRef = React.useRef(resim);

  React.useLayoutEffect(() => {
    const onceki = sonRef.current;
    sonRef.current = resim;
    if (azalt) {
      olcek.setValue(1);
      belirme.setValue(1);
      setEski(null);
      return;
    }
    const sahneler = [Animated.timing(olcek, { toValue: 1, duration: OTURMA_MS, easing: Easing.out(Easing.cubic), useNativeDriver: true })];
    olcek.setValue(1.09);
    if (onceki.kaynak !== resim.kaynak) {
      setEski(onceki);
      belirme.setValue(0);
      sahneler.push(Animated.timing(belirme, { toValue: 1, duration: BELIRME_MS, useNativeDriver: true }));
    }
    const hareket = Animated.parallel(sahneler);
    hareket.start(({ finished }) => finished && setEski(null));
    return () => hareket.stop();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- resim yalnız sahne ve vakitle değişir
  }, [sahne, vakit, azalt]);

  const uzunluk = soz?.anlam.length ?? 0;
  const boy = uzunluk > 150 ? 15 : uzunluk > 80 ? 18 : 24;

  return (
    <View style={stil.kap} testID={`soz-sahnesi-${sahne}`}>
      {eski ? <Animated.Image source={eski.kaynak} fadeDuration={0} style={[stil.resim, { top: eski.top }]} /> : null}
      <Animated.Image
        source={resim.kaynak}
        fadeDuration={0}
        style={[stil.resim, { top: resim.top, opacity: belirme, transform: [{ scale: olcek }] }]}
      />
      {/* İki ayrı ikişer duraklı geçiş: tek parça dört duraklısı yazılımla çizen ekran kartında (emülatör) çöküyor. */}
      <LinearGradient pointerEvents="none" style={stil.golgeUst} colors={['#00000099', '#00000000']} />
      <LinearGradient pointerEvents="none" style={stil.golgeAlt} colors={['#00000000', '#000000d9']} locations={[0, 0.76]} />
      <View style={stil.ust}>{children}</View>
      <View style={stil.alt}>
        {soz ? (
          <Pressable onPress={onSoz} disabled={!onSoz} accessibilityRole={onSoz ? 'button' : 'text'} testID="soz-sahnesi-soz">
            <Text style={stil.an} maxFontSizeMultiplier={1.3}>{soz.an}</Text>
            <Text style={[stil.anlam, { fontSize: boy, lineHeight: Math.round(boy * 1.3) }]} numberOfLines={5} maxFontSizeMultiplier={1.2}>
              {soz.anlam}
            </Text>
            {soz.okunus ? (
              <Text style={stil.okunus} numberOfLines={2} maxFontSizeMultiplier={1.2}>{soz.okunus}</Text>
            ) : null}
          </Pressable>
        ) : null}
        {eylem ? (
          <Pressable onPress={eylem.onPress} accessibilityRole="button" style={stil.eylem} testID="soz-sahnesi-eylem">
            <FontAwesome5 name={eylem.ikon} size={13} color={SAHNE_RENKLERI.altin} solid />
            <Text style={stil.eylemMetni} maxFontSizeMultiplier={1.3}>{eylem.metin}</Text>
          </Pressable>
        ) : null}
      </View>
    </View>
  );
};

const stil = StyleSheet.create({
  kap: { width: '100%', aspectRatio: 1.05, overflow: 'hidden', backgroundColor: SAHNE_RENKLERI.zemin, justifyContent: 'space-between' },
  // 9:16 resim, kabın genişliğinde.
  resim: { position: 'absolute', left: 0, width: '100%', height: undefined, aspectRatio: 9 / 16 },
  golgeUst: { position: 'absolute', left: 0, right: 0, top: 0, height: '30%' },
  golgeAlt: { position: 'absolute', left: 0, right: 0, bottom: 0, height: '58%' },
  ust: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, padding: 14 },
  alt: { paddingHorizontal: 20, paddingBottom: 14 },
  an: { color: SAHNE_RENKLERI.altin, fontSize: 14, fontWeight: '600' },
  anlam: { color: SAHNE_RENKLERI.metin, fontWeight: '700', marginTop: 2 },
  okunus: { color: SAHNE_RENKLERI.ikincil, fontSize: 14, lineHeight: 19, marginTop: 4 },
  eylem: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 44, alignSelf: 'flex-start' },
  eylemMetni: { color: SAHNE_RENKLERI.metin, fontSize: 14, fontWeight: '600' },
});
