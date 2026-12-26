/** Bir anlam kapısının içi: o duruşta söylenen sözler, okunuşu ve anlamı. Kapı yeni açıldıysa bunu da söyler. */
import * as React from 'react';
import { Image, Modal, Pressable, ScrollView, StatusBar, StyleSheet, Text, View } from 'react-native';
import FontAwesome5 from '@expo/vector-icons/FontAwesome5';
import { LinearGradient } from 'expo-linear-gradient';
import { SAHNE_TR } from '../../../core/data/fatihaKonusmasi';
import { aktifDil } from '../../../core/dil/aktifDil';
import type { GorulenSozler, Kapi, NamazSozu } from '../../../core/namazSozu/namazSozu';
import { useDonanimGeriTusu } from '../../hooks/useDonanimGeriTusu';
import { useMetin } from '../../hooks/useMetin';
import { sagaYasliMetin } from '../common/yon';
import { useArapcaYaziTipi } from '../gununAyeti/AyetGorseli';
import { PaylasimModal } from '../Sharing/PaylasimModal';
import { kediGorseli, SAHNE_RENKLERI } from './kediGorselleri';

interface Props {
  kapi: Kapi | null;
  gorulen: GorulenSozler;
  vakit: string;
  yeniAcildi?: boolean;
  onKapat: () => void;
}

export const KapiAyrintisi: React.FC<Props> = ({ kapi, gorulen, vakit, yeniAcildi = false, onKapat }) => {
  const m = useMetin().seri;
  const yaziTipi = useArapcaYaziTipi();
  const [paylasilan, setPaylasilan] = React.useState<NamazSozu | null>(null);
  useDonanimGeriTusu(!!kapi && !paylasilan, onKapat);
  if (!kapi) return null;

  return (
    <Modal visible animationType="fade" transparent statusBarTranslucent onRequestClose={onKapat}>
      <View style={stil.zemin}>
        <StatusBar barStyle="light-content" />
        <Image source={kediGorseli('oda', vakit)} style={stil.resim} fadeDuration={0} />
        <View style={stil.perde} />
        <ScrollView contentContainerStyle={stil.icerik} testID="kapi-ayrintisi">
          <Text style={stil.baslik} accessibilityRole="header">{kapi.ad}</Text>
          <Text style={stil.altBaslik}>
            {yeniAcildi && aktifDil() === 'tr' ? SAHNE_TR.kapiAcildi : `${kapi.gorulen}/${kapi.sozler.length}`}
          </Text>
          {kapi.sozler.map((s) => (
            <View key={s.id} style={stil.soz}>
              <View style={stil.sozUst}>
                <Text style={stil.an}>{s.an}</Text>
                {gorulen[s.id] ? <FontAwesome5 name="check" size={12} color={SAHNE_RENKLERI.altin} /> : null}
                <Pressable
                  onPress={() => setPaylasilan(s)}
                  accessibilityRole="button"
                  accessibilityLabel={`${m.kutlama.paylasin}: ${s.anlam}`}
                  style={stil.paylas}
                  testID={`soz-paylas-${s.id}`}
                >
                  <FontAwesome5 name="share-alt" size={16} color={SAHNE_RENKLERI.metin} />
                </Pressable>
              </View>
              {/* rakamKoru: kaynak metin birebir. */}
              <Text rakamKoru style={[stil.arapca, sagaYasliMetin(), { fontFamily: yaziTipi }]}>{s.arapca}</Text>
              {s.okunus ? <Text style={stil.okunus}>{s.okunus}</Text> : null}
              <Text style={stil.anlam}>{s.anlam}</Text>
              {s.kaynak ? <Text style={stil.kaynak}>{s.kaynak}</Text> : null}
            </View>
          ))}
        </ScrollView>
        <Pressable onPress={onKapat} accessibilityRole="button" accessibilityLabel={m.paylasim.kapat} style={stil.kapat} testID="kapi-ayrintisi-kapat">
          <FontAwesome5 name="times" size={18} color={SAHNE_RENKLERI.metin} />
        </Pressable>
      </View>
      <PaylasimModal gorunur={!!paylasilan} onKapat={() => setPaylasilan(null)}>
        {paylasilan ? <PaylasilabilirSoz soz={paylasilan} vakit={vakit} /> : null}
      </PaylasimModal>
    </Modal>
  );
};

/** Paylaşım kartı yalnız sözü taşır: kişinin sayısı, rozeti ya da serisi yok. */
const PaylasilabilirSoz: React.FC<{ soz: NamazSozu; vakit: string }> = ({ soz, vakit }) => {
  const marka = useMetin().ortak.marka;
  return (
    <View style={stil.kart}>
      <Image source={kediGorseli('otur', vakit)} style={stil.resim} fadeDuration={0} />
      <LinearGradient colors={['#0b102000', '#0b1020f2']} style={stil.kartMetni}>
        <Text style={stil.an} allowFontScaling={false}>{soz.an}</Text>
        <Text style={[stil.kartAnlam, soz.anlam.length > 120 && stil.kartUzun]} allowFontScaling={false}>{soz.anlam}</Text>
        {soz.kaynak ? <Text style={stil.kaynak} allowFontScaling={false}>{soz.kaynak}</Text> : null}
        <Text style={stil.kartMarka} allowFontScaling={false}>{marka}</Text>
      </LinearGradient>
    </View>
  );
};

const stil = StyleSheet.create({
  zemin: { flex: 1, backgroundColor: SAHNE_RENKLERI.zemin },
  resim: { ...StyleSheet.absoluteFill, width: '100%', height: '100%' },
  perde: { ...StyleSheet.absoluteFill, backgroundColor: '#0b1020d9' },
  icerik: { paddingHorizontal: 24, paddingTop: 100, paddingBottom: 48 },
  baslik: { color: SAHNE_RENKLERI.metin, fontSize: 32, fontWeight: '800' },
  altBaslik: { color: SAHNE_RENKLERI.altin, fontSize: 16, lineHeight: 22, marginTop: 4 },
  soz: { marginTop: 28 },
  sozUst: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 44 },
  an: { color: SAHNE_RENKLERI.altin, fontSize: 14, fontWeight: '600' },
  paylas: { marginStart: 'auto', width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  arapca: { color: SAHNE_RENKLERI.metin, fontSize: 24, lineHeight: 60, paddingBottom: 8, writingDirection: 'rtl' },
  okunus: { color: SAHNE_RENKLERI.ikincil, fontSize: 15, lineHeight: 22, marginTop: 8 },
  anlam: { color: SAHNE_RENKLERI.metin, fontSize: 18, lineHeight: 26, fontWeight: '600', marginTop: 8 },
  kaynak: { color: SAHNE_RENKLERI.ikincil, fontSize: 12, lineHeight: 17, marginTop: 8 },
  kapat: { position: 'absolute', top: 44, right: 16, width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: SAHNE_RENKLERI.cip },
  kart: { width: 236, height: 420, borderRadius: 24, overflow: 'hidden', justifyContent: 'flex-end' },
  kartMetni: { padding: 18, paddingTop: 72 },
  kartAnlam: { color: SAHNE_RENKLERI.metin, fontSize: 19, lineHeight: 25, fontWeight: '700', marginTop: 2 },
  kartUzun: { fontSize: 13, lineHeight: 18 },
  kartMarka: { color: SAHNE_RENKLERI.ikincil, fontSize: 11, marginTop: 10 },
});
