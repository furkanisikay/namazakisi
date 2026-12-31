/** Ayarlar'ın üstündeki canlı kart: seçili görünüm ve şu anki ayet; dokununca "Günün ayeti" ekranı açılır. */
import * as React from 'react';
import { Platform, Text, TouchableOpacity, View } from 'react-native';
import FontAwesome5 from '@expo/vector-icons/FontAwesome5';
import { useRenkler } from '../../../../core/theme';
import { duvarRenkleri, gokMu } from '../../../../core/icerik/duvarCizimi';
import { okumaKunyesi } from '../../../../core/icerik/gununAyeti';
import { VARSAYILAN_DUVAR_AYARI, type DuvarZemini } from '../../../../core/icerik/gununAyetiYuku';
import { useAktifDil, useMetin } from '../../../hooks/useMetin';
import { YonluIkon } from '../../common/YonluIkon';
import { YeniRozet } from '../../YeniRozet';
import { DuvarSahnesi } from '../duvar/DuvarSahnesi';
import { useAnlikDuvarAyari } from '../duvar/useAnlikDuvarAyari';
import { useBugununAyeti } from '../duvar/useBugununAyeti';
import { useFotoKaynagi } from '../duvar/useFotoKaynagi';
import { useDuvarAyari } from './useDuvarAyari';

const YUKSEKLIK = 124;
/** Kartın alt kenarı sahnenin bu kesrinde: güneş, hilal ya da ufuk görünür, künyenin altına parlak yer gelmez. */
const SAHNE_ALTI: Partial<Record<DuvarZemini, number>> = { imsak: 0.97, kusluk: 0.44, ikindi: 0.39, aksam: 0.97, yatsi: 0.72 };
/** Künyenin durduğu sol yarı: gök cismi sağa konur. */
const KUTU = [0, 0, 0.5, 1] as const;
const YILDIZSIZ = [0, 1] as const;

export const AyetKarti: React.FC<{ onPress: () => void; yeni?: boolean; secili?: boolean }> = ({ onPress, yeni = false, secili = false }) => {
  const renkler = useRenkler();
  const m = useMetin().gununAyeti;
  const yeniAdi = useMetin().genel.yeniOzellik.satirRozeti;
  const dil = useAktifDil();
  const { ayar, engelli } = useDuvarAyari();
  const anlik = useAnlikDuvarAyari(ayar);
  const foto = useFotoKaynagi(ayar?.foto.dosya ?? null);
  const ayet = useBugununAyeti();
  const [g, setG] = React.useState(0);
  const sahneY = Math.round(g * 2);
  const cizilen = anlik && (anlik.zemin !== 'foto' || foto) ? anlik : { ...(anlik ?? VARSAYILAN_DUVAR_AYARI), zemin: 'gece' as const };
  const renk = duvarRenkleri(cizilen).metin;
  const kunye = ayet.soru ?? okumaKunyesi(ayet.ref, dil);
  const kilitte = Platform.OS === 'android' && ayar?.acik === true && !engelli;

  return (
    <TouchableOpacity
      testID="ayarlar-gunun-ayeti"
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={[m.baslik, kunye, kilitte ? m.ayar.yerler[ayar.yer] : null, yeni ? yeniAdi : null].filter(Boolean).join(', ')}
      accessibilityState={{ selected: secili }}
      activeOpacity={0.88}
      onLayout={(e) => setG(e.nativeEvent.layout.width)}
      style={{ height: YUKSEKLIK, marginHorizontal: 16, marginBottom: 20, borderRadius: 24, overflow: 'hidden', borderWidth: secili ? 2 : 0, borderColor: renkler.birincil, backgroundColor: `${renkler.birincil}20` }}
    >
      {g > 0 && ayar ? (
        <>
          <View pointerEvents="none" style={{ position: 'absolute', left: 0, top: YUKSEKLIK - sahneY * (SAHNE_ALTI[cizilen.zemin] ?? 0.91) }}>
            <DuvarSahnesi yildizsiz={YILDIZSIZ} genislik={g} yukseklik={sahneY} ayar={cizilen} kutu={cizilen.zemin === 'kusluk' || cizilen.zemin === 'ikindi' ? KUTU : null} foto={foto} susGoster={!gokMu(cizilen.zemin)} kimlik="ayarlar-karti" />
          </View>
          <View style={{ flex: 1, paddingHorizontal: 18, paddingVertical: 14, justifyContent: 'space-between' }}>
            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
              <Text style={{ flex: 1, fontSize: 15, fontWeight: '600', color: renk }}>{m.baslik}</Text>
              {yeni ? <YeniRozet /> : null}
              <YonluIkon name="chevron-right" size={14} color={renk} style={{ marginStart: 10 }} />
            </View>
            <View style={{ flexDirection: 'row', alignItems: 'flex-end' }}>
              <Text numberOfLines={2} style={{ flex: 1, fontSize: 22, fontWeight: '700', color: renk }}>
                {kunye}
              </Text>
              {kilitte ? (
                <View style={{ flexDirection: 'row', alignItems: 'center', marginStart: 10, marginBottom: 4 }}>
                  <FontAwesome5 name="lock" size={11} color={renk} solid />
                  <Text style={{ marginStart: 6, fontSize: 13, fontWeight: '600', color: renk }}>{m.ayar.yerler[ayar.yer]}</Text>
                </View>
              ) : null}
            </View>
          </View>
        </>
      ) : null}
    </TouchableOpacity>
  );
};
