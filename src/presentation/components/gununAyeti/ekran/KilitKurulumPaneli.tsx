/** iPhone: uygulama duvar kâğıdını kendisi değiştiremez; Kestirmeler otomasyonu bir kez kurulur. */
import * as React from 'react';
import { Dimensions, Linking, Text, TouchableOpacity, View, type ViewInstance } from 'react-native';
import FontAwesome5 from '@expo/vector-icons/FontAwesome5';
import { useRenkler } from '../../../../core/theme';
import { gokMu } from '../../../../core/icerik/duvarCizimi';
import { KESTIRME_OTOMASYON_ADRESI, kestirmeAdlari } from '../../../../core/siri/kestirmeAdlari';
import { cihazYerelAyari } from '../../../../domain/services/DilServisi';
import { useMetin } from '../../../hooks/useMetin';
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

/** iPhone'daki onay düğmesi: sağ üstteki dolu daire. */
const OnayDugmesi: React.FC = () => {
  const renkler = useRenkler();
  return (
    <View style={{ width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: renkler.bilgi }}>
      <FontAwesome5 name="check" size={12} color="#FFFFFF" />
    </View>
  );
};

/** iPhone'un ekran listesi, bitmiş hâliyle: kilitli ekran işaretli, ana ekran işaretsiz. */
const EkranSecimi: React.FC<{ kilitli: string; ana: string }> = ({ kilitli, ana }) => {
  const renkler = useRenkler();
  return (
    <View testID="gunun-ayeti-ekran-secimi" style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
      <View style={{ flex: 1, borderRadius: 12, borderWidth: 1, borderColor: renkler.sinir, backgroundColor: renkler.arkaplan }}>
        {[kilitli, ana].map((ad, i) => (
          <View
            key={ad}
            accessible
            accessibilityRole="checkbox"
            accessibilityLabel={ad}
            accessibilityState={{ checked: i === 0 }}
            style={{ flexDirection: 'row', alignItems: 'center', minHeight: 36, paddingHorizontal: 12, borderTopWidth: i, borderTopColor: renkler.sinir }}
          >
            <Text style={{ flex: 1, fontSize: 13, fontWeight: '600', color: i === 0 ? renkler.metin : renkler.metinIkincil }}>{ad}</Text>
            {i === 0 ? <FontAwesome5 name="check" size={12} color={renkler.bilgi} /> : null}
          </View>
        ))}
      </View>
      <OnayDugmesi />
    </View>
  );
};

/** iPhone'daki satırın kapatılmış hâli. */
const KapaliAnahtar: React.FC<{ ad: string }> = ({ ad }) => {
  const renkler = useRenkler();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
      <View
        testID="gunun-ayeti-onizleme-kapali"
        accessible
        accessibilityRole="switch"
        accessibilityLabel={ad}
        accessibilityState={{ checked: false }}
        style={{ flex: 1, flexDirection: 'row', alignItems: 'center', minHeight: 44, paddingHorizontal: 12, borderRadius: 12, borderWidth: 1, borderColor: renkler.sinir, backgroundColor: renkler.arkaplan }}
      >
        <Text style={{ flex: 1, fontSize: 13, fontWeight: '600', color: renkler.metin }}>{ad}</Text>
        <View style={{ width: 42, height: 24, borderRadius: 12, padding: 2, backgroundColor: `${renkler.metinIkincil}55` }}>
          <View style={{ width: 20, height: 20, borderRadius: 10, backgroundColor: '#FFFFFF' }} />
        </View>
      </View>
      <OnayDugmesi />
    </View>
  );
};

export const KilitKurulumPaneli: React.FC<Props> = ({ onKapat, onNasilDuracak, ...cizim }) => {
  const renkler = useRenkler();
  const { gununAyeti: m, cami } = useMetin();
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

  const kestirmeleriAc = () => void Linking.openURL(KESTIRME_OTOMASYON_ADRESI).catch(() => kisaBildirimGoster(cami.ios.kisayollarAcilamadi, true));

  const adimlar = [
    { ikon: 'clock', metin: m.ios.adim1, yol: [ad.saat, ad.hemen, ad.sonraki] },
    // Kestirmeler varsayılan olarak ana ekranı da değiştirir; yalnız kilit isteyen onun işaretini kaldırır.
    {
      ikon: 'layer-group',
      metin: m.ios.adim2,
      yol: [ad.yeni, m.ios.eylemAdi, ad.duvar, ...(ayar.yer === 'kilit' ? [`${ad.kilitli} + ${ad.ana}`] : [])],
      ek: ayar.yer === 'kilit' ? <EkranSecimi kilitli={ad.kilitli} ana={ad.ana} /> : null,
    },
    // Önizleme açık kalırsa otomasyon her seferinde onay bekler, duvar kâğıdı kendiliğinden değişmez.
    { ikon: 'toggle-off', metin: m.ios.adim3, ek: <KapaliAnahtar ad={ad.onizleme} /> },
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
        {adimlar.map((a) => (
          <View key={a.ikon} style={{ flexDirection: 'row', alignItems: 'flex-start', marginTop: 14 }}>
            <IkonCipi ikon={a.ikon} boyut="kucuk" />
            <View style={{ flex: 1, marginStart: 12, gap: 8 }}>
              <Text style={{ fontSize: 15, lineHeight: 21, color: renkler.metin }}>{a.metin}</Text>
              {a.yol ? <YolCipleri adimlar={a.yol} testID={`gunun-ayeti-yol-${a.ikon}`} /> : null}
              {a.ek}
            </View>
          </View>
        ))}
        {/* Vakte uyan gök, otomasyonun çalıştığı andaki göktür: gün içinde ek otomasyon gerekir. */}
        {gunluk && ayar.vakteUysun && gokMu(ayar.zemin) ? <NotSatiri testID="gunun-ayeti-vakte-uysun-ios" metin={m.duvar.vakteUysunIos} style={{ marginTop: 12 }} /> : null}
        {/* Android'de onay penceresindeki notun karşılığı. */}
        <NotSatiri metin={m.ayar.arapcaNot} style={{ marginTop: 12 }} />
        <View style={{ flexDirection: 'row', gap: 10, marginTop: 16 }}>
          <PanelDugmesi testID="gunun-ayeti-nasil-duracak" ikon="eye" metin={m.ekran.nasilDuracak} onPress={onNasilDuracak} />
          <PanelDugmesi testID="gunun-ayeti-kisayollar" ana ikon="external-link-alt" metin={m.ios.kisayollariAcin} onPress={kestirmeleriAc} />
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
