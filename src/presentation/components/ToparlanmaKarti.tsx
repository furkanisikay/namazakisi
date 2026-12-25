/** Buz tutan seri: kaldığı sayıda durur, art arda tam günlerle çözülür. */

import React, { useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Animated,
  Easing,
} from 'react-native';
import FontAwesome5 from '@expo/vector-icons/FontAwesome5';
import { useRenkler } from '../../core/theme';
import { BOYUTLAR, SERI_RENKLERI } from '../../core/constants/UygulamaSabitleri';
import { ToparlanmaDurumu } from '../../core/types/SeriTipleri';
import { useDonguAcik, useDonguAnimasyonu } from './hareket/dongu';
import { useMetin } from '../hooks/useMetin';
import { bicim, sayili } from '../../core/dil/aktifDil';

interface ToparlanmaKartiProps {
  toparlanmaDurumu: ToparlanmaDurumu;
  oncekiSeri: number;
}

export const ToparlanmaKarti: React.FC<ToparlanmaKartiProps> = ({
  toparlanmaDurumu,
  oncekiSeri,
}) => {
  const renkler = useRenkler();
  const metinler = useMetin();
  const m = metinler.seri.toparlanma;
  const buz = metinler.yasayanSeri;

  // Sadece ikon için hafif pulse — tek kapı `hareket/dongu` (D-16): odak/ön plan/azaltılmış
  // hareket kapısı + temizlik; dinlenme pozu ölçek 1.
  const ikonPulseAnim = useRef(new Animated.Value(1)).current;
  useDonguAnimasyonu(
    useDonguAcik(),
    () => Animated.sequence([
      Animated.timing(ikonPulseAnim, { toValue: 1.12, duration: 900, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
      Animated.timing(ikonPulseAnim, { toValue: 1, duration: 900, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
    ]),
    () => ikonPulseAnim.setValue(1)
  );

  // Progress daireleri
  const daireler = [];
  for (let i = 0; i < toparlanmaDurumu.hedefGunSayisi; i++) {
    const tamamlandi = i < toparlanmaDurumu.tamamlananGun;
    daireler.push(
      <View
        key={i}
        style={[
          styles.progressDaire,
          tamamlandi ? { backgroundColor: renkler.durum.bilgi, borderColor: renkler.durum.bilgi } : styles.progressDaireBos,
        ]}
      >
        {tamamlandi && <Text style={styles.checkIcon}>✓</Text>}
      </View>
    );
  }

  const kalanGun = toparlanmaDurumu.hedefGunSayisi - toparlanmaDurumu.tamamlananGun;
  // Kalın gün sayısı cümlenin içinde; yeri dile göre değişir (`{vurgu}`).
  const [mesajOnce, mesajSonra = ''] = m.kartMesaj.split('{vurgu}');

  return (
    <View
      style={[
        styles.container,
        {
          backgroundColor: renkler.kartArkaplan,
          borderColor: renkler.durum.bilgi,
        },
      ]}
    >
      {/* Baslik */}
      <View style={styles.baslikContainer}>
        <Animated.View style={[styles.ikon, { transform: [{ scale: ikonPulseAnim }] }]}>
          <FontAwesome5 name="snowflake" size={30} color={renkler.durum.bilgi} />
        </Animated.View>
        <View style={styles.baslikMetinler}>
          <Text style={[styles.baslik, { color: renkler.metin }]}>
            {toparlanmaDurumu.tamamlananGun > 0 ? buz.cozuluyor : buz.buzlu}
          </Text>
          <Text style={[styles.altBaslik, { color: renkler.metinIkincil }]}>
            {m.kartAltBaslik}
          </Text>
        </View>
      </View>

      {/* Motivasyon mesaji */}
      <View style={styles.mesajContainer}>
        <Text style={[styles.mesaj, { color: renkler.metin }]}>
          {mesajOnce}
          <Text style={styles.vurgulu}>{sayili(m.oncekiGun, oncekiSeri)}</Text>
          {mesajSonra}
        </Text>
      </View>

      {/* Progress gostergesi — sadece daireler */}
      <View style={styles.progressContainer}>
        <View style={styles.dairelerContainer}>
          {daireler}
        </View>
        <Text style={[styles.progressYazisi, { color: renkler.metinIkincil }]}>
          {bicim(m.ilerleme, { tamam: toparlanmaDurumu.tamamlananGun, hedef: toparlanmaDurumu.hedefGunSayisi })}
        </Text>
      </View>

      {/* Alt mesaj */}
      <View style={styles.altMesajContainer}>
        {kalanGun > 0 ? (
          <Text style={[styles.altMesaj, { color: renkler.metin }]}>
            {sayili(m.kalan, kalanGun)}
          </Text>
        ) : (
          <Text style={[styles.altMesaj, { color: renkler.durum.basarili }]}>
            {m.bugun}
          </Text>
        )}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    borderRadius: BOYUTLAR.YUVARLATMA_BUYUK,
    padding: BOYUTLAR.PADDING_BUYUK,
    marginHorizontal: BOYUTLAR.MARGIN_ORTA,
    marginVertical: BOYUTLAR.MARGIN_KUCUK,
    borderWidth: 2,
    shadowColor: SERI_RENKLERI.TOPARLANMA,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 4,
  },
  baslikContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: BOYUTLAR.MARGIN_ORTA,
  },
  ikon: {
    marginRight: BOYUTLAR.MARGIN_ORTA,
  },
  baslikMetinler: {
    flex: 1,
  },
  baslik: {
    fontSize: BOYUTLAR.FONT_ORTA,
    fontWeight: 'bold',
  },
  altBaslik: {
    fontSize: BOYUTLAR.FONT_KUCUK,
    marginTop: 2,
  },
  mesajContainer: {
    alignItems: 'center',
    marginBottom: BOYUTLAR.MARGIN_BUYUK,
  },
  mesaj: {
    fontSize: BOYUTLAR.FONT_ORTA,
    textAlign: 'center',
  },
  vurgulu: {
    fontWeight: 'bold',
    color: SERI_RENKLERI.ATES,
  },
  progressContainer: {
    alignItems: 'center',
    marginBottom: BOYUTLAR.MARGIN_ORTA,
  },
  dairelerContainer: {
    flexDirection: 'row',
    justifyContent: 'center',
    marginBottom: BOYUTLAR.MARGIN_KUCUK,
  },
  progressDaire: {
    width: 44,
    height: 44,
    borderRadius: 22,
    marginHorizontal: 6,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 3,
  },
  progressDaireBos: {
    backgroundColor: 'transparent',
    borderColor: '#E0E0E0',
  },
  checkIcon: {
    color: '#FFFFFF',
    fontSize: 20,
    fontWeight: 'bold',
  },
  progressYazisi: {
    fontSize: BOYUTLAR.FONT_NORMAL,
    marginTop: BOYUTLAR.MARGIN_KUCUK,
  },
  altMesajContainer: {
    alignItems: 'center',
  },
  altMesaj: {
    fontSize: BOYUTLAR.FONT_NORMAL,
    fontWeight: '600',
    textAlign: 'center',
  },
});
