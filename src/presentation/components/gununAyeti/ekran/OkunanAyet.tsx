/**
 * Ekranın ortasındaki ayet ya da bilgi (soru, dokununca cevabı ve kaynağı); "İkisi"nde bilgi ayetin altındadır.
 * Ayet: Arapça, meal ve künye verilen alana sığana kadar birlikte küçülür
 * (en az 13 punto; o da sığmazsa kaydırılır). Metin değişmez ve kesilmez.
 */
import * as React from 'react';
import { ScrollView, Text, TouchableOpacity, View, type LayoutChangeEvent } from 'react-native';
import FontAwesome5 from '@expo/vector-icons/FontAwesome5';
import { okumaKunyesi, type GununAyetiGorunumu } from '../../../../core/icerik/gununAyeti';
import { kontrastOrani } from '../../../../core/utils/kontrastOrani';
import { SECDE_AYETLERI } from '../../../../core/rehber/namazlar';
import { useAktifDil, useMetin } from '../../../hooks/useMetin';
import { YonluIkon } from '../../common/YonluIkon';
import { surumuKoru } from '../../metin/surumuKoru';

const ARAPCA = 36;
const MEAL = 21;
const MEAL_ADIMI = 0.55;
/** Son adım: meal 13,3; Arapça 22. */
const SON_ADIM = 14;
/** Bundan geniş ekranda (tablet, açık katlanır) yazı genişlikle büyür. */
const GENIS = 560;

interface Props {
  ayet: GununAyetiGorunumu;
  genislik: number;
  yukseklik: number;
  renk: string;
  /** Fotoğrafta yazının arkasındaki okunurluk perdesi. */
  perde?: { renk: string; opaklik: number } | null;
  arapcaTipi?: string;
  mealTipi?: string;
  /** Bilginin cevabı açık mı? */
  cevapAcik: boolean;
  onCevap: () => void;
  /** Açılan panel künyeyi tam yazar; alttaki satır panelin kenarında yarım kalmasın. */
  kunyeGizli?: boolean;
  onSecde: () => void;
  /** Yerleşen metnin yüksekliği (dp). */
  onBoy?: (boy: number) => void;
}

export const OkunanAyet: React.FC<Props> = ({ ayet, genislik, yukseklik, renk, perde, arapcaTipi, mealTipi, cevapAcik, onCevap, kunyeGizli, onSecde, onBoy }) => {
  const s = useMetin();
  const m = s.gununAyeti;
  const dil = useAktifDil();
  const anahtar = [ayet.ref, dil, genislik, yukseklik, arapcaTipi, mealTipi, cevapAcik].join('|');
  const [olcu, setOlcu] = React.useState({ anahtar, adim: 0, boy: 0 });
  const simdiki = olcu.anahtar === anahtar ? olcu : { anahtar, adim: 0, boy: 0 };
  const { adim, boy } = simdiki;
  const olcek = Math.min(1.5, Math.max(1, genislik / GENIS));
  const meal = (MEAL - adim * MEAL_ADIMI) * olcek;
  const arapca = (ARAPCA - adim) * olcek;
  const secdeAyeti = SECDE_AYETLERI.some(([sure, no]) => ayet.ref === `${sure}:${no}`);

  /** Soru ve altında düğme ya da cevap; cevabın altında kaynağı. */
  const bilgi = (soru: string, cevap: string | null, kaynak: string, boyut: number) => (
    <>
      <Text style={{ fontFamily: mealTipi, fontSize: boyut, lineHeight: boyut * 1.4, fontWeight: '600', textAlign: 'center', color: renk }}>{soru}</Text>
      {cevapAcik ? (
        <View accessibilityLiveRegion="polite" style={{ marginTop: 14 }}>
          <Text testID="gunun-ayeti-cevap" style={{ fontFamily: mealTipi, fontSize: Math.min(meal, boyut), lineHeight: Math.min(meal, boyut) * 1.45, textAlign: 'center', color: renk }}>
            {cevap}
          </Text>
          <Text style={{ marginTop: 10, fontSize: 12, textAlign: 'center', color: renk, opacity: kunyeGizli ? 0 : 1 }}>{kaynak}</Text>
        </View>
      ) : (
        <TouchableOpacity
          testID="gunun-ayeti-cevabi-gor"
          onPress={onCevap}
          accessibilityRole="button"
          activeOpacity={0.7}
          style={{ minHeight: 44, marginTop: 16, paddingHorizontal: 22, borderRadius: 22, borderWidth: 1.5, borderColor: renk, justifyContent: 'center' }}
        >
          <Text style={{ fontSize: 15, fontWeight: '600', color: renk }}>{m.bilgi.cevap}</Text>
        </TouchableOpacity>
      )}
    </>
  );

  const olc = (e: LayoutChangeEvent) => {
    const h = e.nativeEvent.layout.height;
    if (h > yukseklik && adim < SON_ADIM) {
      // Alan yaklaşık puntonun karesiyle büyür: sığacak adıma tek seferde yaklaşılır.
      const hedef = Math.floor((MEAL - (meal / olcek) * Math.sqrt(yukseklik / h)) / MEAL_ADIMI);
      setOlcu({ anahtar, adim: Math.min(SON_ADIM, Math.max(adim + 1, hedef)), boy: 0 });
      return;
    }
    setOlcu({ anahtar, adim, boy: h });
    onBoy?.(h);
  };

  return (
    <ScrollView
      style={{ height: yukseklik }}
      contentContainerStyle={{ minHeight: yukseklik, justifyContent: 'center' }}
      scrollEnabled={boy > yukseklik}
      showsVerticalScrollIndicator={boy > yukseklik}
      persistentScrollbar
      indicatorStyle={kontrastOrani(renk, '#FFFFFF') > 4.5 ? 'black' : 'white'}
      alwaysBounceVertical={false}
    >
      {/* Anahtar: aynı yükseklikte kalan adımda da onLayout gelsin. */}
      <View key={`${anahtar}#${adim}`} testID="gunun-ayeti-kart" onLayout={olc} style={{ paddingHorizontal: 30, alignItems: 'center', opacity: boy ? 1 : 0 }}>
        {perde ? <View pointerEvents="none" style={{ position: 'absolute', top: 0, bottom: 0, left: 14, right: 14, borderRadius: 22, backgroundColor: perde.renk, opacity: perde.opaklik }} /> : null}
        {ayet.soru ? (
          bilgi(ayet.soru, ayet.meal, ayet.mealKaynagi ?? ayet.kisaKunye, meal * 1.2)
        ) : (
          <>
            {/* rakamKoru: Tanzil metni birebir; metin kapısı (rakam, Urduca yazı tipi) dokunmaz.
                key: Android'de rengi güncellenen Text taşan kesrayı yeniden kesiyor; yeniden kurulur. */}
            <Text key={renk} rakamKoru style={{ fontFamily: arapcaTipi, fontSize: arapca, lineHeight: arapca * 1.9, overflow: 'visible', textAlign: 'center', writingDirection: 'rtl', color: renk }}>
              {ayet.ar}
            </Text>
            <Text style={{ marginTop: 14, fontFamily: ayet.meal ? mealTipi : undefined, fontSize: ayet.meal ? meal : 14, lineHeight: ayet.meal ? meal * 1.45 : 20, textAlign: 'center', color: renk }}>
              {ayet.meal ?? m.sayfa.mealYok}
            </Text>
            <Text style={{ marginTop: 16, fontSize: 14, fontWeight: '600', textAlign: 'center', color: renk, opacity: kunyeGizli ? 0 : 1 }}>{okumaKunyesi(ayet.ref, dil)}</Text>
            {ayet.mealKaynagi ? (
              <Text style={{ marginTop: 3, fontSize: 12, textAlign: 'center', color: renk, opacity: kunyeGizli ? 0 : 1 }}>{surumuKoru(ayet.mealKaynagi, ayet.mealSurumu)}</Text>
            ) : null}
          </>
        )}
        {secdeAyeti ? (
          <TouchableOpacity testID="gunun-ayeti-secde" onPress={onSecde} accessibilityRole="button" accessibilityHint={s.rehber.sayfa.not.tilavet} style={{ minHeight: 44, flexDirection: 'row', alignItems: 'center' }}>
            <FontAwesome5 name="pray" size={13} color={renk} />
            <Text style={{ marginHorizontal: 8, fontSize: 14, fontWeight: '600', color: renk }}>{s.rehber.sayfa.namaz.tilavet}</Text>
            <YonluIkon name="chevron-right" size={10} color={renk} />
          </TouchableOpacity>
        ) : null}
        {ayet.ek ? (
          <View testID="gunun-ayeti-ek" style={{ alignSelf: 'stretch', alignItems: 'center', marginTop: 22, paddingTop: 18 }}>
            <View style={{ position: 'absolute', top: 0, width: 48, height: 1, backgroundColor: renk, opacity: 0.6 }} />
            {bilgi(ayet.ek.soru, ayet.ek.cumle, ayet.ek.kunye, Math.min(18 * olcek, meal))}
          </View>
        ) : null}
      </View>
    </ScrollView>
  );
};
