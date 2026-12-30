/**
 * Duvar kâğıdının YAZI bloğu: (Arapça) + meal + künye + atıf satırı + ("İkisi"nde bilgi). Ölçüler Android çizicisiyle
 * aynı (`YAZI_OLCULERI`, 412 tasarım genişliği) ve `yazi.olcek` ile çarpılır; yan pay mihrap
 * süsünde kemerin içine daralır. Künye ve meal kaynağı her görselde ZORUNLU (QuranEnc atıf şartı).
 *
 * Hiza fizikseldir (sahne aynalanmaz): "baş" soldan sağa yazıda sol, sağdan sola yazıda sağ.
 */
import * as React from 'react';
import { Text, View, type LayoutChangeEvent } from 'react-native';
import { useFonts } from 'expo-font';
import Svg, { Polygon, Rect } from 'react-native-svg';
import type { GununAyetiGorunumu } from '../../../../core/icerik/gununAyeti';
import { PERDE_GEOMETRISI, SUS_GEOMETRISI, YAZI_OLCULERI, YAZI_TASARIM_GENISLIGI, yaziYanPayiKesri, type DuvarRenkleri } from '../../../../core/icerik/duvarCizimi';
import { AN_PERDESI, DURUM_OLCULERI } from '../../../../core/icerik/duvarAnlari';
import type { DuvarKagidiAyari } from '../../../../core/icerik/gununAyetiYuku';
import type { YaziHizasi, YaziTipi } from '../../../../core/icerik/duvarTasarimi';
import { useMetin } from '../../../hooks/useMetin';
import { surumuKoru } from '../../metin/surumuKoru';
import { sagdanSolaCiziliyor } from '../../common/yon';
import { ARAPCA_YAZI_TIPI } from '../AyetGorseli';

/** Duvar kâğıdı yazı tipleri (OFL 1.1, `assets/fonts/OFL.txt`); yüklenmeyen sistem yazı tipine düşer. */
const YUKLU_YAZI_TIPLERI = { arapca: ARAPCA_YAZI_TIPI, klasik: 'NotoSerif', zarif: 'Amiri' };
const YUKLENMEMIS: { arapca?: string; klasik?: string; zarif?: string } = {};

export function useDuvarYaziTipleri(): { arapca?: string; klasik?: string; zarif?: string } {
  const [yuklendi] = useFonts({
    [ARAPCA_YAZI_TIPI]: require('../../../../../assets/fonts/AmiriQuran-Regular.ttf'),
    NotoSerif: require('../../../../../assets/fonts/NotoSerif-Regular.ttf'),
    Amiri: require('../../../../../assets/fonts/Amiri-Regular.ttf'),
  });
  // Sabit referans: önizlemeler memo'lu (yeni nesne her çizimde onları yeniden çizdirirdi).
  return yuklendi ? YUKLU_YAZI_TIPLERI : YUKLENMEMIS;
}

export const yaziTipiAdi = (tip: YaziTipi, f: { klasik?: string; zarif?: string }): string | undefined =>
  tip === 'klasik' ? f.klasik : tip === 'zarif' ? f.zarif : undefined;

/** Hizanın fiziksel karşılığı. */
export const fizikselHiza = (hiza: YaziHizasi, sagdanSola: boolean): 'left' | 'center' | 'right' =>
  hiza === 'orta' ? 'center' : (hiza === 'bas') !== sagdanSola ? 'left' : 'right';

/** Yazı bloğunun yan payı (genişlik kesri). */
export const yaziYanPayi = (ayar: Pick<DuvarKagidiAyari, 'sus'>): number => yaziYanPayiKesri(ayar.sus.tur);

interface Props {
  ayet: GununAyetiGorunumu;
  ayar: DuvarKagidiAyari;
  /** Sahnenin (ekranın) genişliği. */
  genislik: number;
  renk: DuvarRenkleri;
  yaziTipleri: { arapca?: string; klasik?: string; zarif?: string };
  onLayout?: (e: LayoutChangeEvent) => void;
  /** Sığdırma küçültmesi (`KUCULTME_ADIMLARI`); native gibi yazı boyunu küçültüp satırları yeniden kırar. */
  carpan?: number;
  /** Sığmayınca Arapça düşürülür (`false`); verilmezse ayar. */
  arapca?: boolean;
  /** Ayetin altında bilgisi de çizilsin mi (`ayet.ek`)? */
  ek?: boolean;
  /** Anın durum yazısı ("Namazdasın"), ayetin hemen üstünde. */
  durum?: string | null;
  testID?: string;
}

const kutuHizasi = (hiza: 'left' | 'center' | 'right') => (hiza === 'center' ? 'center' : hiza === 'left' ? 'flex-start' : 'flex-end');

/** Anın durum yazısı; ayetin bloğunda ya da kullanıcının taşıdığı yerde tek başına. */
export const DurumYazisi: React.FC<{ metin: string; ayar: DuvarKagidiAyari; genislik: number; carpan?: number; onLayout?: (e: LayoutChangeEvent) => void; testID?: string; perdeli?: boolean }> = ({
  metin,
  ayar,
  genislik,
  carpan = 1,
  onLayout,
  testID,
  perdeli = false,
}) => {
  const boy = DURUM_OLCULERI.boyut * (genislik / YAZI_TASARIM_GENISLIGI) * ayar.yazi.olcek * carpan;
  const hiza = fizikselHiza(ayar.yazi.hiza, sagdanSolaCiziliyor());
  const pay = PERDE_GEOMETRISI.pay * genislik;
  return (
    <View onLayout={onLayout} style={{ width: genislik * (1 - 2 * yaziYanPayi(ayar)), alignItems: kutuHizasi(hiza) }}>
      <View>
        {perdeli ? (
          // Perde yazı kadardır; bütün satırı kaplayan şerit sahneyi böler.
          <View
            testID="duvar-durum-perde"
            style={{ position: 'absolute', left: -pay, right: -pay, top: -pay, bottom: -pay, borderRadius: PERDE_GEOMETRISI.yaricap * genislik, backgroundColor: '#000000', opacity: AN_PERDESI }}
          />
        ) : null}
        <Text testID={testID} style={{ fontSize: boy, lineHeight: boy * DURUM_OLCULERI.satir, fontWeight: '500', textAlign: hiza, color: DURUM_OLCULERI.renk }}>
          {metin}
        </Text>
      </View>
    </View>
  );
};

export const DuvarYazisi: React.FC<Props> = ({ ayet, ayar, genislik, renk, yaziTipleri, onLayout, carpan = 1, arapca, ek = false, durum, testID = 'duvar-yazi' }) => {
  const m = useMetin().gununAyeti;
  const s = (genislik / YAZI_TASARIM_GENISLIGI) * ayar.yazi.olcek * carpan;
  const arapcaGorunur = ((arapca ?? ayar.arapca) || !ayet.meal) && !!ayet.ar;
  const rtl = sagdanSolaCiziliyor();
  const hiza = fizikselHiza(ayar.yazi.hiza, rtl);
  const arapcaHiza = ayar.yazi.hiza === 'orta' ? 'center' : fizikselHiza(ayar.yazi.hiza, true);
  // "İkisi"nde yıldızın yeri bilgiye kalır (büyük saatin altında ikisi birden sığmıyor; native ile aynı).
  const kucukYildiz = ayar.sus.tur === 'yildiz' && !arapcaGorunur && !(ek && ayet.ek);
  const atif = [ayet.mealKaynagi, arapcaGorunur ? m.arapcaKaynagi : null].filter(Boolean).join(' · ');
  const yildizBoyu = YAZI_OLCULERI.kucukYildiz * s;
  const yildizHizasi = kutuHizasi(hiza);
  const atifBoyu =
    YAZI_OLCULERI.atif * Math.max(YAZI_OLCULERI.atifEnAzOlcek, ayar.yazi.olcek) * Math.max(YAZI_OLCULERI.atifEnAzOlcek, carpan) * (genislik / YAZI_TASARIM_GENISLIGI);
  const mealBoyu = (arapcaGorunur ? YAZI_OLCULERI.mealArapcali : YAZI_OLCULERI.meal) * s;

  return (
    <View testID={testID} onLayout={onLayout} style={{ width: genislik * (1 - 2 * yaziYanPayi(ayar)) }}>
      {durum ? (
        <View style={{ marginBottom: DURUM_OLCULERI.alt * s }}>
          <DurumYazisi metin={durum} ayar={ayar} genislik={genislik} carpan={carpan} testID="duvar-durum" />
        </View>
      ) : null}
      {kucukYildiz ? (
        <View style={{ alignItems: yildizHizasi }}>
          <Svg width={yildizBoyu} height={yildizBoyu} viewBox="0 0 24 24">
            <Rect x={5} y={5} width={14} height={14} fill="none" stroke={renk.kunye} strokeOpacity={renk.kunyeOpaklik} strokeWidth={SUS_GEOMETRISI.yildiz.kucukKalinlik} />
            <Polygon points="12,2.1 21.9,12 12,21.9 2.1,12" fill="none" stroke={renk.kunye} strokeOpacity={renk.kunyeOpaklik} strokeWidth={SUS_GEOMETRISI.yildiz.kucukKalinlik} />
          </Svg>
        </View>
      ) : null}
      {arapcaGorunur ? (
        // rakamKoru: Tanzil metni birebir; metin kapısı (rakam, Urduca yazı tipi) dokunmaz.
        // key: Android'de güncellenen Text taşan kesrayı yeniden kesiyor; yeniden kurulur.
        <Text
          key={`${renk.metin}|${s}|${yaziTipleri.arapca}`}
          rakamKoru
          style={{
            fontFamily: yaziTipleri.arapca,
            fontSize: YAZI_OLCULERI.arapca * s,
            lineHeight: YAZI_OLCULERI.arapca * s * YAZI_OLCULERI.arapcaSatir,
            overflow: 'visible',
            textAlign: arapcaHiza,
            writingDirection: 'rtl',
            color: renk.metin,
          }}
        >
          {ayet.ar}
        </Text>
      ) : null}
      {ayet.meal ? (
        <Text
          style={{
            fontFamily: yaziTipiAdi(ayar.yazi.tip, yaziTipleri),
            fontSize: mealBoyu,
            lineHeight: mealBoyu * YAZI_OLCULERI.mealSatir,
            marginTop: arapcaGorunur ? YAZI_OLCULERI.mealUstArapcali * s : kucukYildiz ? YAZI_OLCULERI.mealUstYildizli * s : 0,
            textAlign: hiza,
            color: renk.metin,
          }}
        >
          {ayet.meal}
        </Text>
      ) : null}
      <Text
        style={{
          fontSize: YAZI_OLCULERI.kunye * s,
          letterSpacing: YAZI_OLCULERI.kunye * s * YAZI_OLCULERI.kunyeHarfAraligi,
          marginTop: (arapcaGorunur ? YAZI_OLCULERI.kunyeUstArapcali : YAZI_OLCULERI.kunyeUst) * s,
          textAlign: hiza,
          color: renk.kunye,
          opacity: renk.kunyeOpaklik,
        }}
      >
        {ayet.kisaKunye}
      </Text>
      {atif ? (
        <Text
          style={{
            fontSize: atifBoyu,
            marginTop: YAZI_OLCULERI.atifUst * s,
            textAlign: hiza,
            color: renk.atif,
            opacity: renk.atifOpaklik,
          }}
        >
          {surumuKoru(atif, ayet.mealSurumu)}
        </Text>
      ) : null}
      {ek && ayet.ek ? (
        <>
          <Text
            testID="duvar-ek"
            style={{
              fontFamily: yaziTipiAdi(ayar.yazi.tip, yaziTipleri),
              fontSize: YAZI_OLCULERI.ek * s,
              lineHeight: YAZI_OLCULERI.ek * s * YAZI_OLCULERI.mealSatir,
              marginTop: YAZI_OLCULERI.ekUst * s,
              textAlign: hiza,
              color: renk.metin,
            }}
          >
            {ayet.ek.cumle}
          </Text>
          <Text style={{ fontSize: atifBoyu, marginTop: YAZI_OLCULERI.atifUst * s, textAlign: hiza, color: renk.atif, opacity: renk.atifOpaklik }}>{ayet.ek.kunye}</Text>
        </>
      ) : null}
    </View>
  );
};
