/** Kalem: yazının boyu ve tipi. Yeri önizlemede sürüklenir; kalan her şey "Tüm ayarlar"dadır. */
import * as React from 'react';
import { Text, TouchableOpacity, View } from 'react-native';
import { useRenkler } from '../../../../core/theme';
import type { DuvarEkrani, YaziTipi } from '../../../../core/icerik/duvarTasarimi';
import type { DuvarKagidiAyari } from '../../../../core/icerik/gununAyetiYuku';
import { useMetin } from '../../../hooks/useMetin';
import { Kaydirici } from '../duvar/Kaydirici';
import { yaziTipiAdi } from '../duvar/DuvarYazisi';
import { PanelBasligi, PanelDugmesi } from './PanelParcalari';

const TIPLER: readonly YaziTipi[] = ['klasik', 'zarif', 'sade'];

interface Props {
  /** Yazısı düzenlenen ekran (önizlemedeki). */
  ekran: DuvarEkrani;
  yazi: DuvarKagidiAyari['yazi'];
  yaziTipleri: { klasik?: string; zarif?: string };
  onYazi: (yazi: Partial<DuvarKagidiAyari['yazi']>, bitti: boolean) => void;
  onTumAyarlar: () => void;
  onTamam: () => void;
  /** Çarpı: yazı kalemden önceki hâline döner. */
  onVazgec: () => void;
}

export const DuzenlemePaneli: React.FC<Props> = ({ ekran, yazi, yaziTipleri, onYazi, onTumAyarlar, onTamam, onVazgec }) => {
  const renkler = useRenkler();
  const s = useMetin();
  const m = s.gununAyeti;
  return (
    <View>
      <PanelBasligi metin={m.ayar.yerler[ekran]} altMetin={m.ekran.surukleyin} onKapat={onVazgec} />
      <View style={{ paddingHorizontal: 18, paddingBottom: 6, gap: 12 }}>
        <Kaydirici testID="gunun-ayeti-boyut" etiket={m.duvar.boyut} deger={yazi.olcek} min={0.7} max={1.6} onDegistir={(olcek) => onYazi({ olcek }, false)} onBirak={(olcek) => onYazi({ olcek }, true)} />
        <View accessibilityRole="radiogroup" style={{ flexDirection: 'row', gap: 8 }}>
          {TIPLER.map((tip) => {
            const secili = yazi.tip === tip;
            return (
              <TouchableOpacity
                key={tip}
                testID={`gunun-ayeti-tip-${tip}`}
                onPress={() => onYazi({ tip }, true)}
                accessibilityRole="radio"
                accessibilityState={{ selected: secili, checked: secili }}
                activeOpacity={0.8}
                style={{ flex: 1, minHeight: 48, borderRadius: 16, borderWidth: 2, alignItems: 'center', justifyContent: 'center', borderColor: secili ? renkler.birincil : renkler.sinir, backgroundColor: secili ? `${renkler.birincil}14` : renkler.arkaplan }}
              >
                <Text style={{ fontSize: 17, fontFamily: yaziTipiAdi(tip, yaziTipleri), color: renkler.metin }}>{m.duvar.yaziTipleri[tip]}</Text>
              </TouchableOpacity>
            );
          })}
        </View>
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <PanelDugmesi testID="duvar-duzenle" ikon="sliders-h" metin={m.ekran.tumAyarlar} onPress={onTumAyarlar} />
          <PanelDugmesi testID="gunun-ayeti-tamam" ana ikon="check" metin={s.seri.paylasim.tamam} onPress={onTamam} />
        </View>
      </View>
    </View>
  );
};
