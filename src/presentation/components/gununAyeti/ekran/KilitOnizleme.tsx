/**
 * Ayetin duvar kâğıdında gerçekte nasıl duracağı: `tam` kipte ekranı kaplar, `duzenle` kipinde panelin
 * üstünde bir telefon gibi küçülür ve yazısı parmakla taşınır. Çizim duvar kâğıdıyla aynı bileşendir.
 */
import * as React from 'react';
import { Animated, Dimensions, PanResponder, Pressable, StyleSheet, Text, View } from 'react-native';
import FontAwesome5 from '@expo/vector-icons/FontAwesome5';
import { useRenkler } from '../../../../core/theme';
import { bicim } from '../../../../core/dil/aktifDil';
import { saatMetni } from '../../../../core/anaEkran/vakitAraligi';
import { duvarRenkleri, duvarYazisiYeri, etkinSaatAlani, istenenMerkez, surukleMerkezi } from '../../../../core/icerik/duvarCizimi';
import type { DuvarEkrani, DuvarPlatformu } from '../../../../core/icerik/duvarTasarimi';
import type { DuvarKagidiAyari } from '../../../../core/icerik/gununAyetiYuku';
import { useHareketAzalt } from '../../../hooks/useHareketAzalt';
import { useMetin } from '../../../hooks/useMetin';
import { DuvarOnizleme, type DuvarOnizlemeProps, type DuvarYerlesimi } from '../duvar/DuvarOnizleme';
import { yaziYanPayi } from '../duvar/DuvarYazisi';
import { CEKMECE, PANEL_SURESI } from './AltPanel';

export type OnizlemeKipi = 'kapali' | 'tam' | 'duzenle';

interface Props extends Pick<DuvarOnizlemeProps, 'ayar' | 'ayet' | 'foto' | 'yaziTipleri'> {
  kip: OnizlemeKipi;
  platform: DuvarPlatformu;
  genislik: number;
  yukseklik: number;
  /** Küçülen önizlemenin üstünde ve altında kalan yer (dp). */
  ustPay: number;
  altPay: number;
  onKapat: () => void;
  /** Kendiliğinden kapanmayan önizlemede kapatma düğmesi görünür (dokunuş yine her yerde kapatır). */
  kapatmaGoster?: boolean;
  /** Sürüklenen yazının yeni yeri; `bitti` parmak kalkınca. */
  onYazi: (yazi: Partial<DuvarKagidiAyari['yazi']>, bitti: boolean) => void;
}

export const KilitOnizleme: React.FC<Props> = ({ kip, platform, genislik, yukseklik, ustPay, altPay, onKapat, kapatmaGoster = false, onYazi, ...cizim }) => {
  const renkler = useRenkler();
  const s = useMetin();
  const azalt = useHareketAzalt();
  const { ayar } = cizim;
  const ekran: DuvarEkrani = ayar.yer === 'ana' ? 'ana' : 'kilit';
  // Gerçek ekranın ölçüsü: tablette bölmede açılsa da oran bozulmaz.
  const { width: g, height: y } = Dimensions.get('screen');
  const [takili, setTakili] = React.useState(false);
  const [yer, setYer] = React.useState<DuvarYerlesimi | null>(null);
  const gorunme = React.useRef(new Animated.Value(0)).current;
  const kuculme = React.useRef(new Animated.Value(0)).current;
  const acik = kip !== 'kapali';
  const duzenle = kip === 'duzenle';
  if (acik && !takili) setTakili(true);

  React.useEffect(() => {
    if (!takili) return;
    const bitince = () => {
      if (!acik) setTakili(false);
    };
    if (azalt) {
      gorunme.setValue(acik ? 1 : 0);
      if (acik) kuculme.setValue(duzenle ? 1 : 0);
      bitince();
      return;
    }
    Animated.parallel([
      Animated.timing(gorunme, { toValue: acik ? 1 : 0, duration: acik ? 260 : 200, useNativeDriver: true }),
      ...(acik ? [Animated.timing(kuculme, { toValue: duzenle ? 1 : 0, duration: PANEL_SURESI, easing: CEKMECE, useNativeDriver: true })] : []),
    ]).start(({ finished }) => {
      if (finished) bitince();
    });
  }, [takili, acik, duzenle, azalt, gorunme, kuculme]);

  const tamOlcek = Math.min(genislik / g, yukseklik / y);
  const kucukOlcek = Math.max(0.1, Math.min(tamOlcek, (yukseklik - ustPay - altPay) / y));
  const ortala = (yukseklik - y) / 2;
  const kucukKayma = ustPay + (yukseklik - ustPay - altPay) / 2 - yukseklik / 2;

  const anlik = React.useRef({ ayar, yer, ekran, platform, boy: 1, onYazi, duzenle, bas: 0, son: null as number | null });
  anlik.current = { ...anlik.current, ayar, yer, ekran, platform, boy: y * kucukOlcek, onYazi, duzenle };
  const tasi = (merkez: number, bitti: boolean) => anlik.current.onYazi({ [anlik.current.ekran === 'kilit' ? 'kilitY' : 'anaY']: merkez }, bitti);
  const suruklenen = React.useMemo(() => {
    const birak = () => {
      const a = anlik.current;
      if (a.son !== null) tasi(a.son, true);
      a.son = null;
    };
    return PanResponder.create({
      onMoveShouldSetPanResponder: (_e, h) => anlik.current.duzenle && Math.abs(h.dy) > 3,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: () => {
        const a = anlik.current;
        a.bas = a.yer ? a.yer.ust + a.yer.yukseklik / 2 : istenenMerkez(a.ayar, a.ekran, a.platform);
      },
      onPanResponderMove: (_e, h) => {
        const a = anlik.current;
        a.son = surukleMerkezi(a.bas + h.dy / a.boy, a.yer?.yukseklik ?? 0, a.platform, a.ekran, a.ayar.saatAlani).merkez;
        tasi(a.son, false);
      },
      onPanResponderRelease: birak,
      onPanResponderTerminate: birak,
    });
  }, []);

  if (!takili) return null;

  const renk = duvarRenkleri(ayar).metin;
  const saatAlani = etkinSaatAlani(ayar, ekran, platform);
  const simdi = new Date();
  const b = g / 412;
  const m = s.gununAyeti;
  const pay = yaziYanPayi(ayar);

  return (
    <Animated.View style={[StyleSheet.absoluteFill, { opacity: gorunme }]}>
      <Pressable
        testID="gunun-ayeti-onizleme"
        onPress={duzenle ? undefined : onKapat}
        accessible={!duzenle}
        accessibilityRole="button"
        accessibilityLabel={`${m.ayar.onizlemeErisim}. ${s.ortak.kapatin}`}
        style={[StyleSheet.absoluteFill, { overflow: 'hidden', backgroundColor: renkler.arkaplan }]}
      >
        <Animated.View
          testID="gunun-ayeti-yazi-tasi"
          accessible={duzenle}
          accessibilityRole="adjustable"
          accessibilityLabel={`${m.ayar.onizlemeErisim}. ${m.ekran.surukleyin}`}
          accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
          onAccessibilityAction={(e) => {
            const h = yer?.yukseklik ?? 0;
            const simdiki = duvarYazisiYeri(istenenMerkez(ayar, ekran, platform), h, platform, ekran, ayar.saatAlani).merkez;
            tasi(surukleMerkezi(simdiki + (e.nativeEvent.actionName === 'increment' ? -0.03 : 0.03), h, platform, ekran, ayar.saatAlani).merkez, true);
          }}
          {...suruklenen.panHandlers}
          style={{
            position: 'absolute',
            left: (genislik - g) / 2,
            top: ortala,
            width: g,
            height: y,
            borderRadius: duzenle || tamOlcek < 1 ? 44 * b : 0,
            overflow: 'hidden',
            transform: [
              { translateY: kuculme.interpolate({ inputRange: [0, 1], outputRange: [0, kucukKayma] }) },
              { scale: kuculme.interpolate({ inputRange: [0, 1], outputRange: [tamOlcek, kucukOlcek] }) },
            ],
          }}
        >
          <DuvarOnizleme {...cizim} genislik={g} yukseklik={y} ekran={ekran} platform={platform} kimlik="kilit-onizleme" onYerlesim={setYer}>
            {saatAlani ? (
              <View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, top: saatAlani[0] * y, height: (saatAlani[1] - saatAlani[0]) * y, alignItems: 'center', justifyContent: 'center' }}>
                <FontAwesome5 name="lock" size={18 * b} color={renk} solid />
                <Text allowFontScaling={false} style={{ marginTop: 6 * b, fontSize: 88 * b, lineHeight: 100 * b, fontWeight: '300', color: renk }}>
                  {saatMetni(simdi)}
                </Text>
                <Text allowFontScaling={false} style={{ fontSize: 17 * b, fontWeight: '500', color: renk }}>
                  {bicim(m.sayfa.tarih, { gunAdi: s.tarih.gunler[simdi.getDay()], gun: simdi.getDate(), ay: s.tarih.aylar[simdi.getMonth()] })}
                </Text>
              </View>
            ) : null}
            {duzenle && yer ? (
              <View
                pointerEvents="none"
                style={{ position: 'absolute', left: pay * g - 10, right: pay * g - 10, top: yer.ust * y - 12, height: yer.yukseklik * y + 24, borderRadius: 18, borderWidth: 2, borderStyle: 'dashed', borderColor: renk }}
              />
            ) : null}
          </DuvarOnizleme>
        </Animated.View>
        {kapatmaGoster && kip === 'tam' ? (
          <View testID="gunun-ayeti-onizleme-kapat" pointerEvents="none" style={{ position: 'absolute', end: 14, top: ustPay, width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: `${renk}24` }}>
            <FontAwesome5 name="times" size={17} color={renk} />
          </View>
        ) : null}
      </Pressable>
    </Animated.View>
  );
};
