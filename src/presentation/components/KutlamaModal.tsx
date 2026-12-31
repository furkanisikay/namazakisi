/**
 * Kutlama Modal
 * Rozet kazanildiginda, hedef tamamlandiginda veya seviye atlandiginda
 * gosterilen Lottie animasyonlu kutlama popup'i.
 * Kullanicilar kutlamalarini PaylasimModal araciligiyla paylaşabilir.
 */

import * as React from 'react';
import { useEffect, useRef, useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  TouchableOpacity,
  Animated,
  Easing,
  Dimensions,
} from 'react-native';
import FontAwesome5 from '@expo/vector-icons/FontAwesome5';
import { useRenkler } from '../../core/theme';
import { BOYUTLAR } from '../../core/constants/UygulamaSabitleri';
import { KutlamaBilgisi, KutlamaTipi } from '../../core/types/SeriTipleri';
import { LottieAnimasyon } from './LottieAnimasyon';
import { PaylasimModal } from './Sharing/PaylasimModal';
import { PaylasilabilirKutlama } from './Sharing/PaylasilabilirKutlama';
import { useDonanimGeriTusu } from '../hooks/useDonanimGeriTusu';
import { useMetin } from '../hooks/useMetin';
import { useHareketAzalt } from '../hooks/useHareketAzalt';
import { bicim } from '../../core/dil/aktifDil';
import { seviyeAdi } from '../../core/types/SeriTipleri';

/** Rank adı kimlikten (seviye no) etkin dilde; saklanan `rank` yükleme anının dilindedir. */
const seviyeRankAdi = (s: unknown): string => {
  const v = s as { seviye?: number; rank?: string } | undefined;
  return typeof v?.seviye === 'number' ? seviyeAdi(v.seviye) : (v?.rank ?? '');
};

const { width: EKRAN_GENISLIGI } = Dimensions.get('window');

interface KutlamaModalProps {
  kutlama: KutlamaBilgisi | null;
  gorunur: boolean;
  onKapat: () => void;
}

/** Kutlama tipine gore tema renklerinden alinan vurgu rengi */
interface TemaRenkleri {
  uyari: string;
  basarili: string;
  bilgi: string;
  vurgu: string;
  birincil: string;
}

/**
 * Kutlama tipine gore tema uyumlu vurgu rengi
 * Arka plan rengi artik temadan (kartArkaplan) aliyor; burada sadece vurgu rengi donduruluyor.
 */
const kutlamaVurguRengiAl = (
  tip: KutlamaTipi,
  renkler: TemaRenkleri
): string => {
  switch (tip) {
    case 'rozet_kazanildi':
      return renkler.uyari;
    case 'hedef_tamamlandi':
      return renkler.basarili;
    case 'seviye_atlandi':
      return renkler.bilgi;
    case 'toparlanma_tamamlandi':
      return renkler.vurgu;
    case 'en_uzun_seri':
      return renkler.birincil;
    default:
      return renkler.birincil;
  }
};

/**
 * Kutlama Modal Komponenti
 * Tema sistemiyle tam entegre; hem acik hem koyu temada dogru gorunur.
 * "Paylas" butonu ile PaylasimModal + PaylasilabilirKutlama acar.
 */
export const KutlamaModal: React.FC<KutlamaModalProps> = ({
  kutlama,
  gorunur,
  onKapat,
}) => {
  const renkler = useRenkler();
  const metinSozlugu = useMetin();
  const [paylasimGorunur, setPaylasimGorunur] = useState(false);

  // Animasyonlar
  const scaleAnim = useRef(new Animated.Value(0)).current;
  const rotateAnim = useRef(new Animated.Value(0)).current;
  const konfettiAnim = useRef(new Animated.Value(0)).current;

  const hareketAzalt = useHareketAzalt();
  // Kapanış sürerken ikinci dokunuş sıradaki kutlamayı da kapatırdı
  const kapaniyor = useRef(false);

  const handleKapat = useCallback(() => {
    if (kapaniyor.current) return;
    kapaniyor.current = true;
    // Cikis animasyonu
    Animated.timing(scaleAnim, {
      toValue: 0,
      duration: 200,
      useNativeDriver: true,
    }).start(() => {
      onKapat();
    });
  }, [scaleAnim, onKapat]);

  // Paylaşım açıkken geri tuşu önce onu kapatsın; değilse kutlamayı kapat
  useDonanimGeriTusu(gorunur && !!kutlama && !paylasimGorunur, handleKapat);

  useEffect(() => {
    kapaniyor.current = false;
    if (gorunur) {
      // Sırada ikinci kutlama varsa kart yeniden girer: kapanış onu 0 ölçekte bırakır, ekran karanlık kalırdı
      scaleAnim.setValue(0);
      konfettiAnim.setValue(0);
      rotateAnim.setValue(0);
      // Giris animasyonu
      Animated.parallel([
        Animated.spring(scaleAnim, {
          toValue: 1,
          tension: 50,
          friction: 7,
          useNativeDriver: true,
        }),
        Animated.timing(konfettiAnim, {
          toValue: 1,
          duration: 600,
          useNativeDriver: true,
        }),
      ]).start();

      // Ikon girerken bir kez döner ve durur
      if (!hareketAzalt) {
        Animated.timing(rotateAnim, {
          toValue: 1,
          duration: 900,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }).start();
      }
    } else {
      // Modal kapaninca paylasim da kapansin
      setPaylasimGorunur(false);
      scaleAnim.setValue(0);
      konfettiAnim.setValue(0);
      rotateAnim.setValue(0);
    }
  }, [gorunur, kutlama, scaleAnim, konfettiAnim, rotateAnim, hareketAzalt]);

  if (!kutlama) return null;

  // TypeScript tip guvenceligi icin explicit cast
  const kutlamaBilgisi = kutlama as any;
  const vurguRengi = kutlamaVurguRengiAl(kutlamaBilgisi.tip, renkler);

  const handlePaylasimAc = () => {
    setPaylasimGorunur(true);
  };

  const handlePaylasimKapat = () => {
    setPaylasimGorunur(false);
  };

  // Konfetti parcalari - palet renkleriyle uyumlu
  const konfettiRenkleri = [
    renkler.uyari,
    renkler.birincil,
    renkler.basarili,
    renkler.bilgi,
    renkler.vurgu,
  ];

  const konfettiParcalari = Array.from({ length: 20 }).map((_, index) => {
    const sol = Math.random() * EKRAN_GENISLIGI;
    const renk = konfettiRenkleri[index % konfettiRenkleri.length];

    return (
      <Animated.View
        key={index}
        style={[
          styles.konfettiParca,
          {
            left: sol,
            backgroundColor: renk,
            transform: [
              {
                translateY: konfettiAnim.interpolate({
                  inputRange: [0, 1],
                  outputRange: [-50, 400],
                }),
              },
              {
                rotate: konfettiAnim.interpolate({
                  inputRange: [0, 1],
                  outputRange: ['0deg', `${360 + Math.random() * 360}deg`],
                }),
              },
            ],
            opacity: konfettiAnim.interpolate({
              inputRange: [0, 0.8, 1],
              outputRange: [1, 1, 0],
            }),
          },
        ]}
      />
    );
  });

  return (
    <Modal
      visible={gorunur}
      transparent
      statusBarTranslucent
      animationType="fade"
      onRequestClose={handleKapat}
    >
      <View style={styles.overlay}>
        {/* Konfetti */}
        <View style={styles.konfettiContainer}>{konfettiParcalari}</View>

        {/* Ana kart - tema karti arkaplan rengiyle */}
        <Animated.View
          style={[
            styles.kartContainer,
            {
              backgroundColor: renkler.kartArkaplan,
              borderColor: vurguRengi,
              transform: [{ scale: scaleAnim }],
            },
          ]}
        >
          {/* Lottie animasyon */}
          <View style={styles.animasyonContainer}>
            <LottieAnimasyon
              tip={kutlamaBilgisi.tip === 'rozet_kazanildi' ? 'basari' : 'kutlama'}
              otomatikOynat
              dongu={false}
              stil={styles.lottieAnimasyon}
            />
          </View>

          {/* Ikon - vurgu rengi arkaplanla */}
          <Animated.View
            style={[
              styles.ikonContainer,
              {
                backgroundColor: `${vurguRengi}25`,
                borderColor: vurguRengi,
                transform: [
                  {
                    rotate: rotateAnim.interpolate({
                      inputRange: [0, 1],
                      outputRange: ['0deg', '360deg'],
                    }),
                  },
                ],
              },
            ]}
          >
            <Text style={styles.ikon}>{kutlamaBilgisi.ikon}</Text>
          </Animated.View>

          {/* Vurgu rengi (sarı) yazıda okunmaz: yalnız çerçeve ve zeminde */}
          <Text style={[styles.baslik, { color: renkler.metin }]}>
            {`${kutlamaBilgisi.baslik}`}
          </Text>

          {/* Mesaj - tema metin rengiyle */}
          <Text style={[styles.mesaj, { color: renkler.metin }]}>
            {`${kutlamaBilgisi.mesaj}`}
          </Text>

          {/* Ekstra bilgi (rozet varsa) */}
          {kutlamaBilgisi.ekstraVeri?.rozet && (
            <View
              style={[
                styles.ekstraBilgi,
                {
                  backgroundColor: `${vurguRengi}18`,
                  borderColor: `${vurguRengi}40`,
                },
              ]}
            >
              <Text style={[styles.ekstraBilgiMetin, { color: renkler.metin }]}>
                {metinSozlugu.seri.kutlama.rozetEklendi}
              </Text>
            </View>
          )}

          {/* Ekstra bilgi (seviye varsa) */}
          {kutlamaBilgisi.ekstraVeri?.seviye && (
            <View
              style={[
                styles.ekstraBilgi,
                {
                  backgroundColor: `${vurguRengi}18`,
                  borderColor: `${vurguRengi}40`,
                },
              ]}
            >
              <Text style={[styles.ekstraBilgiMetin, { color: renkler.metin }]}>
                ⭐ {bicim(metinSozlugu.seri.kutlama.yeniRank, { rank: seviyeRankAdi(kutlamaBilgisi.ekstraVeri.seviye) })}
              </Text>
            </View>
          )}

          {/* Eylem butonlari: Paylaşın + Devam edin */}
          <View style={styles.butonSatiri}>
            {/* Paylas butonu */}
            <TouchableOpacity
              style={[
                styles.paylasButon,
                {
                  borderColor: vurguRengi,
                  backgroundColor: `${vurguRengi}15`,
                },
              ]}
              onPress={handlePaylasimAc}
              activeOpacity={0.7}
              accessibilityRole="button"
              testID="kutlama-paylas"
            >
              <FontAwesome5
                name="share-alt"
                size={15}
                color={renkler.metin}
                style={styles.paylasIkon}
              />
              <Text style={[styles.paylasButonMetin, { color: renkler.metin }]}>
                {metinSozlugu.seri.kutlama.paylasin}
              </Text>
            </TouchableOpacity>

            {/* Devam edin butonu (Maestro: id kutlama-devam) */}
            <TouchableOpacity
              style={[styles.devamButon, { backgroundColor: renkler.birincil }]}
              onPress={handleKapat}
              activeOpacity={0.8}
              accessibilityRole="button"
              testID="kutlama-devam"
            >
              <Text style={[styles.devamButonMetin, { color: renkler.birincilMetin }]}>{metinSozlugu.ortak.devamEdin}</Text>
            </TouchableOpacity>
          </View>
        </Animated.View>
      </View>

      {/* İç içe: iOS iki kardeş modalı birlikte sunamaz */}
      <PaylasimModal gorunur={paylasimGorunur} onKapat={handlePaylasimKapat}>
        <PaylasilabilirKutlama kutlama={kutlama} />
      </PaylasimModal>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.6)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  konfettiContainer: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    overflow: 'hidden',
  },
  konfettiParca: {
    position: 'absolute',
    width: 10,
    height: 10,
    borderRadius: 2,
  },
  kartContainer: {
    width: EKRAN_GENISLIGI * 0.85,
    borderRadius: BOYUTLAR.YUVARLATMA_BUYUK * 2,
    padding: BOYUTLAR.PADDING_BUYUK * 1.5,
    alignItems: 'center',
    borderWidth: 3,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.3,
    shadowRadius: 20,
    elevation: 10,
  },
  animasyonContainer: {
    position: 'absolute',
    top: -40,
    width: 200,
    height: 200,
  },
  lottieAnimasyon: {
    width: '100%',
    height: '100%',
  },
  ikonContainer: {
    width: 100,
    height: 100,
    borderRadius: 50,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 4,
    marginBottom: BOYUTLAR.MARGIN_BUYUK,
    marginTop: 80,
  },
  ikon: {
    fontSize: 48,
  },
  baslik: {
    fontSize: BOYUTLAR.FONT_BASLIK,
    fontWeight: 'bold',
    textAlign: 'center',
    marginBottom: BOYUTLAR.MARGIN_ORTA,
  },
  mesaj: {
    fontSize: BOYUTLAR.FONT_ORTA,
    textAlign: 'center',
    lineHeight: 24,
    marginBottom: BOYUTLAR.MARGIN_BUYUK,
  },
  ekstraBilgi: {
    paddingHorizontal: BOYUTLAR.PADDING_ORTA,
    paddingVertical: BOYUTLAR.PADDING_KUCUK,
    borderRadius: BOYUTLAR.YUVARLATMA_ORTA,
    borderWidth: 1,
    marginBottom: BOYUTLAR.MARGIN_ORTA,
  },
  ekstraBilgiMetin: {
    fontSize: BOYUTLAR.FONT_NORMAL,
    fontWeight: '600',
  },
  // Buton satiri: Paylaşın (sol) + Devam edin (sağ)
  butonSatiri: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: BOYUTLAR.MARGIN_ORTA,
    width: '100%',
  },
  paylasButon: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: BOYUTLAR.PADDING_ORTA,
    borderRadius: BOYUTLAR.YUVARLATMA_BUYUK,
    borderWidth: 2,
    marginRight: BOYUTLAR.MARGIN_KUCUK,
  },
  paylasIkon: {
    marginRight: 6,
  },
  paylasButonMetin: {
    fontSize: BOYUTLAR.FONT_ORTA,
    fontWeight: '700',
  },
  devamButon: {
    flex: 1.3,
    paddingVertical: BOYUTLAR.PADDING_ORTA,
    borderRadius: BOYUTLAR.YUVARLATMA_BUYUK,
    alignItems: 'center',
    justifyContent: 'center',
  },
  devamButonMetin: {
    fontSize: BOYUTLAR.FONT_ORTA,
    fontWeight: 'bold',
  },
});
