/**
 * Rozet Karti
 * Tek bir rozeti gosterir - kazanilmis veya kilitli durumda
 * 
 * NativeWind + Expo Vector Icons ile guncellenmis versiyon
 */

import React, { useRef } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  Animated,
  Easing,
} from 'react-native';
import FontAwesome5 from '@expo/vector-icons/FontAwesome5';
import Svg, { Circle, Defs, LinearGradient as SvgGradient, Stop } from 'react-native-svg';
import { useRenkler } from '../../core/theme';
import { ROZET_RENKLERI } from '../../core/constants/UygulamaSabitleri';
import { RozetDetay, RozetSeviyesi, rozetMetni } from '../../core/types/SeriTipleri';
import { useDonguAcik, useDonguAnimasyonu } from './hareket/dongu';
import { bicim, metin } from '../../core/dil/aktifDil';
import { useMetin } from '../hooks/useMetin';

/** Kazanılma tarihi: "14 Ekim 2026" / "14 October 2026" (`Intl`/`toLocale*` YOK). */
function kazanilmaTarihiMetni(iso: string): string {
  const t = new Date(iso);
  const s = metin().tarih;
  return bicim(s.uzun, { gun: t.getDate(), ay: s.aylar[t.getMonth()], yil: t.getFullYear() });
}

interface RozetKartiProps {
  rozet: RozetDetay;
  onPress?: () => void;
  kompakt?: boolean;
}

/**
 * Rozet seviyesine gore renk dondurur
 */
const seviyeRengiAl = (seviye: RozetSeviyesi): string => {
  switch (seviye) {
    case 'bronz':
      return ROZET_RENKLERI.BRONZ;
    case 'gumus':
      return ROZET_RENKLERI.GUMUS;
    case 'altin':
      return ROZET_RENKLERI.ALTIN;
    case 'elmas':
      return ROZET_RENKLERI.ELMAS;
    default:
      return ROZET_RENKLERI.BRONZ;
  }
};

// Rozet emoji -> ikon eslesmesi
const ROZET_IKONLARI: Record<string, string> = {
  '🌱': 'seedling',
  '🔥': 'fire-alt',
  '💎': 'gem',
  '👑': 'crown',
  '🔄': 'sync-alt',
  '⭐': 'star',
  '💯': 'mosque',
  '🏅': 'medal',
};

/**
 * Rozet ikonunu al
 */
const rozetIkonuAl = (emojiIkon: string): string => {
  return ROZET_IKONLARI[emojiIkon] || 'award';
};

const DILIMLER = Array.from({ length: 16 }, (_, i) => (i * Math.PI) / 8);

/** Dilimli maden madalyon: seviyenin rengi kenarda, rozetin simgesi koyu minede. Kilitliyken soluk durur. */
const RozetMadalyonu: React.FC<{ ikon: string; renk: string; kazanildi: boolean }> = ({ ikon, renk, kazanildi }) => (
  <View className="w-16 h-16 items-center justify-center mr-3" style={{ opacity: kazanildi ? 1 : 0.35 }}>
    <Svg width={64} height={64} viewBox="0 0 64 64" style={{ position: 'absolute' }}>
      <Defs>
        <SvgGradient id={`maden${renk.slice(1)}`} x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0" stopColor="#ffffff" />
          <Stop offset="0.45" stopColor={renk} />
          <Stop offset="1" stopColor="#5b4630" />
        </SvgGradient>
      </Defs>
      {DILIMLER.map((a) => (
        <Circle key={a} cx={32 + 25 * Math.cos(a)} cy={32 + 25 * Math.sin(a)} r={5.6} fill={renk} stroke="#5b463066" strokeWidth={0.6} />
      ))}
      <Circle cx={32} cy={32} r={25.5} fill={`url(#maden${renk.slice(1)})`} />
      <Circle cx={32} cy={32} r={20} fill="#0b1020" stroke="#5b4630" strokeWidth={1} />
      <Circle cx={32} cy={32} r={17.6} fill="none" stroke={renk} strokeWidth={0.8} strokeDasharray="1.4 2.6" />
    </Svg>
    <FontAwesome5 name={ikon} size={18} color={renk} solid />
  </View>
);

/**
 * Rozet Karti Komponenti
 */
export const RozetKarti: React.FC<RozetKartiProps> = ({
  rozet,
  onPress,
  kompakt = false,
}) => {
  const renkler = useRenkler();
  const sozluk = useMetin();
  const m = sozluk.seri.rozetKarti;
  // Ad/açıklama kimlikten, etkin dilde (slice'taki kopya dil değişince bayatlar).
  const metinler = rozetMetni(rozet.id);
  const ad = metinler?.ad ?? rozet.ad;
  const aciklama = metinler?.aciklama ?? rozet.aciklama;
  const kosulAciklamasi = metinler?.kosul ?? rozet.kosulAciklamasi;
  const erisimEtiketi = bicim(m.erisim, { ad, durum: rozet.kazanildiMi ? m.kazanildi : m.kilitli });

  // Parlama animasyonu (kazanilmis rozetler icin). Tek kapı `hareket/dongu` (denetim D-16):
  // yalnız sekme odaktayken ve uygulama öndeyken döner, "Animasyonları azalt"ta hiç dönmez;
  // durunca dinlenme pozuna (0 → en sönük parlama) döner. Eskiden temizliksiz
  // `Animated.loop` İlerleme sekmesinden çıkınca da süreç boyunca dönüyordu.
  const parlamaAnim = useRef(new Animated.Value(0)).current;
  const donguAcik = useDonguAcik();

  useDonguAnimasyonu(
    donguAcik && rozet.kazanildiMi,
    () =>
      Animated.sequence([
        Animated.timing(parlamaAnim, {
          toValue: 1,
          duration: 2000,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
        Animated.timing(parlamaAnim, {
          toValue: 0,
          duration: 2000,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
      ]),
    () => parlamaAnim.setValue(0)
  );

  const seviyeRengi = seviyeRengiAl(rozet.seviye);

  if (kompakt) {
    // Kompakt mod - sadece ikon ve isim
    return (
      <TouchableOpacity
        className="items-center p-3 rounded-xl border w-20 mr-2"
        style={{
          backgroundColor: rozet.kazanildiMi
            ? `${seviyeRengi}20`
            : renkler.kartArkaplan,
          borderColor: rozet.kazanildiMi ? seviyeRengi : renkler.sinir,
          opacity: rozet.kazanildiMi ? 1 : 0.5,
        }}
        onPress={onPress}
        activeOpacity={0.8}
        accessibilityRole="button"
        accessibilityLabel={erisimEtiketi}
      >
        <View className="mb-1">
          {rozet.kazanildiMi ? (
            <FontAwesome5
              name={rozetIkonuAl(rozet.ikon)}
              size={28}
              color={seviyeRengi}
              solid
            />
          ) : (
            <FontAwesome5
              name="lock"
              size={28}
              color={renkler.metinIkincil}
              style={{ opacity: 0.4 }}
            />
          )}
        </View>
        <Text
          className="text-center font-semibold"
          style={{
            fontSize: 10,
            color: rozet.kazanildiMi ? seviyeRengi : renkler.metinIkincil,
          }}
          numberOfLines={1}
        >
          {ad}
        </Text>
      </TouchableOpacity>
    );
  }

  // Normal mod - detayli kart
  return (
    <TouchableOpacity
      className="flex-row items-center p-3 rounded-2xl border mb-3 overflow-hidden"
      style={{
        backgroundColor: rozet.kazanildiMi
          ? `${seviyeRengi}10`
          : renkler.kartArkaplan,
        borderColor: rozet.kazanildiMi ? seviyeRengi : renkler.sinir,
      }}
      onPress={onPress}
      activeOpacity={0.8}
      accessibilityRole="button"
      accessibilityLabel={erisimEtiketi}
    >
      {/* Parlama efekti */}
      {rozet.kazanildiMi && (
        <Animated.View
          className="absolute top-0 left-0 right-0 bottom-0"
          style={{
            backgroundColor: seviyeRengi,
            opacity: parlamaAnim.interpolate({
              inputRange: [0, 1],
              outputRange: [0.05, 0.1],
            }),
          }}
        />
      )}

      <RozetMadalyonu ikon={rozetIkonuAl(rozet.ikon)} renk={seviyeRengi} kazanildi={rozet.kazanildiMi} />

      {/* Bilgiler */}
      <View className="flex-1">
        <View className="flex-row items-center justify-between mb-1">
          <Text
            className="font-bold flex-1"
            style={{
              fontSize: 15,
              color: rozet.kazanildiMi ? renkler.metin : renkler.metinIkincil,
            }}
          >
            {ad}
          </Text>
          <View
            className="px-2 py-0.5 rounded-lg ml-2"
            style={{ backgroundColor: `${seviyeRengi}20` }}
          >
            <Text
              className="font-bold"
              style={{ fontSize: 9, color: seviyeRengi }}
            >
              {sozluk.seri.rozetSeviyeleri[rozet.seviye]}
            </Text>
          </View>
        </View>

        <Text
          className="text-xs leading-4"
          style={{
            color: rozet.kazanildiMi ? renkler.metinIkincil : renkler.sinir,
          }}
          numberOfLines={2}
        >
          {rozet.kazanildiMi ? aciklama : kosulAciklamasi}
        </Text>

        {rozet.kazanildiMi && rozet.kazanilmaTarihi && (
          <Text
            className="text-xs font-semibold mt-1"
            style={{ color: seviyeRengi }}
          >
            {kazanilmaTarihiMetni(rozet.kazanilmaTarihi)}
          </Text>
        )}
      </View>

      {/* Kilit ikonu - kazanilmamis rozetler icin */}
      {!rozet.kazanildiMi && (
        <View className="ml-2">
          <FontAwesome5
            name="lock"
            size={16}
            color={renkler.metinIkincil}
            style={{ opacity: 0.5 }}
          />
        </View>
      )}
    </TouchableOpacity>
  );
};

