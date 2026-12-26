/**
 * Vakit kartının sahnesi: fotoğraf ve o günün namaz sözü.
 *
 * Hareket olayla başlar ve biter: açılışta resim yavaşça yerine oturur, vakit değişince ya da
 * "Kıldım" deyince yeni resim eskisinin üstünde belirir. Döngü yok; "Animasyonları azalt"ta son kare.
 */
import * as React from 'react';
import { Animated, Easing, Pressable, StyleSheet, Text, View, type ImageSourcePropType } from 'react-native';
import FontAwesome5 from '@expo/vector-icons/FontAwesome5';
import { LinearGradient } from 'expo-linear-gradient';
import type { NamazSozu } from '../../../core/namazSozu/namazSozu';
import { useHareketAzalt } from '../../hooks/useHareketAzalt';
import { kediGorseli, SAHNE_RENKLERI, type KediSahnesi } from './kediGorselleri';

/** Resmin üst kenarı, kap yüksekliğinin yüzdesi: kedinin yüzü çiplerin altına, seccade yazının üstüne gelir. */
const UST: Record<KediSahnesi, `${number}%`> = { otur: '-62%', oda: '-80%', uyku: '-86%' };
const OTURMA_MS = 2600;
const BELIRME_MS = 900;

interface Katman {
  kaynak: ImageSourcePropType;
  top: `${number}%`;
  belirme: Animated.Value;
  olcek: Animated.Value;
}
const yeniKatman = (kaynak: ImageSourcePropType, sahne: KediSahnesi, belirme: number): Katman => ({
  kaynak,
  top: UST[sahne],
  belirme: new Animated.Value(belirme),
  olcek: new Animated.Value(1.09),
});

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
  const kaynak = kediGorseli(sahne, vakit);
  const [katmanlar, setKatmanlar] = React.useState<Katman[]>(() => [yeniKatman(kaynak, sahne, 1)]);
  const son = katmanlar[katmanlar.length - 1];
  // Çizim sırasında türetilir: eski resim yerinden sökülmeden yenisi üstüne gelir, arada boş kare kalmaz.
  if (son.kaynak !== kaynak) setKatmanlar([son, yeniKatman(kaynak, sahne, 0)]);
  const eskiyiBirak = () => setKatmanlar((k) => (k.length > 1 ? k.slice(-1) : k));

  React.useLayoutEffect(() => {
    if (azalt) {
      son.olcek.setValue(1);
      son.belirme.setValue(1);
      return;
    }
    const hareket = Animated.parallel([
      Animated.timing(son.olcek, { toValue: 1, duration: OTURMA_MS, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
      Animated.timing(son.belirme, { toValue: 1, duration: BELIRME_MS, useNativeDriver: true }),
    ]);
    hareket.start(({ finished }) => finished && eskiyiBirak());
    return () => hareket.stop();
  }, [son, azalt]);

  const uzunluk = soz?.anlam.length ?? 0;
  const boy = uzunluk > 150 ? 15 : uzunluk > 80 ? 18 : 24;

  return (
    <View style={stil.kap} testID={`soz-sahnesi-${sahne}`}>
      {katmanlar.map((k) => (
        <Animated.Image
          key={String(k.kaynak)}
          source={k.kaynak}
          fadeDuration={0}
          onLoadEnd={azalt && k === son ? eskiyiBirak : undefined}
          style={[stil.resim, { top: k.top, opacity: k.belirme, transform: [{ scale: k.olcek }] }]}
        />
      ))}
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
