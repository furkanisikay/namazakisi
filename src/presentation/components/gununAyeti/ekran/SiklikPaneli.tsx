/** Ayetin değişme sıklığı: seyrekten sıka tek kaydırıcı; günün üstündeki noktalar ayetin geleceği saatlerdir. */
import * as React from 'react';
import { Platform, Text, View } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { useRenkler } from '../../../../core/theme';
import { GOK_SAHNELERI, type DuvarGogu } from '../../../../core/icerik/duvarTasarimi';
import { aktifNamazGunu, gununDilimleri, siradakiDilim, type AyetSikligi } from '../../../../core/icerik/gununAyeti';
import { koordinatImsakKaynagi, koordinatVakitBaslangiclari } from '../../../../core/icerik/gununAyetiYuku';
import { useAppSelector } from '../../../store/hooks';
import { useAktifDil, useMetin } from '../../../hooks/useMetin';
import { SOLDAN_SAGA } from '../../common/yon';
import { NotSatiri } from '../../ortak/NotSatiri';
import { Kaydirici } from '../duvar/Kaydirici';
import { useAyetSikligi } from '../duvar/useBugununAyeti';
import { siklikEtiketi, siradakiEtiketi, SIKLIK_SIRASI } from './ayetEtiketleri';
import { PanelBasligi } from './PanelParcalari';
import { ayetServisi } from './useDuvarAyari';

/** Günün renkleri: gece, seher, kuşluk, ikindi, akşam, gece (24 saatin kesri). */
const GUN_RENKLERI: readonly [number, DuvarGogu, number][] = [
  [0, 'yatsi', 0],
  [0.22, 'imsak', 1],
  [0.29, 'imsak', 3],
  [0.4, 'kusluk', 0],
  [0.58, 'kusluk', 0],
  [0.68, 'ikindi', 0],
  [0.76, 'aksam', 1],
  [0.84, 'yatsi', 0],
  [1, 'yatsi', 0],
];
const NOKTA = 14;

const gunKesri = (t: Date): number => (t.getHours() + t.getMinutes() / 60) / 24;

export const SiklikPaneli: React.FC<{ onKapat: () => void }> = ({ onKapat }) => {
  const renkler = useRenkler();
  const s = useMetin();
  const m = s.gununAyeti;
  const dil = useAktifDil();
  const kayitli = useAyetSikligi();
  const [secim, setSecim] = React.useState<AyetSikligi | null>(null);
  const siklik = secim ?? kayitli;
  const koordinat = useAppSelector((state) => state.konum.koordinatlar);
  const lat = koordinat?.lat ?? 0;
  const lng = koordinat?.lng ?? 0;
  const konumVar = lat !== 0 || lng !== 0;

  const { noktalar, siradaki } = React.useMemo(() => {
    const simdi = new Date();
    const imsak = koordinatImsakKaynagi({ lat, lng });
    const vakitler = koordinatVakitBaslangiclari({ lat, lng });
    return {
      siradaki: siradakiDilim(simdi, imsak, siklik, vakitler, dil),
      noktalar:
        typeof siklik === 'number'
          ? Array.from({ length: 24 / siklik }, (_, k) => (k * siklik) / 24)
          : gununDilimleri(aktifNamazGunu(simdi, imsak), imsak, siklik, vakitler, dil).map((d) => gunKesri(new Date(d.baslangicMs))),
    };
  }, [siklik, lat, lng, dil]);

  const kaydet = async (yeni: AyetSikligi) => {
    if (yeni === kayitli) return;
    const sv = ayetServisi();
    await sv.siklikKaydet(yeni);
    // Duvar kâğıdı kapalıysa native bir şey yazmaz; açıksa yeni ayet hemen görünür.
    if (Platform.OS === 'android') await sv.duvarKagidiniSimdiUygula();
  };

  const [cizgi, setCizgi] = React.useState(0);
  const boy = noktalar.length > 12 ? NOKTA * 0.62 : NOKTA;

  return (
    <View testID="gunun-ayeti-siklik">
      <PanelBasligi metin={m.ekran.siklikBaslik} onKapat={onKapat} />
      <Text testID="gunun-ayeti-siklik-ad" style={{ marginTop: 6, paddingHorizontal: 20, textAlign: 'center', fontSize: 28, fontWeight: '700', color: renkler.metin }}>
        {siklikEtiketi(siklik, s)}
      </Text>
      {siradaki ? <Text style={{ marginTop: 2, paddingHorizontal: 20, textAlign: 'center', fontSize: 14, color: renkler.metinIkincil }}>{siradakiEtiketi(siradaki, s)}</Text> : null}

      <View
        onLayout={(e) => setCizgi(e.nativeEvent.layout.width)}
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        style={[SOLDAN_SAGA, { height: 34, marginTop: 14, marginHorizontal: 26, justifyContent: 'center' }]}
      >
        {cizgi > 0 ? (
          <Svg width={cizgi} height={6}>
            <Defs>
              <LinearGradient id="gun-cizgisi" x1="0" y1="0" x2="1" y2="0">
                {GUN_RENKLERI.map(([konum, gok, durak]) => (
                  <Stop key={konum} offset={konum} stopColor={GOK_SAHNELERI[gok].gradyan[durak].renk} />
                ))}
              </LinearGradient>
            </Defs>
            <Rect width={cizgi} height={6} rx={3} fill="url(#gun-cizgisi)" />
          </Svg>
        ) : null}
        {noktalar.map((k) => (
          <View
            key={k}
            style={{ position: 'absolute', left: k * cizgi - boy / 2, top: 17 - boy / 2, width: boy, height: boy, borderRadius: boy / 2, borderWidth: boy > 10 ? 3 : 2, borderColor: renkler.birincil, backgroundColor: renkler.kartArkaplan }}
          />
        ))}
      </View>
      <View style={[SOLDAN_SAGA, { flexDirection: 'row', justifyContent: 'space-between', marginHorizontal: 20 }]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        {[m.ayar.zeminler.gece, s.vakit.adlar.ogle, m.ayar.zeminler.gece].map((ad, k) => (
          <Text key={k} style={{ fontSize: 12, color: renkler.metinIkincil }}>
            {ad}
          </Text>
        ))}
      </View>

      <View style={{ marginTop: 8, marginHorizontal: 18 }}>
        <Kaydirici
          testID="gunun-ayeti-siklik-kaydirici"
          etiket={m.ekran.siklikBaslik}
          etiketGizli
          degerMetni={siklikEtiketi(siklik, s)}
          deger={SIKLIK_SIRASI.indexOf(siklik)}
          min={0}
          max={SIKLIK_SIRASI.length - 1}
          adim={1}
          onDegistir={(k) => setSecim(SIKLIK_SIRASI[k])}
          onBirak={(k) => {
            kaydet(SIKLIK_SIRASI[k]).catch(() => setSecim(null));
          }}
        />
      </View>
      <View style={[SOLDAN_SAGA, { flexDirection: 'row', justifyContent: 'space-between', marginHorizontal: 20, marginBottom: 14 }]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <Text style={{ fontSize: 13, color: renkler.metinIkincil }}>{m.ekran.seyrek}</Text>
        <Text style={{ fontSize: 13, color: renkler.metinIkincil }}>{m.ekran.sik}</Text>
      </View>
      {/* Konum yoksa ayet günde bir değişir: sessiz sapma bırakılmaz. */}
      {siklik === 'vakit' && !konumVar ? <NotSatiri metin={s.seferilik.sayfa.konumBilinmiyor} tip="uyari" style={{ marginHorizontal: 20, marginBottom: 10 }} /> : null}
      {Platform.OS === 'ios' && siklik !== 'gun' ? <NotSatiri testID="gunun-ayeti-siklik-ios" metin={m.siklik.iosNot} style={{ marginHorizontal: 20, marginBottom: 10 }} /> : null}
    </View>
  );
};
