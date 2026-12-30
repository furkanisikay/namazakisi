/** Ne gelsin (ayet, bilgi, ikisi, sırayla) ve ne sıklıkla değişsin: dört resimli seçenek, altında seyrekten sıka tek kaydırıcı; günün üstündeki noktalar ayetin geleceği saatlerdir. */
import * as React from 'react';
import { Platform, Text, TouchableOpacity, View } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { useRenkler } from '../../../../core/theme';
import { GOK_SAHNELERI, type DuvarGogu } from '../../../../core/icerik/duvarTasarimi';
import { aktifNamazGunu, gununDilimleri, GUNLUK_ICERIKLER, siradakiDilim, type AyetSikligi, type GunlukIcerik } from '../../../../core/icerik/gununAyeti';
import { koordinatImsakKaynagi, koordinatVakitBaslangiclari } from '../../../../core/icerik/gununAyetiYuku';
import { useAppSelector } from '../../../store/hooks';
import { useAktifDil, useMetin } from '../../../hooks/useMetin';
import { SOLDAN_SAGA } from '../../common/yon';
import { NotSatiri } from '../../ortak/NotSatiri';
import { Kaydirici } from '../duvar/Kaydirici';
import { useAyetSikligi, useGunlukIcerik } from '../duvar/useBugununAyeti';
import { icerikEtiketi, siklikEtiketi, siradakiEtiketi, SIKLIK_SIRASI } from './ayetEtiketleri';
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

/** Seçeneğin resmi: ayet yazı satırları, bilgi soru işaretidir; "Sırayla"da ikisi yan yana durur. */
export const IcerikResmi: React.FC<{ icerik: GunlukIcerik; renk: string }> = ({ icerik, renk }) => {
  const satirlar = (boylar: readonly number[]) => (
    <View style={{ alignItems: 'center', gap: 4 }}>
      {boylar.map((w, i) => (
        <View key={i} style={{ width: w, height: 3, borderRadius: 1.5, backgroundColor: renk }} />
      ))}
    </View>
  );
  const soru = (boy: number) => <Text allowFontScaling={false} style={{ fontSize: boy, lineHeight: boy * 1.15, fontWeight: '800', color: renk }}>?</Text>;
  if (icerik === 'ayet') return satirlar([30, 30, 18]);
  if (icerik === 'bilgi') return soru(26);
  if (icerik === 'ikisi')
    return (
      <View style={{ alignItems: 'center', gap: 2 }}>
        {satirlar([30, 18])}
        {soru(17)}
      </View>
    );
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
      {satirlar([15, 15, 9])}
      <View style={{ width: 1, height: 24, backgroundColor: renk, opacity: 0.4 }} />
      {soru(22)}
    </View>
  );
};

export const SiklikPaneli: React.FC<{ onKapat: () => void; onIcerik: () => void }> = ({ onKapat, onIcerik }) => {
  const renkler = useRenkler();
  const s = useMetin();
  const m = s.gununAyeti;
  const dil = useAktifDil();
  const kayitli = useAyetSikligi();
  const [secim, setSecim] = React.useState<AyetSikligi | null>(null);
  const siklik = secim ?? kayitli;
  const icerik = useGunlukIcerik();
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

  const icerikSec = async (yeni: GunlukIcerik) => {
    onIcerik();
    if (yeni === icerik) return;
    const sv = ayetServisi();
    await sv.icerikKaydet(yeni);
    if (Platform.OS === 'android') await sv.duvarKagidiniSimdiUygula();
  };

  const [cizgi, setCizgi] = React.useState(0);
  const boy = noktalar.length > 12 ? NOKTA * 0.62 : NOKTA;

  return (
    <View testID="gunun-ayeti-siklik">
      <PanelBasligi metin={m.ekran.siklikBaslik} onKapat={onKapat} />
      <View accessibilityRole="radiogroup" style={{ flexDirection: 'row', gap: 8, marginTop: 6, marginHorizontal: 16 }}>
        {GUNLUK_ICERIKLER.map((x) => {
          const secili = x === icerik;
          return (
            <TouchableOpacity
              key={x}
              testID={`gunun-ayeti-icerik-${x}`}
              onPress={() => void icerikSec(x).catch(() => undefined)}
              accessibilityRole="radio"
              accessibilityLabel={icerikEtiketi(x, s)}
              accessibilityState={{ selected: secili, checked: secili }}
              activeOpacity={0.8}
              style={{ flex: 1, minHeight: 84, paddingVertical: 8, paddingHorizontal: 2, borderRadius: 16, borderWidth: 1.5, alignItems: 'center', justifyContent: 'space-between', borderColor: secili ? renkler.birincil : renkler.sinir, backgroundColor: secili ? `${renkler.birincil}14` : renkler.arkaplan }}
            >
              <View style={{ height: 42, justifyContent: 'center' }}>
                <IcerikResmi icerik={x} renk={secili ? renkler.birincil : renkler.metinIkincil} />
              </View>
              <Text style={{ textAlign: 'center', fontSize: 13, fontWeight: secili ? '700' : '500', color: renkler.metin }}>{icerikEtiketi(x, s)}</Text>
            </TouchableOpacity>
          );
        })}
      </View>
      <Text testID="gunun-ayeti-siklik-ad" style={{ marginTop: 14, paddingHorizontal: 20, textAlign: 'center', fontSize: 24, fontWeight: '700', color: renkler.metin }}>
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
