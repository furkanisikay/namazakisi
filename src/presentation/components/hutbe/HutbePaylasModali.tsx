/** Hutbeden bir söz, cami sahnesinin üstünde görsel olarak gönderilir (evde kalanlar, çocuklar). */
import * as React from 'react';
import { useRef, useState } from 'react';
import { Image, Modal, Text, TouchableOpacity, View, useWindowDimensions, type ViewInstance } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import FontAwesome5 from '@expo/vector-icons/FontAwesome5';
import { useDonanimGeriTusu } from '../../hooks/useDonanimGeriTusu';
import { useMetin } from '../../hooks/useMetin';
import { ayetGorseliniPaylas } from '../gununAyeti/AyetGorseli';
import { kisaBildirimGoster } from '../common/KisaBildirim';
import { HutbeDugmesi } from './HutbeDugmesi';
import { HutbeSahnesi } from './HutbeSahnesi';
import { hutbeYazisi } from './hutbeYazisi';

/** İki temada da koyu: sayfanın durum çubuğu beyazdır, açık zeminde saat okunmaz. */
const ZEMIN_RENGI = '#0B3D2A';

interface Props {
  gorunur: boolean;
  onKapat: () => void;
  soz: string;
  /** Hutbenin konusu ve tarihi; ayet ya da hadisse kendi künyesi. */
  kunye: string;
  yaziTipi?: string;
}

export const HutbePaylasModali: React.FC<Props> = ({ gorunur, onKapat, soz, kunye, yaziTipi }) => {
  const s = useMetin();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const gorsel = useRef<ViewInstance>(null);
  const [mesgul, setMesgul] = useState(false);
  useDonanimGeriTusu(gorunur, onKapat);

  // Dik kare (4:5): mesajlaşmada kırpılmadan görünür.
  const g = Math.min(width - 40, 440, (height - insets.top - insets.bottom - 200) * 0.8);
  const y = g * 1.25;
  const boy = soz.length > 260 ? 0.042 : soz.length > 150 ? 0.05 : 0.064;

  const gonder = async () => {
    setMesgul(true);
    const oldu = await ayetGorseliniPaylas(gorsel.current, s.hutbe.gonderin).catch(() => false);
    setMesgul(false);
    if (oldu) onKapat();
    else kisaBildirimGoster(s.gununAyeti.sayfa.paylasilamadi, true);
  };

  return (
    <Modal visible={gorunur} transparent statusBarTranslucent animationType="fade" onRequestClose={onKapat}>
      <View style={{ flex: 1, backgroundColor: ZEMIN_RENGI, paddingTop: insets.top + 8, paddingBottom: insets.bottom + 16, paddingHorizontal: 20 }}>
        <TouchableOpacity onPress={onKapat} accessibilityRole="button" accessibilityLabel={s.ortak.kapatin} style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center', marginStart: -10 }}>
          <FontAwesome5 name="times" size={20} color="#FFFFFF" />
        </TouchableOpacity>
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
          <View ref={gorsel} collapsable={false} style={{ width: g, height: y }}>
            <HutbeSahnesi genislik={g} yukseklik={y}>
              <View style={{ paddingHorizontal: g * 0.08, paddingTop: g * 0.08 }}>
                <Text allowFontScaling={false} rakamKoru adjustsFontSizeToFit numberOfLines={11} style={[hutbeYazisi(yaziTipi), { maxHeight: y * 0.56, fontSize: g * boy, lineHeight: g * boy * 1.4, color: '#FFFFFF' }]}>
                  {soz}
                </Text>
                <View style={{ marginTop: g * 0.03, flexDirection: 'row', alignItems: 'center', gap: g * 0.03 }}>
                  <Text allowFontScaling={false} rakamKoru style={{ flex: 1, fontSize: g * 0.034, fontWeight: '600', color: '#FFFFFF' }}>
                    {kunye}
                  </Text>
                  <View style={{ flexDirection: 'row', alignItems: 'center', borderRadius: g * 0.05, paddingHorizontal: g * 0.025, paddingVertical: g * 0.012, backgroundColor: 'rgba(11,61,42,0.85)' }}>
                    <Image source={require('../../../../assets/logo-kucuk.webp')} fadeDuration={0} style={{ width: g * 0.055, height: g * 0.055, borderRadius: g * 0.014 }} />
                    <Text allowFontScaling={false} style={{ marginStart: 6, fontSize: g * 0.034, fontWeight: '600', color: '#FFFFFF' }}>
                      {s.ortak.marka}
                    </Text>
                  </View>
                </View>
              </View>
            </HutbeSahnesi>
          </View>
        </View>
        <HutbeDugmesi testID="hutbe-gonder" ana ikon="share-alt" etiket={s.hutbe.gonderin} mesgul={mesgul} onPress={() => void gonder()} />
      </View>
    </Modal>
  );
};
