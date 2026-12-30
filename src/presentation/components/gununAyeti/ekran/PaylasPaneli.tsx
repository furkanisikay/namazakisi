/** Okunan ayeti ekrandaki görünümle paylaşma: hikâye görseli ya da düz metin. */
import * as React from 'react';
import { Share, Text, TouchableOpacity, View, type ViewInstance } from 'react-native';
import { DEPOLAMA_ANAHTARLARI } from '../../../../core/constants/UygulamaSabitleri';
import { useRenkler } from '../../../../core/theme';
import { Logger } from '../../../../core/utils/Logger';
import type { GununAyetiGorunumu } from '../../../../core/icerik/gununAyeti';
import type { DuvarKagidiAyari } from '../../../../core/icerik/gununAyetiYuku';
import { Depolama } from '../../../../data/local/Depolama';
import { useMetin } from '../../../hooks/useMetin';
import { Anahtar } from '../../common/Anahtar';
import { kisaBildirimGoster } from '../../common/KisaBildirim';
import { ayetGorseliniPaylas } from '../AyetGorseli';
import type { DuvarOnizlemeProps } from '../duvar/DuvarOnizleme';
import { HIKAYE_ORANI, HIKAYE_YAZI_MERKEZI, HikayeGorseli, hikayeTamGenisligi } from '../HikayeGorseli';
import { PanelBasligi, PanelDugmesi } from './PanelParcalari';

const ONIZLEME_G = 104;

/** Paylaşılan düz metin: Arapça (bilgide soru), meal, künye ve varsa ayetin yanındaki bilgi (atıf her zaman metinle gider). */
export function ayetPaylasimMetni(a: GununAyetiGorunumu): string {
  const satirlar = [a.soru ?? a.ar];
  if (a.meal) satirlar.push('', a.meal);
  satirlar.push('', a.kisaKunye);
  if (a.mealKaynagi) satirlar.push(a.mealKaynagi);
  if (a.ek) satirlar.push('', a.ek.cumle, a.ek.kunye);
  return satirlar.join('\n');
}

interface Props {
  ayet: GununAyetiGorunumu;
  ayar: DuvarKagidiAyari;
  foto: DuvarOnizlemeProps['foto'];
  yaziTipleri: DuvarOnizlemeProps['yaziTipleri'];
  onKapat: () => void;
  onBaskaArkaPlan: () => void;
}

export const PaylasPaneli: React.FC<Props> = ({ ayet, ayar, foto, yaziTipleri, onKapat, onBaskaArkaPlan }) => {
  const renkler = useRenkler();
  const s = useMetin();
  const m = s.gununAyeti;
  const gorselRef = React.useRef<ViewInstance>(null);
  const [mesgul, setMesgul] = React.useState(false);
  const [logo, setLogo] = React.useState(true);

  React.useEffect(() => {
    let iptal = false;
    Depolama.oku<{ logo?: unknown }>(DEPOLAMA_ANAHTARLARI.GUNUN_AYETI_PAYLASIM)
      .then((k) => {
        if (!iptal) setLogo(k?.logo !== false);
      })
      .catch(() => undefined);
    return () => {
      iptal = true;
    };
  }, []);

  const logoDegistir = (acik: boolean) => {
    setLogo(acik);
    Depolama.guncelle<{ logo?: boolean }>(DEPOLAMA_ANAHTARLARI.GUNUN_AYETI_PAYLASIM, (eski) => ({ ...eski, logo: acik })).catch(() => undefined);
  };

  // Yazı hikâyenin ortasında ve düzenleyicideki boydan bağımsızdır (küçük boy hikâyede okunmaz).
  const hikayeAyari = React.useMemo<DuvarKagidiAyari>(() => ({ ...ayar, yazi: { ...ayar.yazi, anaY: HIKAYE_YAZI_MERKEZI, olcek: 1, hiza: 'orta' } }), [ayar]);
  const ortak = { ayar: hikayeAyari, ayet, foto, yaziTipleri, logo };

  const gorseliPaylas = async () => {
    setMesgul(true);
    try {
      if (!(await ayetGorseliniPaylas(gorselRef.current, m.baslik))) kisaBildirimGoster(m.sayfa.paylasilamadi);
    } catch (e) {
      Logger.warn('GununAyeti', 'Görsel paylaşılamadı', e);
      kisaBildirimGoster(m.sayfa.paylasilamadi);
    } finally {
      setMesgul(false);
    }
  };
  const metniPaylas = () => {
    Share.share({ message: ayetPaylasimMetni(ayet) }).catch(() => kisaBildirimGoster(m.sayfa.paylasilamadi));
  };

  return (
    <View>
      {/* Paylaşılan görsel: ekran dışında tam boyda çizilir, yalnız yakalanır. */}
      <View style={{ position: 'absolute', left: -10000, top: 0 }} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <View ref={gorselRef} collapsable={false}>
          <HikayeGorseli {...ortak} genislik={hikayeTamGenisligi()} kimlik="ayet-hikaye-tam" />
        </View>
      </View>
      <PanelBasligi metin={ayet.soru ? s.seri.kutlama.paylasin : m.ekran.paylasBaslik} onKapat={onKapat} />
      <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 18, paddingTop: 4, paddingBottom: 8 }}>
        <TouchableOpacity
          testID="gunun-ayeti-paylas-onizleme"
          onPress={onBaskaArkaPlan}
          accessibilityRole="button"
          accessibilityLabel={m.ekran.baskaArkaPlan}
          activeOpacity={0.85}
          style={{ width: ONIZLEME_G, height: ONIZLEME_G * HIKAYE_ORANI, borderRadius: 14, overflow: 'hidden' }}
        >
          <HikayeGorseli {...ortak} genislik={ONIZLEME_G} kimlik="ayet-hikaye-kucuk" />
        </TouchableOpacity>
        <View style={{ flex: 1, marginStart: 16, gap: 10 }}>
          <PanelDugmesi testID="gunun-ayeti-gorsel-paylas" genis ana ikon="image" metin={m.ekran.hikayede} mesgul={mesgul} onPress={() => void gorseliPaylas()} />
          <PanelDugmesi testID="gunun-ayeti-metin-paylas" genis ikon="align-left" metin={m.sayfa.metniPaylasin} onPress={metniPaylas} />
          <View style={{ minHeight: 48, flexDirection: 'row', alignItems: 'center' }}>
            <Text style={{ flex: 1, marginEnd: 8, fontSize: 14, fontWeight: '600', color: renkler.metin }}>{m.sayfa.logoGoster}</Text>
            <Anahtar testID="gunun-ayeti-logo" value={logo} onValueChange={logoDegistir} trackColor={{ false: renkler.sinir, true: `${renkler.birincil}60` }} thumbColor={logo ? renkler.birincil : undefined} accessibilityLabel={m.sayfa.logoGoster} />
          </View>
        </View>
      </View>
      <TouchableOpacity testID="gunun-ayeti-baska-arka" onPress={onBaskaArkaPlan} accessibilityRole="button" style={{ minHeight: 44, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 20 }}>
        <Text style={{ fontSize: 14, fontWeight: '600', color: renkler.metinIkincil }}>{m.ekran.baskaArkaPlan}</Text>
      </TouchableOpacity>
    </View>
  );
};
