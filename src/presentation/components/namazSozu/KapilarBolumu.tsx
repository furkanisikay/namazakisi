/**
 * Anlam kapıları (İlerleme'nin başı). Kapı güne ya da sayıya değil, sözlerinin anlamı görülünce açılır.
 * Kapalı kapının altından sızan ışık görülen sözlerle yükselir; açılınca içerisi görünür.
 */
import * as React from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import FontAwesome5 from '@expo/vector-icons/FontAwesome5';
import { LinearGradient } from 'expo-linear-gradient';
import { NamazAdi } from '../../../core/constants/UygulamaSabitleri';
import { sozlerBasligi, type KapiId } from '../../../core/namazSozu/namazSozu';
import { useRenkler } from '../../../core/theme';
import { useNamazKapilari } from '../../hooks/useNamazSozu';
import { BolumBasligi } from '../ortak/BolumBasligi';
import { KapiAyrintisi } from './KapiAyrintisi';
import { kediGorseli, SAHNE_RENKLERI } from './kediGorselleri';

export const KapilarBolumu: React.FC = () => {
  const renkler = useRenkler();
  const { kapilar, gorulen } = useNamazKapilari();
  const [secilen, setSecilen] = React.useState<KapiId | null>(null);

  return (
    <View testID="kapilar-bolumu">
      <BolumBasligi metin={sozlerBasligi()} ikon="door-open" />
      <View style={stil.izgara}>
        {kapilar.map((k) => (
          <Pressable
            key={k.id}
            onPress={() => setSecilen(k.id)}
            accessibilityRole="button"
            accessibilityLabel={`${k.ad}, ${k.gorulen}/${k.sozler.length}`}
            style={stil.hucre}
            testID={`kapi-${k.id}`}
          >
            <View style={[stil.kemer, { borderColor: k.acik ? SAHNE_RENKLERI.altin : renkler.sinir }]}>
              {k.acik ? (
                <Image source={kediGorseli('oda', NamazAdi.Ogle)} style={stil.ic} fadeDuration={0} />
              ) : (
                <>
                  <LinearGradient
                    colors={['#f4cd8400', '#f4cd84cc']}
                    style={[stil.isik, { height: `${Math.max(6, (k.gorulen / k.sozler.length) * 100)}%` }]}
                  />
                  <View style={stil.kanatCizgisi} />
                  {(['left', 'right'] as const).map((yan) => (
                    <React.Fragment key={yan}>
                      <View style={[stil.pano, stil.ustPano, { [yan]: '9%' }, yan === 'left' ? { borderTopLeftRadius: 40 } : { borderTopRightRadius: 40 }]} />
                      <View style={[stil.pano, stil.altPano, { [yan]: '9%' }]} />
                      <View style={[stil.tokmak, { [yan]: '40%' }]} />
                    </React.Fragment>
                  ))}
                </>
              )}
            </View>
            <Text style={[stil.ad, { color: renkler.metin }]} numberOfLines={2} maxFontSizeMultiplier={1.3}>{k.ad}</Text>
            {k.acik ? (
              <FontAwesome5 name="check" size={11} color={renkler.birincil} />
            ) : (
              <Text style={{ fontSize: 12, color: renkler.metinIkincil }}>{`${k.gorulen}/${k.sozler.length}`}</Text>
            )}
          </Pressable>
        ))}
      </View>
      <KapiAyrintisi
        kapi={kapilar.find((k) => k.id === secilen) ?? null}
        gorulen={gorulen}
        vakit={NamazAdi.Ogle}
        onKapat={() => setSecilen(null)}
      />
    </View>
  );
};

const stil = StyleSheet.create({
  izgara: { flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -4 },
  hucre: { width: '25%', paddingHorizontal: 4, paddingBottom: 14, alignItems: 'center' },
  kemer: {
    width: '100%', aspectRatio: 0.72, borderWidth: 2, overflow: 'hidden', backgroundColor: '#2a1c14',
    borderTopLeftRadius: 60, borderTopRightRadius: 60, borderBottomLeftRadius: 6, borderBottomRightRadius: 6,
  },
  ic: { position: 'absolute', left: 0, top: '-20%', width: '100%', height: '140%' },
  isik: { position: 'absolute', left: 0, right: 0, bottom: 0 },
  kanatCizgisi: { position: 'absolute', top: 0, bottom: 0, left: '50%', width: 1, backgroundColor: '#00000080' },
  pano: { position: 'absolute', width: '33%', borderWidth: 1, borderColor: '#f4cd8459', backgroundColor: '#ffffff0a' },
  ustPano: { top: '9%', height: '40%' },
  altPano: { bottom: '9%', height: '32%' },
  tokmak: { position: 'absolute', top: '53%', width: 6, height: 6, borderRadius: 3, backgroundColor: SAHNE_RENKLERI.altin },
  ad: { fontSize: 13, fontWeight: '600', textAlign: 'center', marginTop: 6 },
});
