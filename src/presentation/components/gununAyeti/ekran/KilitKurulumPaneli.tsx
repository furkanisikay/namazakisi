/** iPhone: uygulama duvar kâğıdını kendisi değiştiremez; Kestirmeler otomasyonu bir kez kurulur. */
import * as React from 'react';
import { Dimensions, Linking, Text, TouchableOpacity, View, type ViewInstance } from 'react-native';
import FontAwesome5 from '@expo/vector-icons/FontAwesome5';
import { useRenkler } from '../../../../core/theme';
import { gokMu } from '../../../../core/icerik/duvarCizimi';
import { KESTIRME_OTOMASYON_ADRESI, kestirmeAdlari } from '../../../../core/siri/kestirmeAdlari';
import { cihazYerelAyari } from '../../../../domain/services/DilServisi';
import { useMetin } from '../../../hooks/useMetin';
import { YonluIkon } from '../../common/YonluIkon';
import { kisaBildirimGoster } from '../../common/KisaBildirim';
import { IkonCipi } from '../../ortak/IkonCipi';
import { NotSatiri } from '../../ortak/NotSatiri';
import { YolCipleri } from '../../sessizIos/SessizIosParcalari';
import { ayetGorseliniPaylas } from '../AyetGorseli';
import { DuvarOnizleme, type DuvarOnizlemeProps } from '../duvar/DuvarOnizleme';
import { useAyetSikligi } from '../duvar/useBugununAyeti';
import { PanelBasligi, PanelDugmesi } from './PanelParcalari';

interface Props extends Pick<DuvarOnizlemeProps, 'ayar' | 'ayet' | 'foto' | 'yaziTipleri'> {
  onKapat: () => void;
  onNasilDuracak: () => void;
}

export const KilitKurulumPaneli: React.FC<Props> = ({ onKapat, onNasilDuracak, ...cizim }) => {
  const renkler = useRenkler();
  const m = useMetin().gununAyeti;
  const gunluk = useAyetSikligi() === 'gun';
  const gorselRef = React.useRef<ViewInstance>(null);
  const [mesgul, setMesgul] = React.useState(false);
  const { width, height } = Dimensions.get('screen');
  const { ayar } = cizim;
  const ad = React.useMemo(() => kestirmeAdlari(cihazYerelAyari()), []);

  const gorseliKaydet = async () => {
    setMesgul(true);
    try {
      if (!(await ayetGorseliniPaylas(gorselRef.current, m.baslik))) kisaBildirimGoster(m.sayfa.paylasilamadi);
    } catch {
      kisaBildirimGoster(m.sayfa.paylasilamadi);
    } finally {
      setMesgul(false);
    }
  };

  const adimlar = [
    { ikon: 'clock', metin: m.ios.adim1, yol: [ad.saat, ad.hemen, ad.sonraki] },
    // Kestirmeler varsayılan olarak ana ekranı da değiştirir; yalnız kilit isteyene yerini de seçtirir.
    { ikon: 'layer-group', metin: m.ios.adim2, yol: [ad.yeni, m.ios.eylemAdi, ad.duvar, ...(ayar.yer === 'kilit' ? [ad.kilitli] : [])] },
    // Önizleme açık kalırsa otomasyon her seferinde onay bekler, duvar kâğıdı kendiliğinden değişmez.
    { ikon: 'toggle-off', metin: m.ios.adim3, yol: [ad.onizleme] },
  ];

  return (
    <View testID="gunun-ayeti-kurulum">
      {/* Elle kaydedilen görsel: ekran dışında gerçek boyda çizilir, yalnız yakalanır. */}
      <View style={{ position: 'absolute', left: -10000, top: 0 }} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <View ref={gorselRef} collapsable={false}>
          <DuvarOnizleme {...cizim} genislik={width} yukseklik={height} ekran={ayar.yer === 'ana' ? 'ana' : 'kilit'} platform="ios" kimlik="ios-kaydet" />
        </View>
      </View>
      <PanelBasligi metin={m.ekran.kurun} onKapat={onKapat} />
      <View style={{ paddingHorizontal: 20, paddingBottom: 6 }}>
        <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 16, paddingVertical: 8 }}>
          <IkonCipi ikon="mobile-alt" boyut="buyuk" />
          <YonluIkon name="arrow-right" size={14} color={renkler.metinIkincil} />
          <IkonCipi ikon="clock" boyut="buyuk" />
          <YonluIkon name="arrow-right" size={14} color={renkler.metinIkincil} />
          <IkonCipi ikon="lock" boyut="buyuk" />
        </View>
        {adimlar.map((a) => (
          <View key={a.ikon} style={{ flexDirection: 'row', alignItems: 'flex-start', marginTop: 14 }}>
            <IkonCipi ikon={a.ikon} boyut="kucuk" />
            <View style={{ flex: 1, marginStart: 12, gap: 8 }}>
              <Text style={{ fontSize: 15, lineHeight: 21, color: renkler.metin }}>{a.metin}</Text>
              <YolCipleri adimlar={a.yol} testID={`gunun-ayeti-yol-${a.ikon}`} />
            </View>
          </View>
        ))}
        {/* Vakte uyan gök, otomasyonun çalıştığı andaki göktür: gün içinde ek otomasyon gerekir. */}
        {gunluk && ayar.vakteUysun && gokMu(ayar.zemin) ? <NotSatiri testID="gunun-ayeti-vakte-uysun-ios" metin={m.duvar.vakteUysunIos} style={{ marginTop: 12 }} /> : null}
        {/* Android'de onay penceresindeki notun karşılığı. */}
        <NotSatiri metin={m.ayar.arapcaNot} style={{ marginTop: 12 }} />
        <View style={{ flexDirection: 'row', gap: 10, marginTop: 16 }}>
          <PanelDugmesi testID="gunun-ayeti-nasil-duracak" ikon="eye" metin={m.ekran.nasilDuracak} onPress={onNasilDuracak} />
          <PanelDugmesi testID="gunun-ayeti-kisayollar" ana ikon="external-link-alt" metin={m.ios.kisayollariAcin} onPress={() => void Linking.openURL(KESTIRME_OTOMASYON_ADRESI).catch(() => undefined)} />
        </View>
        <TouchableOpacity
          testID="gunun-ayeti-gorsel-kaydet"
          onPress={() => void gorseliKaydet()}
          disabled={mesgul}
          accessibilityRole="button"
          accessibilityState={{ disabled: mesgul, busy: mesgul }}
          style={{ marginTop: 4, minHeight: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', opacity: mesgul ? 0.5 : 1 }}
        >
          <FontAwesome5 name="download" size={13} color={renkler.metinIkincil} />
          <Text style={{ marginStart: 8, fontSize: 14, fontWeight: '600', color: renkler.metinIkincil }}>{m.ios.gorseliKaydedin}</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
};
