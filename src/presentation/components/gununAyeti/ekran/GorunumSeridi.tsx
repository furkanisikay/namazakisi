/** Görünüm şeridi: bir dokunuşla bütün ekranın görünümü değişir. Kareler gerçek sahnenin küçüğüdür. */
import * as React from 'react';
import { Image, ScrollView, Text, TouchableOpacity, View } from 'react-native';
import FontAwesome5 from '@expo/vector-icons/FontAwesome5';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { useRenkler } from '../../../../core/theme';
import { gokMu } from '../../../../core/icerik/duvarCizimi';
import { DUVAR_GOKLERI, GOK_SAHNELERI } from '../../../../core/icerik/duvarTasarimi';
import { VARSAYILAN_DUVAR_AYARI, type DuvarKagidiAyari, type DuvarZemini } from '../../../../core/icerik/gununAyetiYuku';
import { useHareketAzalt } from '../../../hooks/useHareketAzalt';
import { useMetin } from '../../../hooks/useMetin';
import { DuvarSahnesi, type FotoKaynagi } from '../duvar/DuvarSahnesi';
import { zeminEtiketi } from '../duvar/duvarEtiketleri';

export type Gorunum = 'vakit' | DuvarZemini;
const SIRA: readonly Gorunum[] = ['vakit', 'imsak', 'kusluk', 'ikindi', 'aksam', 'yatsi', 'gece', 'kagit', 'palet', 'foto'];
const G = 58;
const Y = 74;
const KARE_G = 70;
const ARALIK = 4;
const KENAR = 12;

export const seciliGorunum = (a: DuvarKagidiAyari): Gorunum => (a.vakteUysun && gokMu(a.zemin) ? 'vakit' : a.zemin);

/** Beş vaktin göğü yan yana. */
const VakitlerKaresi: React.FC = () => {
  const dilim = G / DUVAR_GOKLERI.length;
  return (
    <Svg width={G} height={Y}>
      <Defs>
        {DUVAR_GOKLERI.map((g) => (
          <LinearGradient key={g} id={`serit-${g}`} x1="0" y1="0" x2="0" y2="1">
            {GOK_SAHNELERI[g].gradyan.map((d) => (
              <Stop key={d.konum} offset={d.konum} stopColor={d.renk} />
            ))}
          </LinearGradient>
        ))}
      </Defs>
      {DUVAR_GOKLERI.map((g, i) => (
        <Rect key={g} x={i * dilim} y={0} width={dilim + 0.5} height={Y} fill={`url(#serit-${g})`} />
      ))}
    </Svg>
  );
};

interface Props {
  secili: Gorunum;
  foto: FotoKaynagi | null;
  onSec: (g: Gorunum) => void;
}

export const GorunumSeridi: React.FC<Props> = React.memo(({ secili, foto, onSec }) => {
  const renkler = useRenkler();
  const s = useMetin();
  const m = s.gununAyeti;
  const azalt = useHareketAzalt();
  const serit = React.useRef<React.ComponentRef<typeof ScrollView>>(null);
  const [genislik, setGenislik] = React.useState(0);
  const ilk = React.useRef(true);

  React.useEffect(() => {
    if (!genislik) return;
    const x = KENAR + SIRA.indexOf(secili) * (KARE_G + ARALIK) - (genislik - KARE_G) / 2;
    serit.current?.scrollTo({ x: Math.max(0, x), animated: !ilk.current && !azalt });
    ilk.current = false;
  }, [secili, genislik, azalt]);

  const kare = (g: Gorunum) => {
    if (g === 'vakit') return <VakitlerKaresi />;
    if (g === 'foto')
      return foto ? <Image source={{ uri: foto.uri }} resizeMethod="resize" style={{ width: G, height: Y }} /> : <FontAwesome5 name="image" size={20} color={renkler.birincil} />;
    return <DuvarSahnesi genislik={G} yukseklik={Y} ayar={{ ...VARSAYILAN_DUVAR_AYARI, zemin: g, paletRenk: renkler.birincil }} kutu={null} susGoster={false} kimlik={`serit-${g}`} />;
  };

  return (
    <ScrollView
      ref={serit}
      horizontal
      showsHorizontalScrollIndicator={false}
      onLayout={(e) => setGenislik(e.nativeEvent.layout.width)}
      accessibilityRole="radiogroup"
      accessibilityLabel={m.ayar.zemin}
      contentContainerStyle={{ gap: ARALIK, paddingHorizontal: KENAR, paddingTop: 2, paddingBottom: 4 }}
    >
      {SIRA.map((g) => {
        const etiket = g === 'vakit' ? m.ekran.vakteUyar : zeminEtiketi(g, s);
        const bu = g === secili;
        return (
          <TouchableOpacity
            key={g}
            testID={`gorunum-${g}`}
            onPress={() => onSec(g)}
            accessibilityRole="radio"
            accessibilityState={{ selected: bu, checked: bu }}
            accessibilityLabel={g === 'foto' && bu ? `${etiket}. ${m.duvar.degistirin}` : etiket}
            activeOpacity={0.8}
            style={{ width: KARE_G, alignItems: 'center' }}
          >
            <View style={{ borderRadius: 20, borderWidth: 3, padding: 2, borderColor: bu ? renkler.birincil : 'transparent' }}>
              <View style={{ width: G, height: Y, borderRadius: 15, overflow: 'hidden', alignItems: 'center', justifyContent: 'center', backgroundColor: `${renkler.birincil}20` }}>
                {kare(g)}
              </View>
              {bu ? (
                <View style={{ position: 'absolute', right: -5, bottom: -5, width: 22, height: 22, borderRadius: 11, alignItems: 'center', justifyContent: 'center', backgroundColor: renkler.birincil }}>
                  <FontAwesome5 name="check" size={10} color="#FFFFFF" />
                </View>
              ) : null}
            </View>
            <Text numberOfLines={3} style={{ marginTop: 5, marginHorizontal: -2, fontSize: 12, fontWeight: '600', textAlign: 'center', color: bu ? renkler.metin : renkler.metinIkincil }}>
              {etiket}
            </Text>
          </TouchableOpacity>
        );
      })}
    </ScrollView>
  );
});
GorunumSeridi.displayName = 'GorunumSeridi';
