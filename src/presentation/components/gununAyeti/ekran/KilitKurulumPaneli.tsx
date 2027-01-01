/** iPhone: uygulama duvar kâğıdını kendisi değiştiremez; hazır kestirme bir kez eklenir. */
import * as React from 'react';
import { Dimensions, Linking, Platform, Text, TouchableOpacity, View, type ViewInstance } from 'react-native';
import { useRenkler } from '../../../../core/theme';
import { gokMu } from '../../../../core/icerik/duvarCizimi';
import { iosEnAz, isletimSistemiSurumu } from '../../../../core/cihaz/surum';
import { KESTIRME_OTOMASYON_ADRESI, KESTIRME_OTOMASYON_LISTESI, kestirmeAdlari } from '../../../../core/siri/kestirmeAdlari';
import { cihazYerelAyari } from '../../../../domain/services/DilServisi';
import { useMetin } from '../../../hooks/useMetin';
import { kisaBildirimGoster } from '../../common/KisaBildirim';
import { IkonCipi } from '../../ortak/IkonCipi';
import { NotSatiri } from '../../ortak/NotSatiri';
import { YolCipleri } from '../../sessizIos/SessizIosParcalari';
import { ayetGorseliniPaylas } from '../AyetGorseli';
import { DuvarOnizleme, type DuvarOnizlemeProps } from '../duvar/DuvarOnizleme';
import { useAyetSikligi } from '../duvar/useBugununAyeti';
import { YonluIkon } from '../../common/YonluIkon';
import { hazirKestirmeyiPaylas, KESTIRME_ADI } from './hazirKestirme';
import { PanelBasligi, PanelDugmesi } from './PanelParcalari';

interface Props extends Pick<DuvarOnizlemeProps, 'ayar' | 'ayet' | 'foto' | 'yaziTipleri'> {
  onKapat: () => void;
  onNasilDuracak: () => void;
}

/** Otomasyon listesindeki satır, açılmış hâliyle. */
const AcikAnahtar: React.FC = () => {
  const renkler = useRenkler();
  return (
    <View testID="gunun-ayeti-otomasyon-acik" style={{ alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 40, paddingHorizontal: 12, borderRadius: 12, borderWidth: 1, borderColor: renkler.sinir, backgroundColor: renkler.arkaplan }}>
      <Text style={{ fontSize: 13, fontWeight: '600', color: renkler.metin }}>{KESTIRME_ADI}</Text>
      <View style={{ width: 42, height: 24, borderRadius: 12, padding: 2, alignItems: 'flex-end', backgroundColor: renkler.birincil }}>
        <View style={{ width: 20, height: 20, borderRadius: 10, backgroundColor: '#FFFFFF' }} />
      </View>
    </View>
  );
};

export const KilitKurulumPaneli: React.FC<Props> = ({ onKapat, onNasilDuracak, ...cizim }) => {
  const renkler = useRenkler();
  const { gununAyeti: m, cami, cihaz } = useMetin();
  const gunluk = useAyetSikligi() === 'gun';
  const gorselRef = React.useRef<ViewInstance>(null);
  const [mesgul, setMesgul] = React.useState(false);
  const { width, height } = Dimensions.get('screen');
  const { ayar } = cizim;
  const ad = React.useMemo(() => kestirmeAdlari(cihazYerelAyari()), []);

  const paylas = async (is: () => Promise<boolean>) => {
    setMesgul(true);
    try {
      if (!(await is())) kisaBildirimGoster(m.sayfa.paylasilamadi);
    } catch {
      kisaBildirimGoster(m.sayfa.paylasilamadi);
    } finally {
      setMesgul(false);
    }
  };
  const ac = (adres: string) => void Linking.openURL(adres).catch(() => kisaBildirimGoster(cami.ios.kisayollarAcilamadi, true));

  // iOS 27'de saat kestirmenin içinde gelir, listede kapalı durur; öncesinde otomasyon ayrıca kurulur.
  const saatHazir = iosEnAz(isletimSistemiSurumu(Platform.OS, Platform.Version), 27) === true;
  const adimlar = [
    { kimlik: 'ekle', ikon: 'plus', metin: cihaz.ekle.ekleyin, onPress: () => void paylas(hazirKestirmeyiPaylas), yol: [ad.uygulama] },
    {
      kimlik: 'otomasyon',
      ikon: 'clock',
      metin: m.ekran.yenilenir,
      onPress: () => ac(saatHazir ? KESTIRME_OTOMASYON_LISTESI : KESTIRME_OTOMASYON_ADRESI),
      yol: saatHazir ? [KESTIRME_ADI] : [ad.saat, ad.hemen, ad.sonraki, KESTIRME_ADI],
    },
    // İlk çalıştırmada sistem izin sorar; burada verilmezse otomasyon sabah izin bekler.
    { kimlik: 'dene', ikon: 'check', metin: cihaz.eylemEtiketleri.bildirimIzni, onPress: () => ac(`shortcuts://run-shortcut?name=${KESTIRME_ADI}`), yol: [] },
  ];

  return (
    <View testID="gunun-ayeti-kurulum">
      {/* Elle kaydedilen görsel: ekran dışında gerçek boyda çizilir, yalnız yakalanır. */}
      <View style={{ position: 'absolute', left: -10000, top: 0 }} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <View ref={gorselRef} collapsable={false}>
          <DuvarOnizleme {...cizim} genislik={width} yukseklik={height} ekran="kilit" platform="ios" kimlik="ios-kaydet" />
        </View>
      </View>
      <PanelBasligi metin={m.ekran.kurun} onKapat={onKapat} />
      <View style={{ paddingHorizontal: 20, paddingBottom: 6 }}>
        {adimlar.map((a) => (
          <TouchableOpacity
            key={a.kimlik}
            testID={`gunun-ayeti-adim-${a.kimlik}`}
            onPress={a.onPress}
            disabled={mesgul}
            accessibilityRole="button"
            accessibilityLabel={[a.metin, ...a.yol].join(', ')}
            accessibilityState={{ disabled: mesgul, busy: mesgul }}
            activeOpacity={0.7}
            style={{ flexDirection: 'row', alignItems: 'center', minHeight: 64, marginTop: 10, padding: 12, borderRadius: 16, borderWidth: 1, borderColor: renkler.sinir, backgroundColor: renkler.kartArkaplan }}
          >
            <IkonCipi ikon={a.ikon} boyut="kucuk" />
            <View style={{ flex: 1, marginHorizontal: 12, gap: 8 }}>
              <Text style={{ fontSize: 16, lineHeight: 21, fontWeight: '600', color: renkler.metin }}>{a.metin}</Text>
              {a.kimlik === 'otomasyon' && saatHazir ? <AcikAnahtar /> : a.yol.length > 0 ? <YolCipleri testID={`gunun-ayeti-yol-${a.kimlik}`} adimlar={a.yol} /> : null}
            </View>
            <View style={{ width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: renkler.birincil }}>
              <YonluIkon name="arrow-right" size={13} color="#FFFFFF" />
            </View>
          </TouchableOpacity>
        ))}
        {/* Vakte uyan gök, otomasyonun çalıştığı andaki göktür: gün içinde ek otomasyon gerekir. */}
        {gunluk && ayar.vakteUysun && gokMu(ayar.zemin) ? <NotSatiri testID="gunun-ayeti-vakte-uysun-ios" metin={m.duvar.vakteUysunIos} style={{ marginTop: 12 }} /> : null}
        {/* Android'de onay penceresindeki notun karşılığı. */}
        <NotSatiri metin={m.ayar.arapcaNot} style={{ marginTop: 12 }} />
        <View style={{ flexDirection: 'row', gap: 10, marginTop: 16 }}>
          <PanelDugmesi testID="gunun-ayeti-nasil-duracak" ikon="eye" metin={m.ekran.nasilDuracak} onPress={onNasilDuracak} />
          <PanelDugmesi testID="gunun-ayeti-gorsel-kaydet" ikon="download" metin={m.ios.gorseliKaydedin} mesgul={mesgul} onPress={() => void paylas(() => ayetGorseliniPaylas(gorselRef.current, m.baslik))} />
        </View>
      </View>
    </View>
  );
};
